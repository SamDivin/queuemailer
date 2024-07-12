"use client";
import { useEffect, useState, type ReactNode } from "react";
export function useWorkspace(slug: string) {
  const [user, setUser] = useState<any>(null),
    [data, setData] = useState<any>(null),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false),
    [identity, setIdentity] = useState("sam");
  const base = "/apps/" + slug + "/api/";
  async function api(path: string, body?: unknown, method?: string) {
    const r = await fetch(base + path, {
      method: method ?? (body ? "POST" : "GET"),
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "progression",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const value = await r.json();
    if (!r.ok) throw Error(value.error ?? "Request failed");
    return value;
  }
  async function load() {
    const d = await api("workspace");
    setData(d);
    return d;
  }
  useEffect(() => {
    void api("me")
      .then(async (m) => {
        setUser(m.user);
        await load();
      })
      .catch(() => {});
  }, []);
  async function login() {
    setBusy(true);
    try {
      const r = await api("session", {
        userId: identity,
        password: "demo-progress2023",
      });
      setUser(r.user);
      await load();
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function run(fn: () => Promise<string | void>) {
    setBusy(true);
    setNotice("");
    try {
      const text = await fn();
      await load();
      if (text) setNotice(text);
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    await api("session", undefined, "DELETE");
    setData(null);
    setUser(null);
  }
  return {
    user,
    data,
    notice,
    busy,
    identity,
    setIdentity,
    login,
    logout,
    run,
    api,
    load,
  };
}
export function Entry({
  w,
  title,
  kicker,
  headline,
  copy,
}: {
  w: ReturnType<typeof useWorkspace>;
  title: string;
  kicker: string;
  headline: string;
  copy: string;
}) {
  return (
    <main className="entry">
      <section className="entry-story">
        <a className="wordmark" href="#main">
          <span className="logo">↗</span>
          {title}
        </a>
        <p className="eyebrow">{kicker}</p>
        <h1>{headline}</h1>
        <p className="lead">{copy}</p>
        <svg
          className="entry-art"
          viewBox="0 0 500 220"
          role="img"
          aria-label="Connected, verifiable transaction stages"
        >
          <path
            d="M30 160C130 160 100 45 245 70S345 190 465 45"
            fill="none"
            stroke="currentColor"
            opacity=".3"
            strokeWidth="2"
          />
          <circle cx="60" cy="150" r="30" fill="currentColor" opacity=".15" />
          <circle cx="245" cy="70" r="42" fill="currentColor" opacity=".25" />
          <circle cx="450" cy="60" r="28" fill="currentColor" opacity=".15" />
          <path
            d="m229 70 12 12 23-26"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
          />
        </svg>
        <small>DESIGNED & ENGINEERED BY SAM DIVIN</small>
      </section>
      <section className="entry-form" id="main">
        <p className="eyebrow">INTERACTIVE ENGINEERING DEMO</p>
        <h2>See it working.</h2>
        <p>
          Explore the system with seeded identities. No external emails, lending
          offers or real money.
        </p>
        <label>
          Demo identity
          <select
            value={w.identity}
            onChange={(e) => w.setIdentity(e.target.value)}
          >
            <option value="sam">
              Sam Divin · {title === "QueueMailer" ? "operator" : "member"}
            </option>
            <option value="ines">Inès Keza · member</option>
          </select>
        </label>
        <button
          className="primary"
          onClick={() => void w.login()}
          disabled={w.busy}
        >
          Enter workspace <span aria-hidden="true">↗</span>
        </button>
        <p className="hint">
          Local demo password is prefilled by the sign-in action. The repository
          documents authentication and deployment boundaries.
        </p>
        {w.notice && <p role="alert">{w.notice}</p>}
      </section>
    </main>
  );
}
export function Shell({
  w,
  title,
  tagline,
  children,
}: {
  w: ReturnType<typeof useWorkspace>;
  title: string;
  tagline: string;
  children: ReactNode;
}) {
  return (
    <>
      <a href="#main" className="skip">
        Skip to workspace
      </a>
      <header className="bar">
        <a className="wordmark" href={"/apps/" + title.toLowerCase() + "/"}>
          <span className="logo">↗</span>
          {title}
          <span className="tag">{tagline}</span>
        </a>
        <div className="account">
          <span>
            <strong>{w.user.name}</strong>
            <small>{w.user.role.toLowerCase()} / demonstration</small>
          </span>
          <button onClick={() => void w.logout()} className="subtle">
            Sign out
          </button>
        </div>
      </header>
      <main className="workspace" id="main">
        <div className="workspace-label">
          <span>SAM DIVIN / SYSTEMS ENGINEERING</span>
          <span>
            LIVE WORKSPACE <i />
          </span>
        </div>
        {w.notice && (
          <div className="notice" role="status">
            {w.notice}
          </div>
        )}
        {children}
      </main>
      <footer>
        <span>{title.toUpperCase()} · INDEPENDENT ENGINEERING</span>
        <span>Clear contracts. Observable behavior. Verifiable results.</span>
      </footer>
    </>
  );
}
export function Download({
  value,
  name,
  label,
}: {
  value: unknown;
  name: string;
  label: string;
}) {
  return (
    <button
      className="subtle"
      onClick={() => {
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(value, null, 2)], {
            type: "application/json",
          }),
        );
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      {label} ↗
    </button>
  );
}
