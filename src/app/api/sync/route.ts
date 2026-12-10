import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { accounts } from "@/db/schema";

export const dynamic = "force-dynamic";

const USER_RE = /^[a-z0-9_.-]{2,32}$/;
const KEY_RE = /^[a-f0-9]{16,128}$/;

function hashKey(key: string, salt: string) {
  return scryptSync(key, salt, 32).toString("hex");
}

function verify(key: string, salt: string, expected: string) {
  const a = Buffer.from(hashKey(key, salt), "hex");
  const b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

type Body = {
  mode?: "enter" | "push" | "pull";
  username?: string;
  key?: string;
  data?: unknown;
  updatedAt?: number;
  force?: boolean;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    const len = Number(req.headers.get("content-length") ?? 0);
    if (len > 6_000_000) return Response.json({ error: "too_large" }, { status: 413 });
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }

  const username = String(body.username ?? "").toLowerCase();
  const key = String(body.key ?? "");
  if (!USER_RE.test(username) || !KEY_RE.test(key)) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  try {
    const [row] = await db.select().from(accounts).where(eq(accounts.username, username)).limit(1);

    if (!row) {
      if (body.mode === "pull") return Response.json({ error: "not_found" }, { status: 404 });
      const salt = randomBytes(16).toString("hex");
      await db.insert(accounts).values({
        username,
        salt,
        keyHash: hashKey(key, salt),
        data: body.mode === "push" ? (body.data ?? null) : null,
        clientUpdatedAt: body.mode === "push" ? Number(body.updatedAt ?? 0) : 0,
      });
      return Response.json({ status: "created" });
    }

    if (!verify(key, row.salt, row.keyHash)) {
      return Response.json({ error: "wrong_pin" }, { status: 401 });
    }

    if (body.mode === "push") {
      const incoming = Number(body.updatedAt ?? 0);
      if (!body.force && incoming < row.clientUpdatedAt) {
        return Response.json({ status: "newer", updatedAt: row.clientUpdatedAt });
      }
      await db
        .update(accounts)
        .set({ data: body.data ?? null, clientUpdatedAt: incoming, updatedAt: new Date() })
        .where(eq(accounts.username, username));
      return Response.json({ status: "saved", updatedAt: incoming });
    }

    return Response.json({ status: "ok", data: row.data, updatedAt: row.clientUpdatedAt });
  } catch {
    return Response.json({ error: "server" }, { status: 500 });
  }
}
