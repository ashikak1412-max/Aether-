"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { todayStr } from "@/lib/date";
import { strideM } from "@/lib/selectors";
import { useStore } from "@/lib/store";

/* ---- minimal Web Bluetooth typings ---- */
interface BTChar {
  value?: DataView;
  startNotifications(): Promise<BTChar>;
  addEventListener(t: string, cb: (e: Event) => void): void;
}
interface BTDevice {
  name?: string;
  gatt?: { connect(): Promise<{ getPrimaryService(s: string): Promise<{ getCharacteristic(c: string): Promise<BTChar> }> }>; disconnect(): void };
  addEventListener(t: string, cb: () => void): void;
}
type BT = { requestDevice(o: unknown): Promise<BTDevice> };
const bluetooth = () => (typeof navigator === "undefined" ? undefined : (navigator as unknown as { bluetooth?: BT }).bluetooth);

export type RunStatus = "idle" | "running" | "paused";
export interface RunLive {
  status: RunStatus;
  elapsed: number;
  distanceM: number;
  points: [number, number][];
  speed: number; // m/s smoothed
  accuracy: number | null;
  error: string;
}

interface Sensors {
  hr: { bpm: number | null; connected: boolean; device: string; supported: boolean; error: string; connect: () => Promise<void>; disconnect: () => void };
  setAutoSteps: (on: boolean) => Promise<string | null>;
  run: RunLive & { start: () => void; pause: () => void; resume: () => void; finish: (save: boolean) => void; supported: boolean };
}

const Ctx = createContext<Sensors | null>(null);
export const useSensors = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("SensorsProvider missing");
  return c;
};

function haversine(a: [number, number], b: [number, number]) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function downsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max) return arr;
  const step = arr.length / max;
  const out: T[] = [];
  for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
  out.push(arr[arr.length - 1]);
  return out;
}

export function SensorsProvider({ children }: { children: ReactNode }) {
  const store = useStore();
  const { addHr, addSteps, addRun, setPrefs } = store;
  const stateRef = useRef(store.state);
  stateRef.current = store.state;

  /* ---------- heart rate (BLE) ---------- */
  const [bpm, setBpm] = useState<number | null>(null);
  const [connected, setConnected] = useState(false);
  const [device, setDevice] = useState("");
  const [hrError, setHrError] = useState("");
  const devRef = useRef<BTDevice | null>(null);
  const lastStored = useRef(0);
  const runHr = useRef<[number, number][]>([]);
  const lastRunHr = useRef(0);
  const runStart = useRef(0);
  const runStatusRef = useRef<RunStatus>("idle");
  const pausedAcc = useRef(0);
  const pausedAt = useRef(0);

  const onBpm = useCallback(
    (v: number) => {
      setBpm(v);
      const now = Date.now();
      if (now - lastStored.current > 60000) {
        lastStored.current = now;
        addHr(v, now);
      }
      if (runStatusRef.current === "running" && now - lastRunHr.current > 5000) {
        lastRunHr.current = now;
        runHr.current.push([Math.round((now - runStart.current - pausedAcc.current) / 1000), v]);
      }
    },
    [addHr]
  );

  const connectHr = useCallback(async () => {
    setHrError("");
    const bt = bluetooth();
    if (!bt) {
      setHrError("Bluetooth heart-rate pairing needs Chrome on Android/desktop. You can still log readings by hand.");
      return;
    }
    try {
      const dev = await bt.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      const server = await dev.gatt!.connect();
      const svc = await server.getPrimaryService("heart_rate");
      const ch = await svc.getCharacteristic("heart_rate_measurement");
      await ch.startNotifications();
      ch.addEventListener("characteristicvaluechanged", (e) => {
        const v = (e.target as unknown as BTChar).value;
        if (!v) return;
        const flags = v.getUint8(0);
        const val = flags & 1 ? v.getUint16(1, true) : v.getUint8(1);
        if (val > 20 && val < 240) onBpm(val);
      });
      dev.addEventListener("gattserverdisconnected", () => {
        setConnected(false);
        setBpm(null);
      });
      devRef.current = dev;
      setDevice(dev.name ?? "Heart-rate strap");
      setConnected(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (!/cancel|chosen/i.test(msg)) setHrError("Couldn't connect. Make sure the strap/watch is broadcasting heart rate.");
    }
  }, [onBpm]);

  const disconnectHr = useCallback(() => {
    devRef.current?.gatt?.disconnect();
    setConnected(false);
    setBpm(null);
  }, []);

  /* ---------- auto step counting (accelerometer) ---------- */
  const autoSteps = store.state.prefs.autoSteps;
  useEffect(() => {
    if (!autoSteps) return;
    let gravity = 9.8;
    let smooth = 0;
    let prev = 0;
    let lastStep = 0;
    let pending = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      const m = Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
      gravity = gravity * 0.92 + m * 0.08;
      smooth = smooth * 0.55 + (m - gravity) * 0.45;
      const now = performance.now();
      if (prev <= 1.3 && smooth > 1.3 && now - lastStep > 320 && now - lastStep < 5000 * 10) {
        lastStep = now;
        pending++;
      } else if (prev <= 1.3 && smooth > 1.3) lastStep = now;
      prev = smooth;
    };
    window.addEventListener("devicemotion", onMotion);
    const flush = setInterval(() => {
      if (pending > 0) {
        addSteps(pending, todayStr());
        pending = 0;
      }
    }, 5000);
    return () => {
      window.removeEventListener("devicemotion", onMotion);
      clearInterval(flush);
      if (pending > 0) addSteps(pending, todayStr());
    };
  }, [autoSteps, addSteps]);

  const setAutoSteps = useCallback(
    async (on: boolean) => {
      if (on) {
        const DME = (window as unknown as { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
        if (typeof window === "undefined" || !("DeviceMotionEvent" in window)) return "This device has no motion sensor.";
        if (DME?.requestPermission) {
          try {
            const r = await DME.requestPermission();
            if (r !== "granted") return "Motion permission was denied.";
          } catch {
            return "Couldn't get motion permission.";
          }
        }
      }
      setPrefs({ autoSteps: on });
      return null;
    },
    [setPrefs]
  );

  /* ---------- run tracking (GPS) ---------- */
  const [live, setLive] = useState<RunLive>({ status: "idle", elapsed: 0, distanceM: 0, points: [], speed: 0, accuracy: null, error: "" });
  const pts = useRef<[number, number][]>([]);
  const dist = useRef(0);
  const watch = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastT = useRef(0);
  const speedRef = useRef(0);
  const wake = useRef<{ release(): Promise<void> } | null>(null);
  const supported = typeof navigator !== "undefined" && "geolocation" in navigator;

  const elapsedNow = () => {
    const end = runStatusRef.current === "paused" ? pausedAt.current : Date.now();
    return Math.max(0, (end - runStart.current - pausedAcc.current) / 1000);
  };

  const stopWatchers = useCallback(() => {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    wake.current?.release().catch(() => undefined);
    wake.current = null;
  }, []);

  const startWatch = useCallback(() => {
    watch.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (runStatusRef.current !== "running") return;
        const acc = pos.coords.accuracy;
        setLive((l) => ({ ...l, accuracy: acc, error: "" }));
        if (acc > 40) return;
        const p: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        const last = pts.current[pts.current.length - 1];
        const t = pos.timestamp;
        if (last && lastT.current) {
          const d = haversine(last, p);
          const dt = (t - lastT.current) / 1000;
          if (d < 3 || dt <= 0 || d / dt > 12) return;
          dist.current += d;
          speedRef.current = speedRef.current * 0.6 + (d / dt) * 0.4;
        }
        lastT.current = t;
        pts.current.push(p);
        setLive((l) => ({ ...l, distanceM: dist.current, points: [...pts.current], speed: speedRef.current }));
      },
      (err) => setLive((l) => ({ ...l, error: err.code === 1 ? "Location permission denied — enable it to track your run." : "Waiting for GPS signal…" })),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
    timer.current = setInterval(() => setLive((l) => ({ ...l, elapsed: elapsedNow() })), 1000);
  }, []);

  const start = useCallback(() => {
    if (!supported) {
      setLive((l) => ({ ...l, error: "GPS isn't available on this device." }));
      return;
    }
    pts.current = [];
    dist.current = 0;
    speedRef.current = 0;
    runHr.current = [];
    pausedAcc.current = 0;
    runStart.current = Date.now();
    runStatusRef.current = "running";
    setLive({ status: "running", elapsed: 0, distanceM: 0, points: [], speed: 0, accuracy: null, error: "" });
    startWatch();
    const nav = navigator as unknown as { wakeLock?: { request(t: string): Promise<{ release(): Promise<void> }> } };
    nav.wakeLock?.request("screen").then((w) => (wake.current = w)).catch(() => undefined);
  }, [supported, startWatch]);

  const pause = useCallback(() => {
    pausedAt.current = Date.now();
    runStatusRef.current = "paused";
    setLive((l) => ({ ...l, status: "paused", speed: 0 }));
  }, []);
  const resume = useCallback(() => {
    pausedAcc.current += Date.now() - pausedAt.current;
    lastT.current = 0;
    runStatusRef.current = "running";
    setLive((l) => ({ ...l, status: "running" }));
  }, []);

  const finish = useCallback(
    (save: boolean) => {
      const dur = Math.round(elapsedNow());
      const prof = stateRef.current.profile;
      stopWatchers();
      if (save && (dur >= 10 || dist.current > 20)) {
        const hr = downsample(runHr.current, 240);
        const bpms = hr.map((h) => h[1]);
        addRun({
          date: todayStr(),
          startedAt: runStart.current,
          durationSec: dur,
          distanceM: Math.round(dist.current),
          points: downsample(pts.current, 500).map(([a, b]) => [Math.round(a * 1e6) / 1e6, Math.round(b * 1e6) / 1e6] as [number, number]),
          hr,
          avgHr: bpms.length ? Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length) : undefined,
          maxHr: bpms.length ? Math.max(...bpms) : undefined,
        });
        addSteps(Math.round(dist.current / strideM(prof)), todayStr());
      }
      runStatusRef.current = "idle";
      pts.current = [];
      dist.current = 0;
      setLive({ status: "idle", elapsed: 0, distanceM: 0, points: [], speed: 0, accuracy: null, error: "" });
    },
    [addRun, addSteps, stopWatchers]
  );

  useEffect(() => () => stopWatchers(), [stopWatchers]);

  const value = useMemo<Sensors>(
    () => ({
      hr: { bpm, connected, device, supported: !!bluetooth(), error: hrError, connect: connectHr, disconnect: disconnectHr },
      setAutoSteps,
      run: { ...live, start, pause, resume, finish, supported },
    }),
    [bpm, connected, device, hrError, connectHr, disconnectHr, setAutoSteps, live, start, pause, resume, finish, supported]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
