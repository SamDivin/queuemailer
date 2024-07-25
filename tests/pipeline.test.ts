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
});
it("receipt and durable outbox commit together, duplicate command replays and mismatched payload fails", async () => {
  const b = receipt(),
    r = await post("receipts", b);
  expect(r.status).toBe(201);
  expect((await outbox(r.body.id)).status).toBe("PENDING");
  expect((await post("receipts", b)).body).toEqual(r.body);
  expect((await post("receipts", { ...b, amount: "26000" })).status).toBe(422);
  expect(
    (
      await s.db.query("SELECT * FROM mail_outbox WHERE receipt_id=$1", [
        r.body.id,
      ])
    ).rows,
  ).toHaveLength(1);
});
it("rolled-back business transaction leaves no delivery intent", async () => {
  await expect(
    s.db.transaction(async (tx) => {
      await tx.query(
        "INSERT INTO receipts(id,actor,recipient,name,amount,reference) VALUES('rollback','sam','x@example.test','X','1','rollback')",
      );
      await tx.query(
        "INSERT INTO mail_outbox(id,receipt_id,recipient,html) VALUES('rollback','rollback','x@example.test','body')",
      );
      throw Error("CRASH_BEFORE_COMMIT");
    }),
  ).rejects.toThrow("CRASH_BEFORE_COMMIT");
  expect(
    (await s.db.query("SELECT * FROM mail_outbox WHERE id='rollback'")).rows,
  ).toHaveLength(0);
});
it("provider outage exhausts three attempts into an inspectable dead letter without fabricating acceptance", async () => {
  await post("provider", { outage: true, ambiguousNext: false });
  const r = await post("receipts", receipt());
  const row = await finish(r.body.id, "DEAD");
  expect(row.attempts).toBe(3);
  expect(row.last_error).toBe("PROVIDER_UNAVAILABLE");
  expect(
    (
      await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
        r.body.id,
      ])
    ).rows,
  ).toHaveLength(0);
});
it("dead-letter recovery creates a new job generation and one provider acceptance", async () => {
  await post("provider", { outage: false, ambiguousNext: false });
  const row = (
    await s.db.query<any>(
      "SELECT * FROM mail_outbox WHERE status='DEAD' ORDER BY created_at DESC LIMIT 1",
    )
  ).rows[0];
  expect((await post("outbox/" + row.id + "/retry", {})).status).toBe(201);
  await finish(row.receipt_id, "DELIVERED");
  await s.pipeline.dispatch();
  expect(
    (
      await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
        row.receipt_id,
      ])
    ).rows,
  ).toHaveLength(1);
});
it("lost acknowledgement after provider acceptance retries with a stable provider key and never duplicates", async () => {
  await post("provider", { outage: false, ambiguousNext: true });
  const r = await post("receipts", receipt());
  const row = await finish(r.body.id, "DELIVERED");
  expect(row.attempts).toBe(2);
  expect(
    (
      await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
        r.body.id,
      ])
    ).rows,
  ).toHaveLength(1);
});
it("overlapping and repeated dispatch calls preserve one job and one provider acceptance", async () => {
  const r = await post("receipts", receipt());
  await Promise.all(Array.from({ length: 8 }, () => s.pipeline.dispatch()));
  await finish(r.body.id, "DELIVERED");
  await s.pipeline.dispatch();
  if (s.pipeline.queue) {
    const row = await outbox(r.body.id),
      job = await s.pipeline.queue.getJob(row.id + "-r0");
    expect(await job!.getState()).toBe("completed");
  }
  expect(
    (
      await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
        r.body.id,
      ])
    ).rows,
  ).toHaveLength(1);
});
it("valid member tokens cannot control provider, dispatch, retry or read another member receipt", async () => {
  const r = await post("receipts", receipt());
  expect(
    (await post("provider", { outage: true, ambiguousNext: false }, "ines"))
      .status,
  ).toBe(403);
  expect((await post("dispatch", {}, "ines")).status).toBe(403);
  expect(
    (await post("outbox/" + r.body.outbox + "/retry", {}, "ines")).status,
  ).toBe(403);
  expect(
    (
      await request(host)
        .get(base + "/receipts/" + r.body.id + "/preview")
        .set("Authorization", "Bearer " + tokens.ines)
    ).status,
  ).toBe(404);
});
it("React Email escapes user content, includes dark-mode/receipt semantics and forbids real recipients", async () => {
  const html = await receiptHtml({
    id: "r",
    name: "<script>alert(1)</script>",
    amount: "1",
    reference: "<img src=x onerror=alert(1)>",
  });
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("prefers-color-scheme:dark");
  expect(html).toContain("demonstration");
  expect(
    (await post("receipts", receipt({ recipient: "real@example.com" }))).status,
  ).toBe(400);
});
it("transient provider outage recovers within the retry budget without a manual replay", async () => {
  await post("provider", { outage: true, ambiguousNext: false });
  const r = await post("receipts", receipt());
  const recovery = (async()=>{const deadline=Date.now()+5000;while(Date.now()<deadline){if((await outbox(r.body.id)).attempts>=1){await s.db.query('UPDATE provider_control SET outage=false WHERE id=1');return;}await new Promise(resolve=>setTimeout(resolve,2));}throw Error('No first attempt observed');})();
  try {
    const row = await finish(r.body.id, "DELIVERED");
    expect(row.attempts).toBeGreaterThanOrEqual(2);
    expect(row.attempts).toBeLessThanOrEqual(3);
    expect(
      (
        await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
          r.body.id,
        ])
      ).rows,
    ).toHaveLength(1);
  } finally {
    await recovery;
  }
});
it("dispatcher/worker shutdown before enqueue retains committed intent and recovery delivers once", async () => {
  const { createPipeline } = await import("../src/server/pipeline.js");
  const r = await post("receipts", receipt());
  expect((await outbox(r.body.id)).status).toBe("PENDING");
  const name = s.pipeline.name;
  await s.pipeline.dispose();
  const recovered = await createPipeline(s.db, {
    redisUrl: process.env.REDIS_URL,
    namespace: name,
    backoff: 30,
    auto: false,
  });
  try {
    await recovered.dispatch();
    const deadline = Date.now() + 10000;
    while (
      (await outbox(r.body.id)).status !== "DELIVERED" &&
      Date.now() < deadline
    )
      await new Promise((resolve) => setTimeout(resolve, 30));
    expect((await outbox(r.body.id)).status).toBe("DELIVERED");
    expect(
      (
        await s.db.query("SELECT * FROM provider_inbox WHERE receipt_id=$1", [
          r.body.id,
        ])
      ).rows,
    ).toHaveLength(1);
  } finally {
    await recovered.dispose();
  }
});
