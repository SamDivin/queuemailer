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
