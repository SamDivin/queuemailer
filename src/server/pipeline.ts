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
