"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { compressImage, deleteImage, getImage, putImage } from "@/lib/imgdb";
import { uid } from "@/lib/date";
import { cx, Icon } from "./ui";

/* ---------- voice ---------- */
interface RecEvent {
  resultIndex: number;
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
}
interface Rec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  onresult: ((e: RecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}

export function useSpeech(onFinal: (text: string) => void) {
  const recRef = useRef<Rec | null>(null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const cb = useRef(onFinal);
  useEffect(() => {
    cb.current = onFinal;
  });
  const supported = typeof window !== "undefined" && !!((window as unknown as Record<string, unknown>).SpeechRecognition || (window as unknown as Record<string, unknown>).webkitSpeechRecognition);

  const stop = useCallback(() => recRef.current?.stop(), []);
  const start = useCallback(() => {
    const w = window as unknown as Record<string, new () => Rec>;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setError("Voice input isn't supported in this browser.");
      return;
    }
    setError("");
    const rec = new SR();
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let fin = "";
      let tmp = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) fin += r[0].transcript;
        else tmp += r[0].transcript;
      }
      setInterim(tmp);
      if (fin) cb.current(fin.trim());
    };
    rec.onerror = (e) => {
      setError(e.error === "not-allowed" ? "Microphone permission denied." : e.error === "network" ? "Voice needs a connection on this device — type instead while offline." : "Couldn't hear that. Try again.");
      setListening(false);
    };
    rec.onend = () => {
      setListening(false);
      setInterim("");
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, []);

  useEffect(() => () => recRef.current?.stop(), []);
  return { supported, listening, interim, error, start, stop, toggle: () => (listening ? stop() : start()) };
}

export function MicButton({ onText, className }: { onText: (t: string) => void; className?: string }) {
  const sp = useSpeech(onText);
  return (
    <div className="contents">
      <button
        type="button"
        aria-label={sp.listening ? "Stop listening" : "Dictate"}
        onClick={sp.toggle}
        className={cx("grid h-11 w-11 place-items-center rounded-2xl transition active:scale-95", sp.listening ? "anim-pulse bg-heart text-bg" : "bg-raised text-ink", className)}
      >
        <Icon name="mic" size={19} />
      </button>
      {(sp.listening || sp.error) && (
        <p className={cx("basis-full text-xs", sp.error ? "text-heart" : "text-mute")}>{sp.error || (sp.interim ? `“${sp.interim}”` : "Listening…")}</p>
      )}
    </div>
  );
}

/* ---------- images ---------- */
const cache = new Map<string, string>();

export function Photo({ id, className, onRemove }: { id: string; className?: string; onRemove?: () => void }) {
  const [src, setSrc] = useState<string | null>(cache.get(id) ?? null);
  useEffect(() => {
    if (cache.has(id)) return;
    let live = true;
    getImage(id).then((d) => {
      if (d) cache.set(id, d);
      if (live) setSrc(d);
    });
    return () => {
      live = false;
    };
  }, [id]);
  return (
    <div className={cx("relative overflow-hidden rounded-2xl bg-raised", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full w-full place-items-center text-mute"><Icon name="image" /></div>}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove photo" className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white">
          <Icon name="x" size={12} />
        </button>
      )}
    </div>
  );
}

export function PhotoPicker({ ids, onChange, max = 4 }: { ids: string[]; onChange: (ids: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const next = [...ids];
    for (const f of Array.from(files)) {
      if (next.length >= max) break;
      try {
        const data = await compressImage(f);
        const id = uid();
        await putImage(id, data);
        cache.set(id, data);
        next.push(id);
      } catch {
        /* skip */
      }
    }
    onChange(next);
    setBusy(false);
    if (ref.current) ref.current.value = "";
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
      <button type="button" aria-label="Add photo" disabled={busy || ids.length >= max} onClick={() => ref.current?.click()} className="grid h-11 w-11 place-items-center rounded-2xl bg-raised text-ink transition active:scale-95 disabled:opacity-40">
        <Icon name="camera" size={19} />
      </button>
      {ids.map((id) => (
        <Photo
          key={id}
          id={id}
          className="h-11 w-11"
          onRemove={() => {
            onChange(ids.filter((x) => x !== id));
            void deleteImage(id);
          }}
        />
      ))}
      {busy && <span className="text-xs text-mute">Saving…</span>}
    </div>
  );
}
