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
