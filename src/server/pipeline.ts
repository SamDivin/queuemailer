import { Queue, Worker, type Job } from "bullmq";
import IORedis from "ioredis";
import crypto from "node:crypto";
import type { Database } from "./database.js";
export async function createPipeline(
  db: Database,
  options: {
    redisUrl?: string;
    namespace?: string;
    backoff?: number;
    auto?: boolean;
  } = {},
) {
  const name =
    options.namespace ??
    "queuemailer-" +
      crypto
        .createHash("sha256")
        .update(
          process.env.DATABASE_URL ?? process.env.DATABASE_PATH ?? "portable",
        )
        .digest("hex")
        .slice(0, 16);
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw Error("INVALID_QUEUE_NAMESPACE");
  let queue: Queue | undefined,
    worker: Worker | undefined,
    connection: IORedis | undefined,
    timer: ReturnType<typeof setInterval> | undefined,
    closed = false,
    busy = false;
  const errors: string[] = [];
  async function attempt(id: string, final: boolean) {
    const r = (
      await db.query<any>("SELECT * FROM mail_outbox WHERE id=$1", [id])
    ).rows[0];
    if (!r || r.status === "DELIVERED" || r.status === "DEAD") return;
    try {
      await db.query("UPDATE mail_outbox SET attempts=attempts+1 WHERE id=$1", [
        id,
      ]);
      const control = (
        await db.query<any>("SELECT * FROM provider_control WHERE id=1")
      ).rows[0];
      if (control.outage) throw Error("PROVIDER_UNAVAILABLE");
      // Provider accepts an idempotency key independent of a worker lease. This inbox models that provider contract.
      await db.transaction(async (tx) => {
        await tx.query(
          "INSERT INTO provider_inbox(receipt_id,recipient,html) SELECT receipt_id,recipient,html FROM mail_outbox WHERE id=$1 ON CONFLICT(receipt_id) DO NOTHING",
          [id],
        );
      });
      const ambiguous = await db.transaction(async (tx) => {
        const c = (
          await tx.query<any>(
            "SELECT * FROM provider_control WHERE id=1 FOR UPDATE",
          )
        ).rows[0];
        if (c.ambiguous_next) {
          await tx.query(
            "UPDATE provider_control SET ambiguous_next=false WHERE id=1",
          );
          return true;
        }
        return false;
      });
      if (ambiguous) throw Error("ACK_LOST_AFTER_PROVIDER_ACCEPTED");
      await db.query(
        "UPDATE mail_outbox SET status='DELIVERED',last_error=NULL,delivered_at=now() WHERE id=$1",
        [id],
      );
    } catch (e) {
      await db.query(
        "UPDATE mail_outbox SET status=$2,last_error=$3 WHERE id=$1 AND status<>'DELIVERED'",
        [id, final ? "DEAD" : "QUEUED", (e as Error).message],
      );
      throw e;
    }
  }
  if (options.redisUrl) {
    connection = new IORedis(options.redisUrl, { maxRetriesPerRequest: null });
    connection.on("error", () => {
      errors.push("REDIS_CONNECTION_ERROR");
      if (errors.length > 20) errors.shift();
    });
