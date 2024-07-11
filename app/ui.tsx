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
