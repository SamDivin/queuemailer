import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { openDatabase, type Database } from "./database.js";
import { runtime, uid, hash, fail, type Route } from "./runtime.js";
import { createPipeline } from "./pipeline.js";
import { receiptHtml } from "../shared/receipt.js";
const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export async function createService(
  injected?: Database,
  options: {
    redisUrl?: string;
    namespace?: string;
    backoff?: number;
    auto?: boolean;
  } = {},
) {
  const db = injected ?? (await openDatabase());
  await db.exec(
    `CREATE TABLE IF NOT EXISTS receipts(id text PRIMARY KEY,actor text NOT NULL,recipient text NOT NULL,name text NOT NULL,amount text NOT NULL,reference text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());CREATE TABLE IF NOT EXISTS mail_outbox(id text PRIMARY KEY,receipt_id text NOT NULL UNIQUE REFERENCES receipts(id),recipient text NOT NULL,html text NOT NULL,status text NOT NULL DEFAULT 'PENDING' CHECK(status IN('PENDING','QUEUED','DELIVERED','DEAD')),attempts integer NOT NULL DEFAULT 0,generation integer NOT NULL DEFAULT 0,last_error text,delivered_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());CREATE TABLE IF NOT EXISTS mail_commands(actor text NOT NULL,key text NOT NULL,digest text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor,key));CREATE TABLE IF NOT EXISTS provider_inbox(receipt_id text PRIMARY KEY REFERENCES receipts(id),recipient text NOT NULL,html text NOT NULL,accepted_at timestamptz NOT NULL DEFAULT now());CREATE TABLE IF NOT EXISTS provider_control(id integer PRIMARY KEY CHECK(id=1),outage boolean NOT NULL DEFAULT false,ambiguous_next boolean NOT NULL DEFAULT false);INSERT INTO provider_control(id) VALUES(1) ON CONFLICT DO NOTHING;`,
  );
  const pipeline = await createPipeline(db, {
    ...options,
    redisUrl: options.redisUrl ?? process.env.REDIS_URL,
    namespace: options.namespace ?? process.env.QUEUE_NAMESPACE,
  });
  const routes: Route[] = [
    {
      method: "GET",
      path: "workspace",
      handle: async ({ user }) => ({
        mode: pipeline.mode,
        receipts: (
          await db.query(
            "SELECT r.*,o.id AS outbox_id,o.status,o.attempts,o.generation,o.last_error,o.delivered_at FROM receipts r JOIN mail_outbox o ON o.receipt_id=r.id WHERE r.actor=$1 ORDER BY r.created_at DESC LIMIT 100",
            [user.id],
          )
        ).rows,
        provider: (
          await db.query(
            "SELECT p.receipt_id,p.recipient,p.accepted_at FROM provider_inbox p JOIN receipts r ON r.id=p.receipt_id WHERE r.actor=$1 ORDER BY p.accepted_at DESC",
            [user.id],
          )
        ).rows,
        control:
          user.role === "OPERATOR"
            ? (
                await db.query(
                  "SELECT outage,ambiguous_next FROM provider_control WHERE id=1",
                )
              ).rows[0]
            : null,
      }),
    },
    {
      method: "POST",
      path: "receipts",
      roles: ["OPERATOR", "MEMBER"],
      handle: async ({ req, user }) => {
        const body = z
            .object({
              key: z.string().uuid(),
              name: z.string().trim().min(2).max(80),
              recipient: z
                .email()
                .refine(
                  (s) => s.endsWith("@example.test"),
                  "Use an @example.test address; no real mail is sent",
                ),
              amount: z.string().regex(/^[1-9]\d{0,10}$/),
              reference: z.string().trim().min(3).max(80),
            })
            .strict()
            .parse(req.body),
          digest = hash(JSON.stringify(body));
        const id = uid("receipt"),
          html = await receiptHtml({
            id,
            name: body.name,
            amount: body.amount,
            reference: body.reference,
          });
        return db.transaction(async (tx) => {
          await tx.query("SELECT id FROM demo_users WHERE id=$1 FOR UPDATE", [
            user.id,
          ]);
          const old = (
            await tx.query<any>(
              "SELECT * FROM mail_commands WHERE actor=$1 AND key=$2",
              [user.id, body.key],
            )
          ).rows[0];
          if (old) {
            if (old.digest !== digest)
              fail(422, "IDEMPOTENCY_PAYLOAD_MISMATCH");
            return old.response;
          }
          await tx.query(
            "INSERT INTO receipts(id,actor,recipient,name,amount,reference) VALUES($1,$2,$3,$4,$5,$6)",
            [
              id,
              user.id,
              body.recipient,
              body.name,
              body.amount,
              body.reference,
            ],
          );
          const outbox = uid("mail");
          await tx.query(
            "INSERT INTO mail_outbox(id,receipt_id,recipient,html) VALUES($1,$2,$3,$4)",
            [outbox, id, body.recipient, html],
          );
          const response = { id, outbox, status: "PENDING" };
          await tx.query("INSERT INTO mail_commands VALUES($1,$2,$3,$4)", [
            user.id,
            body.key,
            digest,
            JSON.stringify(response),
          ]);
          return response;
        });
      },
    },
    {
      method: "POST",
      path: "dispatch",
      roles: ["OPERATOR"],
      handle: async () => {
        await pipeline.dispatch();
        return { dispatched: true };
      },
    },
    {
      method: "POST",
      path: "provider",
      roles: ["OPERATOR"],
      handle: async ({ req }) => {
        const b = z
          .object({ outage: z.boolean(), ambiguousNext: z.boolean() })
          .strict()
          .parse(req.body);
        await db.query(
          "UPDATE provider_control SET outage=$1,ambiguous_next=$2 WHERE id=1",
          [b.outage, b.ambiguousNext],
        );
        return b;
      },
    },
    {
      method: "POST",
      path: "outbox/:id/retry",
      roles: ["OPERATOR"],
      handle: async ({ req }) => {
        const row = await db.query(
          "UPDATE mail_outbox SET status='PENDING',generation=generation+1,last_error=NULL WHERE id=$1 AND status='DEAD' RETURNING id",
          [req.params.id],
        );
        if (!row.rows.length) fail(409, "ONLY_DEAD_LETTERS_CAN_RETRY");
        return { queued: true };
      },
    },
    {
      method: "GET",
      path: "receipts/:id/preview",
      handle: async ({ req, res, user }) => {
        const r = (
          await db.query<any>(
            "SELECT o.html FROM mail_outbox o JOIN receipts r ON r.id=o.receipt_id WHERE r.id=$1 AND r.actor=$2",
            [req.params.id, user.id],
          )
        ).rows[0];
        if (!r) fail(404, "RECEIPT_NOT_FOUND");
        res.setHeader(
          "Content-Security-Policy",
          "default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'; sandbox",
        );
        res.type("html").send(r.html);
      },
    },
  ];
  try {
    const web = await runtime({
      db,
      root: ROOT,
      slug: "queuemailer",
      users: [
        { id: "sam", name: "Sam Divin", role: "OPERATOR" },
        { id: "ines", name: "Inès Keza", role: "MEMBER" },
      ],
      routes,
    });
    return {
      ...web,
      db,
      pipeline,
      dispose: async () => {
        await pipeline.dispose();
        await web.dispose();
      },
    };
  } catch (e) {
    await pipeline.dispose();
    await db.close();
    throw e;
  }
}
