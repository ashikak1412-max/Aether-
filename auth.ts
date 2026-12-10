import type { AppState } from "./types";

export const SESSION_KEY = "aether:session";
export const ACCOUNTS_KEY = "aether:accounts";
export const dataKey = (u: string) => `aether:data:${u}`;

export function normalizeUser(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_.-]/g, "");
}

async function sha256(text: string) {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  // very small fallback for non-secure contexts
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0")).repeat(2);
}

export const deriveKey = (user: string, pin: string) => sha256(`aether|${user}|${pin}`);

export function readAccounts(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) ?? "{}");
  } catch {
    return {};
  }
}
export function getKey(user: string) {
  return readAccounts()[user] ?? null;
}

async function post(body: unknown, ms = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    return await fetch("/api/sync", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: ctl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export type EnterResult = { ok: true; created: boolean; restored: boolean } | { ok: false; error: string };

export async function enter(nameRaw: string, pin: string): Promise<EnterResult> {
  const username = normalizeUser(nameRaw);
  if (username.length < 2) return { ok: false, error: "Pick a name with at least 2 letters or numbers." };
  if (pin.length < 4) return { ok: false, error: "Your PIN needs at least 4 digits." };
  const key = await deriveKey(username, pin);
  const accounts = readAccounts();

  if (accounts[username]) {
    if (accounts[username] !== key) return { ok: false, error: "That PIN doesn't match this name." };
    localStorage.setItem(SESSION_KEY, username);
    return { ok: true, created: false, restored: false };
  }

  let restored = false;
  try {
    const res = await post({ mode: "enter", username, key });
    if (res.status === 401) return { ok: false, error: "That name already exists with a different PIN." };
    if (res.ok) {
      const j = (await res.json()) as { status: string; data?: AppState | null };
      if (j.status === "ok" && j.data) {
        localStorage.setItem(dataKey(username), JSON.stringify(j.data));
        restored = true;
      }
    }
  } catch {
    /* offline – create a local account, it will back up later */
  }
  accounts[username] = key;
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  localStorage.setItem(SESSION_KEY, username);
  return { ok: true, created: !restored, restored };
}

export type SyncResult =
  | { status: "saved"; updatedAt: number }
  | { status: "newer"; updatedAt: number }
  | { status: "error" | "offline" };

export async function pushState(username: string, state: AppState, force = false): Promise<SyncResult> {
  const key = getKey(username);
  if (!key) return { status: "error" };
  try {
    const res = await post({ mode: "push", username, key, data: state, updatedAt: state.updatedAt, force }, 15000);
    if (!res.ok) return { status: "error" };
    const j = (await res.json()) as { status: string; updatedAt?: number };
    if (j.status === "newer") return { status: "newer", updatedAt: j.updatedAt ?? 0 };
    return { status: "saved", updatedAt: state.updatedAt };
  } catch {
    return { status: "offline" };
  }
}

export async function pullState(username: string): Promise<AppState | null> {
  const key = getKey(username);
  if (!key) return null;
  try {
    const res = await post({ mode: "pull", username, key }, 15000);
    if (!res.ok) return null;
    const j = (await res.json()) as { data?: AppState | null };
    return j.data ?? null;
  } catch {
    return null;
  }
}
