import { beforeAll, afterAll, it, expect } from "vitest";
import express from "express";
import request from "supertest";
import crypto from "node:crypto";
import { createService } from "../src/server/service.js";
import { receiptHtml } from "../src/shared/receipt.js";
let s: Awaited<ReturnType<typeof createService>>, host: express.Express;
const tokens: Record<string, string> = {},
  base = "/apps/queuemailer/api",
  key = () => crypto.randomUUID();
const post = (p: string, b: any, u = "sam") =>
  request(host)
    .post(base + "/" + p)
    .set("Authorization", "Bearer " + tokens[u])
    .send(b);
const receipt = (extra = {}) => ({
  key: key(),
  name: "Aline Uwase",
  recipient: "aline@example.test",
  amount: "25000",
  reference: "KIVU-001",
  ...extra,
});
async function outbox(id: string) {
  return (
    await s.db.query<any>("SELECT * FROM mail_outbox WHERE receipt_id=$1", [id])
  ).rows[0];
}
async function finish(id: string, status: string) {
  await s.pipeline.dispatch();
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    const row = await outbox(id);
    if (row.status === status) return row;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw Error(
    "Timed out waiting for " + status + ": " + JSON.stringify(await outbox(id)),
  );
}
beforeAll(async () => {
  s = await createService(undefined, {
    namespace: "test-" + crypto.randomBytes(6).toString("hex"),
    redisUrl: process.env.REDIS_URL,
    backoff: 30,
    auto: false,
  });
  host = express();
  host.use("/apps/queuemailer", s.app);
  for (const userId of ["sam", "ines"]) {
    const r = await request(host)
      .post(base + "/session")
      .set("X-Requested-With", "progression")
      .send({ userId, password: "demo-progress2023", channel: "mobile" });
    tokens[userId] = r.body.token;
  }
}, 30000);
afterAll(async () => {
  await s.dispose();
