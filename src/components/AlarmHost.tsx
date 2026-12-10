"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fmtTime, parseYmd, pad, todayStr } from "@/lib/date";
import { habitDoneOn, habitDueOn, taskDoneOn, taskOccursOn } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { Btn, Icon } from "./ui";

interface Ring {
  key: string;
  kind: "task" | "habit" | "test";
  id: string;
  title: string;
  time?: string;
  date: string;
}

const FIRED = "aether:fired";
const readFired = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(FIRED) ?? "{}");
  } catch {
    return {};
  }
};

export function playChime(vol = 0.18) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const notes = [660, 880, 660, 880];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t0 = ctx.currentTime + i * 0.22;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(vol, t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(t0);
      o.stop(t0 + 0.22);
    });
    setTimeout(() => ctx.close().catch(() => undefined), 1500);
  } catch {
    /* audio unavailable */
  }
}

export function useTestAlarm() {
  return () => {
    window.dispatchEvent(new CustomEvent("aether:test-alarm"));
  };
}

export default function AlarmHost() {
  const { state, today, toggleTask, toggleHabit } = useStore();
  const [rings, setRings] = useState<Ring[]>([]);
  const snoozes = useRef<{ ring: Ring; at: number }[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const notify = useCallback((r: Ring) => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const opts: NotificationOptions = { body: r.time ? `${r.title} · ${r.time}` : r.title, tag: r.key, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png" };
    navigator.serviceWorker?.ready.then((reg) => reg.showNotification("AETHER", opts)).catch(() => {
      try { new Notification("AETHER", opts); } catch { /* ignore */ }
    });
  }, []);

  const fire = useCallback(
    (r: Ring) => {
      setRings((cur) => (cur.some((x) => x.key === r.key) ? cur : [...cur, r]));
      notify(r);
      const p = stateRef.current.prefs;
      if (p.haptics && navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
      if (p.sound) playChime();
    },
    [notify]
  );

  // unlock audio after first interaction
  useEffect(() => {
    const unlock = () => {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        new AC().resume().catch(() => undefined);
      } catch { /* ignore */ }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    const onTest = () => fire({ key: `test-${Date.now()}`, kind: "test", id: "test", title: "Alarm test — this is how reminders arrive", time: `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`, date: todayStr() });
    window.addEventListener("aether:test-alarm", onTest);
    return () => window.removeEventListener("aether:test-alarm", onTest);
  }, [fire]);

  // the scheduler
  useEffect(() => {
    const check = () => {
      const s = stateRef.current;
      const now = new Date();
      const d = todayStr();
      const fired = readFired();
      let dirty = false;
      const consider = (key: string, time: string, remind: number, ring: Ring) => {
        const [h, m] = time.split(":").map(Number);
        const at = parseYmd(d).getTime() + (h * 60 + m - remind) * 60000;
        const diff = now.getTime() - at;
        if (diff >= 0 && diff < 15 * 60000 && !fired[key]) {
          fired[key] = Date.now();
          dirty = true;
          fire(ring);
        }
      };
      s.tasks.forEach((t) => {
        if (t.alarm && t.time && taskOccursOn(t, d) && !taskDoneOn(t, d))
          consider(`t:${t.id}:${d}:${t.time}:${t.remind}`, t.time, t.remind, { key: `t:${t.id}:${d}`, kind: "task", id: t.id, title: t.title, time: t.time, date: d });
      });
      s.habits.forEach((h) => {
        if (h.alarm && h.time && habitDueOn(h, d) && !habitDoneOn(s, h, d))
          consider(`h:${h.id}:${d}:${h.time}`, h.time, 0, { key: `h:${h.id}:${d}`, kind: "habit", id: h.id, title: h.kind === "quit" ? `Stay strong: ${h.name}` : h.name, time: h.time, date: d });
      });
      const t = Date.now();
      snoozes.current = snoozes.current.filter((sn) => {
        if (sn.at <= t) {
          fire({ ...sn.ring, key: `${sn.ring.key}:s${t}` });
          return false;
        }
        return true;
      });
      if (dirty) {
        const cutoff = Date.now() - 3 * 86400000;
        Object.keys(fired).forEach((k) => fired[k] < cutoff && delete fired[k]);
        try { localStorage.setItem(FIRED, JSON.stringify(fired)); } catch { /* ignore */ }
      }
    };
    check();
    const id = setInterval(check, 10000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", check);
    };
  }, [fire, today]);

  // repeat the chime while a ring is open
  useEffect(() => {
    if (!rings.length || !state.prefs.sound) return;
    const id = setInterval(() => playChime(), 6000);
    return () => clearInterval(id);
  }, [rings.length, state.prefs.sound]);

  const close = (key: string) => setRings((r) => r.filter((x) => x.key !== key));
  if (!rings.length) return null;
  const r = rings[0];
  return (
    <div className="fixed inset-0 z-[70] grid place-items-center bg-black/75 px-6 backdrop-blur-sm anim-fade">
      <div className="w-full max-w-sm rounded-[2rem] border border-line bg-surface p-6 text-center">
        <div className="anim-ring mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-accent/15 text-accent">
          <Icon name="bell" size={28} />
        </div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-mute">{r.kind === "habit" ? "Habit" : r.kind === "test" ? "Test" : "Reminder"}{r.time ? ` · ${fmtTime(r.time, state.prefs.clock24)}` : ""}</p>
        <h3 className="mt-2 font-serif text-2xl leading-snug">{r.title}</h3>
        {rings.length > 1 && <p className="mt-1 text-xs text-mute">+{rings.length - 1} more</p>}
        <div className="mt-6 grid gap-2">
          {r.kind !== "test" && (
            <Btn onClick={() => { r.kind === "task" ? toggleTask(r.id, r.date) : toggleHabit(r.id, r.date); close(r.key); }}>
              <Icon name="check" size={18} /> Done
            </Btn>
          )}
          {r.kind !== "test" && (
            <Btn variant="soft" onClick={() => { snoozes.current.push({ ring: r, at: Date.now() + 10 * 60000 }); close(r.key); }}>
              Snooze 10 min
            </Btn>
          )}
          <Btn variant="ghost" onClick={() => close(r.key)}>Dismiss</Btn>
        </div>
      </div>
    </div>
  );
}
