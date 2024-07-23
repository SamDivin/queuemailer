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
