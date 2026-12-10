"use client";

import { useMemo, useState } from "react";
import { addDays, fmtDateShort, fmtDuration, rangeDays, DOW_NAMES, parseYmd } from "@/lib/date";
import { hrOn, stepsOn, stepsToM } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import type { Run } from "@/lib/types";
import { dUnit, fmtDist, fmtPace, kmToDisp, nf } from "@/lib/units";
import { useSensors } from "../sensors";
import { useUi } from "../ui-context";
import { BarChart, Btn, Card, Empty, Icon, Label, LineChart, NumInput, Ring, Title, Toggle, cx } from "../ui";

/* ---------- route drawing (works fully offline: no map tiles) ---------- */
export function TrackMap({ points, height = 200, live }: { points: [number, number][]; height?: number; live?: boolean }) {
  const W = 320;
  if (points.length < 2)
    return (
      <div className="grid place-items-center rounded-2xl bg-bg/60 text-xs text-mute" style={{ height }}>
        {live ? "Move to start drawing your track…" : "No GPS track"}
      </div>
    );
  const lat0 = points.reduce((a, p) => a + p[0], 0) / points.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = points.map((p) => p[1] * kx);
  const ys = points.map((p) => -p[0]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const pad = 22;
  const scale = Math.min((W - 2 * pad) / Math.max(1e-9, maxX - minX), (height - 2 * pad) / Math.max(1e-9, maxY - minY));
  const ox = (W - (maxX - minX) * scale) / 2;
  const oy = (height - (maxY - minY) * scale) / 2;
  const pts = points.map((_, i) => [ox + (xs[i] - minX) * scale, oy + (ys[i] - minY) * scale] as const);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="w-full rounded-2xl bg-bg/60">
      {[1, 2, 3].map((i) => <line key={`h${i}`} x1="0" x2={W} y1={(height / 4) * i} y2={(height / 4) * i} stroke="var(--line)" strokeWidth=".6" />)}
      {[1, 2, 3, 4, 5, 6, 7].map((i) => <line key={`v${i}`} y1="0" y2={height} x1={(W / 8) * i} x2={(W / 8) * i} stroke="var(--line)" strokeWidth=".6" />)}
      <path d={d} fill="none" stroke="var(--color-move)" strokeOpacity=".25" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="var(--color-move)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={pts[0][0]} cy={pts[0][1]} r="5" fill="var(--color-habit)" stroke="var(--bg)" strokeWidth="2" />
      <circle cx={last[0]} cy={last[1]} r="6" fill={live ? "var(--color-heart)" : "var(--accent)"} stroke="var(--bg)" strokeWidth="2" />
    </svg>
  );
}

export default function Move() {
  const store = useStore();
  const ui = useUi();
  const sens = useSensors();
  const { state, today } = store;
  const { profile, prefs } = state;
  const u = prefs.units;
  const steps = stepsOn(state, today);
  const distM = stepsToM(steps, profile);
  const [motionMsg, setMotionMsg] = useState<string | null>(null);
  const [manualHr, setManualHr] = useState(0);

  const week = rangeDays(today, 7).map((d) => ({ label: DOW_NAMES[parseYmd(d).getDay()].slice(0, 1), v: stepsOn(state, d) }));
  const hrDay = hrOn(state, today);
  const hourly = useMemo(() => {
    const buckets: number[][] = Array.from({ length: 24 }, () => []);
    hrDay.forEach((h) => buckets[new Date(h.t).getHours()].push(h.bpm));
    return buckets.map((b, i) => ({ label: `${i}h`, v: b.length ? Math.round(b.reduce((a, c) => a + c, 0) / b.length) : null }));
  }, [hrDay]);
  const bpms = hrDay.map((h) => h.bpm);
  const avg = bpms.length ? Math.round(bpms.reduce((a, b) => a + b, 0) / bpms.length) : 0;
  const sorted = [...bpms].sort((a, b) => a - b);
  const resting = sorted.length ? sorted[Math.floor(sorted.length * 0.1)] : 0;
  const runs = [...state.runs].sort((a, b) => b.startedAt - a.startedAt).slice(0, 15);
  const r = sens.run;
  const pace = r.speed > 0.3 ? fmtPace(1000, 1000 * r.speed, u).replace(/ \/.*/, "") : "–";
  const livePace = r.distanceM > 30 ? fmtPace(r.elapsed, r.distanceM, u) : "–";
  void pace;

  return (
    <div className="space-y-4">
      {/* RUN */}
      <Card className={cx(r.status !== "idle" && "!border-move/50")}>
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="text-move"><Icon name="route" /></span><h3 className="font-serif text-lg">Run tracker</h3></div>
          {r.status !== "idle" && <span className="flex items-center gap-1.5 text-xs text-heart"><i className="anim-pulse h-2 w-2 rounded-full bg-heart" />{r.status === "paused" ? "Paused" : "Recording"}</span>}
        </div>
        {r.status === "idle" ? (
          <>
            <p className="mb-3 text-sm text-mute">GPS path, distance, pace and heart rate — drawn on-device, no signal needed for the track.</p>
            <Btn className="w-full" onClick={r.start}><Icon name="play" size={16} /> Start run</Btn>
            {r.error && <p className="mt-2 text-xs text-heart">{r.error}</p>}
          </>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2 text-center">
              <Big label="Time" value={fmtDuration(r.elapsed)} />
              <Big label={dUnit(u)} value={kmToDisp(r.distanceM / 1000, u).toFixed(2)} />
              <Big label={`pace /${dUnit(u)}`} value={livePace.replace(/ \/.*/, "")} />
            </div>
            <div className="mt-3"><TrackMap points={r.points} live /></div>
            <div className="mt-2 flex items-center justify-between text-xs text-mute">
              <span>GPS {r.accuracy ? `±${Math.round(r.accuracy)} m` : "searching…"}</span>
              <span className="flex items-center gap-1 text-heart"><Icon name="heart" size={13} />{sens.hr.bpm ? `${sens.hr.bpm} bpm` : "no sensor"}</span>
            </div>
            {r.error && <p className="mt-2 text-xs text-heart">{r.error}</p>}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {r.status === "running" ? <Btn variant="soft" onClick={r.pause}><Icon name="pause" size={16} /> Pause</Btn> : <Btn variant="soft" onClick={r.resume}><Icon name="play" size={16} /> Resume</Btn>}
              <Btn onClick={() => { r.finish(true); ui.toast("Run saved"); }}><Icon name="stop" size={16} /> Finish</Btn>
              <Btn variant="danger" onClick={() => r.finish(false)}>Discard</Btn>
            </div>
          </>
        )}
      </Card>

      {/* STEPS */}
      <Card>
        <div className="flex items-center gap-4">
          <Ring value={steps} max={profile.stepGoal} size={118} stroke={11} color="var(--color-move)">
            <div>
              <p className="font-serif text-2xl leading-none">{nf(steps)}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-mute">steps</p>
            </div>
          </Ring>
          <div className="flex-1 space-y-2.5">
            <div><Label>Distance</Label><p className="font-serif text-xl">{fmtDist(distM, u)}</p></div>
            <div><Label>Goal</Label><p className="text-sm">{Math.min(100, Math.round((steps / profile.stepGoal) * 100))}% of {nf(profile.stepGoal)}</p></div>
            <div><Label>Active energy</Label><p className="text-sm">≈ {nf(steps * 0.045)} kcal</p></div>
          </div>
        </div>
        <div className="mt-4 flex gap-2">
          {[500, 1000, 2500].map((n) => <Btn key={n} small variant="soft" className="flex-1" onClick={() => store.addSteps(n)}>+{n.toLocaleString()}</Btn>)}
          <Btn small variant="ghost" onClick={() => ui.openCapture({ mode: "steps" })}>Custom</Btn>
        </div>
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-raised px-4 py-3">
          <div className="pr-3">
            <p className="text-sm">Count steps automatically</p>
            <p className="text-xs text-mute">Uses your phone&apos;s motion sensor while AETHER is open.</p>
          </div>
          <Toggle on={prefs.autoSteps} onChange={async (v) => setMotionMsg(await sens.setAutoSteps(v))} label="Auto steps" />
        </div>
        {motionMsg && <p className="mt-2 text-xs text-heart">{motionMsg}</p>}
        <div className="mt-4"><BarChart color="var(--color-move)" data={week} goal={profile.stepGoal} height={90} labelEvery={1} /></div>
      </Card>

      {/* HEART */}
      <Card>
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2"><span className="text-heart"><Icon name="heart" /></span><h3 className="font-serif text-lg">Heart rate</h3></div>
          <div className="flex items-center gap-2">
            <span className={cx("grid h-9 min-w-[3.5rem] place-items-center rounded-xl bg-raised px-2 font-serif text-lg", sens.hr.connected && "anim-pulse")}>{sens.hr.bpm ?? hrDay[hrDay.length - 1]?.bpm ?? "–"}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <Mini label="Resting" value={resting ? `${resting}` : "–"} />
          <Mini label="Average" value={avg ? `${avg}` : "–"} />
          <Mini label="Peak" value={bpms.length ? `${Math.max(...bpms)}` : "–"} />
        </div>
        <div className="mt-3"><LineChart color="var(--color-heart)" data={hourly} height={110} labelEvery={6} /></div>
        <div className="mt-3 flex flex-wrap gap-2">
          {sens.hr.connected ? <Btn small variant="soft" onClick={sens.hr.disconnect}><Icon name="bluetooth" size={15} /> {sens.hr.device} · disconnect</Btn> : <Btn small variant="soft" onClick={sens.hr.connect}><Icon name="bluetooth" size={15} /> Connect strap / watch</Btn>}
        </div>
        {sens.hr.error && <p className="mt-2 text-xs text-heart">{sens.hr.error}</p>}
        <div className="mt-3 flex gap-2">
          <NumInput value={manualHr} onChange={setManualHr} step="1" placeholder="Log a reading (bpm)" />
          <Btn variant="soft" disabled={manualHr < 30 || manualHr > 230} onClick={() => { store.addHr(manualHr); setManualHr(0); ui.toast("Heart rate logged"); }}>Add</Btn>
        </div>
        <p className="mt-2 text-xs text-mute">Browsers can&apos;t read a phone&apos;s built-in sensor, so connect any Bluetooth heart-rate device (Chrome) or log readings by hand. Throughout the day it samples once a minute while connected.</p>
      </Card>

      <Title>Run history</Title>
      {runs.length === 0 ? <Empty icon="route" title="No runs yet" hint="Your first track will appear here." /> : <div className="space-y-3">{runs.map((run) => <RunCard key={run.id} run={run} />)}</div>}
    </div>
  );
}

function RunCard({ run }: { run: Run }) {
  const { state, deleteRun } = useStore();
  const [open, setOpen] = useState(false);
  const u = state.prefs.units;
  return (
    <Card>
      <button className="w-full text-left" onClick={() => setOpen(!open)}>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-serif text-xl">{fmtDist(run.distanceM, u)}</p>
            <p className="text-xs text-mute">{fmtDateShort(run.date)} · {fmtDuration(run.durationSec)} · {fmtPace(run.durationSec, run.distanceM, u)}</p>
          </div>
          <div className="w-28"><TrackMap points={run.points} height={64} /></div>
        </div>
      </button>
      {open && (
        <div className="mt-3 space-y-3">
          <TrackMap points={run.points} height={220} />
          {run.avgHr && <p className="flex items-center gap-1.5 text-sm text-heart"><Icon name="heart" size={14} /> avg {run.avgHr} · max {run.maxHr} bpm</p>}
          {run.hr.length > 2 && <LineChart color="var(--color-heart)" height={80} data={run.hr.map(([t, b]) => ({ label: `${Math.round(t / 60)}m`, v: b }))} />}
          <Btn small variant="danger" onClick={() => deleteRun(run.id)}>Delete run</Btn>
        </div>
      )}
    </Card>
  );
}

const Big = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-raised py-2.5">
    <p className="font-serif text-2xl leading-none">{value}</p>
    <p className="mt-1 text-[10px] uppercase tracking-wider text-mute">{label}</p>
  </div>
);
const Mini = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-raised py-2">
    <p className="font-serif text-xl leading-none">{value}</p>
    <p className="mt-1 text-[10px] uppercase tracking-wider text-mute">{label}</p>
  </div>
);

export { addDays };
