"use client";
import { useEffect, useState } from "react";
import { Entry, Shell, useWorkspace, Download } from "./ui";
export default function Page() {
  const w = useWorkspace("queuemailer"),
    [name, setName] = useState("Aline Uwase"),
    [recipient, setRecipient] = useState("aline@example.test"),
    [amount, setAmount] = useState("25000"),
    [reference, setReference] = useState("KIVU-2024-001"),
    [preview, setPreview] = useState("");
  useEffect(() => {
    if (!w.user) return;
    const t = setInterval(() => {
      void w.load().catch(() => {});
    }, 2500);
    return () => clearInterval(t);
  }, [w.user]);
  if (!w.user || !w.data)
    return (
      <Entry
        w={w}
        title="QueueMailer"
        kicker="RELIABLE ASYNCHRONOUS DELIVERY"
        headline="Recorded once. Delivered with care."
        copy="A receipt should outlive a provider outage. Transactional outbox, observable retries and a delivery trail you can actually inspect."
      />
    );
  const d = w.data,
    rows = d.receipts,
    delivered = rows.filter((r: any) => r.status === "DELIVERED").length,
    dead = rows.filter((r: any) => r.status === "DEAD").length;
  return (
    <Shell w={w} title="QueueMailer" tagline="Delivery, without the doubt">
      <div className="hero-row">
        <div>
          <p className="eyebrow">RESILIENCE IS A PRODUCT FEATURE</p>
          <h1>
            A promise.
            <br />
            Not a best effort.
          </h1>
          <p className="lead">
            Commit the receipt. Let the pipeline do the waiting. Follow every
            retry, inspect every dead letter, and know what reached the
            provider.
          </p>
        </div>
        <div className="hero-side">
          <span className="badge">{d.mode}</span>
          <p style={{ marginTop: 14 }}>
            The provider inbox is a local idempotency-contract simulator. No
            external email is sent. Worker retries alone cannot guarantee
            exactly-once delivery.
          </p>
        </div>
      </div>
      <div className="stats">
        {[
          ["Receipts recorded", rows.length, "Atomic receipt + outbox"],
          ["Delivered", delivered, "Durable provider acknowledgement"],
          [
            "Awaiting delivery",
            rows.length - delivered - dead,
            "Safe to retry",
          ],
          ["Dead letters", dead, "Visible. Recoverable."],
        ].map(([label, value, note]) => (
          <div className="stat" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="grid">
        <div>
          <section className="card">
            <p className="eyebrow">01 / RECORD</p>
            <h2>Make it official.</h2>
            <label>
              Recipient name
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
              />
            </label>
            <label>
              Email · example.test only
              <input
                type="email"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
              />
            </label>
            <div className="form-row">
              <label>
                Amount · RWF
                <input
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              <label>
                Reference
                <input
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  maxLength={80}
                />
              </label>
            </div>
            <button
              className="primary"
              disabled={w.busy}
              onClick={() =>
                void w.run(async () => {
                  await w.api("receipts", {
                    key: crypto.randomUUID(),
                    name,
                    recipient,
                    amount,
                    reference,
                  });
                  return "Receipt and outbox committed atomically.";
                })
              }
            >
              Record receipt <span aria-hidden="true">↗</span>
            </button>
            <p className="section-note">
              The transaction does not wait for the mail provider. Your durable
              outbox retains the delivery intent.
            </p>
          </section>
          {w.user.role === "OPERATOR" && (
            <section className="card">
              <p className="eyebrow">02 / TEST THE FAILURE</p>
              <h3>Resilience you can see.</h3>
              <label className="switch-row">
                <input
                  type="checkbox"
                  checked={d.control.outage}
                  disabled={w.busy}
                  onChange={(e) => {
                    const outage = e.target.checked;
                    void w.run(async () => {
                      await w.api("provider", {
                        outage,
                        ambiguousNext: d.control.ambiguous_next,
                      });
                      return outage
                        ? "Provider outage enabled."
                        : "Provider recovered.";
                    });
                  }}
                />
                Simulate provider outage
              </label>
              <button
                className="subtle"
                style={{ marginTop: 15 }}
                disabled={w.busy}
                onClick={() =>
                  void w.run(async () => {
                    await w.api("provider", {
                      outage: false,
                      ambiguousNext: true,
                    });
                    return "Next provider acceptance will lose its acknowledgement. Retry uses the same delivery key.";
                  })
