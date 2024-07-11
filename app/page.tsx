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
                }
              >
                Lose the next acknowledgement
              </button>
              <div className="controls">
                <button
                  className="primary"
                  disabled={w.busy}
                  onClick={() =>
                    void w.run(async () => {
                      await w.api("dispatch", {});
                      return "Dispatch complete. BullMQ work continues asynchronously when Redis is connected.";
                    })
                  }
                >
                  Dispatch pending receipts ↗
                </button>
              </div>
              <p className="section-note">
                Three attempts per generation. BullMQ uses exponential backoff
                with real Redis. Portable preview retries explicitly and is not
                a BullMQ deployment.
              </p>
            </section>
          )}
          <section className="card evidence">
            <p className="eyebrow">THE DELIVERY CONTRACT</p>
            <h3>
              Retry the request.
              <br />
              Not the side effect.
            </h3>
            <p>
              Stable delivery identity + provider-side deduplication bridge the
              gap between “accepted” and “acknowledged.” The simulator enforces
              a unique receipt ID.
            </p>
          </section>
        </div>
        <div>
          <section className="card">
            <div className="card-head">
              <div>
                <p className="eyebrow">03 / OBSERVE</p>
                <h2>The delivery ledger.</h2>
              </div>
              <button
                className="subtle"
                onClick={() =>
                  void w.run(async () => {
                    await w.load();
                  })
                }
              >
                Refresh
              </button>
            </div>
            {rows.length ? (
              <div className="table-wrap">
                <table>
                  <caption>Your latest 100 recorded receipt intents</caption>
                  <thead>
                    <tr>
                      <th>Receipt / recipient</th>
                      <th>Amount</th>
                      <th>Delivery</th>
                      <th>Attempts</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r: any) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{r.reference}</strong>
                          <small>{r.recipient}</small>
                          {r.last_error && (
                            <small>
                              {r.last_error.replaceAll("_", " ").toLowerCase()}
                            </small>
                          )}
                        </td>
                        <td>{Number(r.amount).toLocaleString("en-US")}</td>
                        <td>
                          <span className={"status " + r.status}>
                            {r.status}
                          </span>
                        </td>
                        <td>{r.attempts}</td>
                        <td>
                          <button
                            className="subtle"
                            onClick={() => setPreview(r.id)}
                          >
                            Preview
                          </button>
                          {r.status === "DEAD" &&
                            w.user.role === "OPERATOR" && (
                              <button
                                className="subtle"
                                style={{ marginLeft: 5 }}
                                onClick={() =>
                                  void w.run(async () => {
                                    await w.api(
                                      "outbox/" + r.outbox_id + "/retry",
                                      {},
                                    );
                                    return "Dead letter returned to a new delivery generation.";
                                  })
                                }
                              >
                                Retry
                              </button>
                            )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">
                <strong>A clean slate. A durable promise.</strong>Record a
                receipt to follow its delivery from intent to acknowledgement.
              </div>
            )}
          </section>
          <section className="card">
            <div className="card-head">
              <h3>What the provider accepted.</h3>
              <Download
                value={d.provider}
                name="queuemailer-delivery-evidence.json"
                label="Export evidence"
              />
            </div>
            {d.provider.length ? (
              d.provider.map((p: any) => (
                <p key={p.receipt_id} className="section-note">
                  <span className="badge">ACCEPTED ONCE</span> {p.recipient}
                  <br />
                  {p.receipt_id}
                </p>
              ))
            ) : (
              <p className="section-note">
                No provider acceptance yet. An outage must never fabricate a
                delivery.
              </p>
            )}
          </section>
          {preview && (
            <section className="card">
              <div className="card-head">
                <h3>Your receipt, rendered.</h3>
                <button className="subtle" onClick={() => setPreview("")}>
                  Close preview
                </button>
              </div>
              <iframe
                title="Rendered receipt preview"
                className="receipt-preview"
                sandbox=""
                src={"/apps/queuemailer/api/receipts/" + preview + "/preview"}
              />
            </section>
          )}
        </div>
      </div>
    </Shell>
  );
}
