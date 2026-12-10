"use client";

import { useState } from "react";
import { enter } from "@/lib/auth";
import { Btn, inputCls } from "./ui";

export default function Login({ onDone }: { onDone: (u: string) => void }) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const r = await enter(name, pin);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    onDone(localStorage.getItem("aether:session") ?? "");
  };

  return (
    <main className="relative mx-auto flex min-h-dvh max-w-md flex-col justify-between overflow-hidden px-7 pb-8 pt-16 safe-top safe-bottom">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-20 blur-3xl" style={{ background: "var(--accent)" }} />
      <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 h-72 w-72 rounded-full opacity-10 blur-3xl" style={{ background: "var(--color-habit)" }} />

      <div className="anim-rise relative">
        <div className="mb-10 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-11 w-11 rounded-2xl" />
          <span className="text-sm font-medium uppercase tracking-[0.5em] text-ink">Aether</span>
        </div>
        <h1 className="font-serif text-[2.6rem] font-normal leading-[1.08] tracking-tight">
          YOU DON&apos;T WAKE UP TO BE <span className="text-accent">AVERAGE.</span>
        </h1>
        <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-mute">Tasks, habits, training, fuel and movement — one calm place that works even without a signal.</p>
      </div>

      <form onSubmit={submit} className="anim-rise relative mt-10 space-y-3" style={{ animationDelay: ".1s" }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="username" autoCapitalize="none" className={inputCls} />
        <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 12))} placeholder="PIN (4+ digits)" inputMode="numeric" type="password" autoComplete="current-password" className={inputCls} />
        {err && <p className="px-1 text-sm text-heart">{err}</p>}
        <Btn type="submit" disabled={busy || name.trim().length < 2 || pin.length < 4} className="w-full !py-4 text-base">{busy ? "One moment…" : "Begin"}</Btn>
        <p className="px-2 pt-1 text-center text-xs leading-relaxed text-mute">New here? Pick a name and PIN and your space is created. Returning? The same name and PIN bring everything back — on any device.</p>
      </form>
    </main>
  );
}
