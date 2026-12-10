"use client";

import { useMemo, useState } from "react";
import { addDays, fmtDateShort, startOfWeek } from "@/lib/date";
import { est1RM, exerciseNames, workoutVolume } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { fmtW, kgToDisp, nf, round, wUnit } from "@/lib/units";
import { useUi } from "../ui-context";
import { Btn, Card, Chip, Empty, Icon, Label, LineChart, Title } from "../ui";

export default function Train() {
  const { state, today } = useStore();
  const ui = useUi();
  const u = state.prefs.units;
  const names = exerciseNames(state);
  const [pick, setPick] = useState<string>("");
  const exName = pick && names.includes(pick) ? pick : names[0] ?? "";

  const weekStart = startOfWeek(today, state.prefs.weekStart);
  const weekEnd = addDays(weekStart, 6);
  const thisWeek = state.workouts.filter((w) => w.date >= weekStart && w.date <= weekEnd);
  const weekVol = thisWeek.reduce((a, w) => a + workoutVolume(w), 0);

  const progress = useMemo(() => {
    if (!exName) return null;
    const rows = state.workouts
      .filter((w) => w.exercises.some((e) => e.name === exName))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((w) => {
        const sets = w.exercises.filter((e) => e.name === exName).flatMap((e) => e.sets);
        const best = Math.max(...sets.map((s) => est1RM(s.w, s.r)));
        const top = sets.reduce((a, s) => (s.w > a.w || (s.w === a.w && s.r > a.r) ? s : a), sets[0]);
        return { date: w.date, e1rm: best, top };
      })
      .slice(-14);
    return rows;
  }, [state.workouts, exName]);

  const prs = useMemo(() => {
    const map = new Map<string, { w: number; r: number; date: string }>();
    state.workouts.forEach((w) => w.exercises.forEach((e) => e.sets.forEach((s) => {
      const cur = map.get(e.name);
      if (!cur || s.w > cur.w || (s.w === cur.w && s.r > cur.r)) map.set(e.name, { w: s.w, r: s.r, date: w.date });
    })));
    return [...map.entries()].sort((a, b) => b[1].date.localeCompare(a[1].date)).slice(0, 5);
  }, [state.workouts]);

  const history = [...state.workouts].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? "")).slice(0, 20);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="This week" value={`${thisWeek.length}`} unit="sessions" />
        <Stat label="Volume" value={nf(kgToDisp(weekVol, u))} unit={wUnit(u)} />
        <Stat label="All-time" value={`${state.workouts.length}`} unit="workouts" />
      </div>
      <Btn className="w-full" onClick={() => ui.openWorkout(null)}><Icon name="plus" size={17} /> Log workout</Btn>

      <Title>Progression</Title>
      {names.length === 0 ? (
        <Empty icon="dumbbell" title="Your strength story starts here" hint="Log a workout or say “bench press 60 kg 8 reps” with the mic." />
      ) : (
        <Card>
          <div className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1">
            {names.slice(0, 12).map((n) => <Chip key={n} active={n === exName} color="var(--color-gym)" onClick={() => setPick(n)}>{n}</Chip>)}
          </div>
          {progress && progress.length > 0 && (
            <>
              <div className="mb-2 flex items-end justify-between">
                <div>
                  <Label>Estimated 1RM</Label>
                  <p className="font-serif text-3xl">{round(kgToDisp(progress[progress.length - 1].e1rm, u), 1)} <span className="text-base text-mute">{wUnit(u)}</span></p>
                </div>
                {progress.length > 1 && (() => {
                  const d = progress[progress.length - 1].e1rm - progress[0].e1rm;
                  return <p className={d >= 0 ? "text-sm text-habit" : "text-sm text-gym"}>{d >= 0 ? "▲" : "▼"} {round(Math.abs(kgToDisp(d, u)), 1)} {wUnit(u)} since {fmtDateShort(progress[0].date)}</p>;
                })()}
              </div>
              <LineChart color="var(--color-gym)" data={progress.map((p) => ({ label: fmtDateShort(p.date), v: round(kgToDisp(p.e1rm, u), 1) }))} />
              <p className="mt-2 text-xs text-mute">Latest top set: {fmtW(progress[progress.length - 1].top.w, u)} × {progress[progress.length - 1].top.r}</p>
            </>
          )}
        </Card>
      )}

      {prs.length > 0 && (
        <>
          <Title>Personal records</Title>
          <div className="space-y-2">
            {prs.map(([n, p]) => (
              <div key={n} className="flex items-center justify-between rounded-2xl border border-line bg-surface px-4 py-3">
                <div>
                  <p className="text-[15px]">{n}</p>
                  <p className="text-xs text-mute">{fmtDateShort(p.date)}</p>
                </div>
                <p className="font-serif text-lg text-gym">{fmtW(p.w, u)} × {p.r}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {history.length > 0 && (
        <>
          <Title>History</Title>
          <div className="space-y-2">
            {history.map((w) => (
              <Card key={w.id} onClick={() => ui.openWorkout(w.id)} className="!py-3">
                <div className="flex items-center justify-between">
                  <p className="text-[15px]">{w.title}</p>
                  <p className="text-xs text-mute">{fmtDateShort(w.date)}</p>
                </div>
                <p className="mt-1 truncate text-xs text-mute">{w.exercises.map((e) => `${e.name} ${e.sets.length}×`).join(" · ")}</p>
                <p className="mt-1 text-xs text-gym">{nf(kgToDisp(workoutVolume(w), u))} {wUnit(u)} total volume{w.durationMin ? ` · ${w.durationMin} min` : ""}</p>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <Card className="!p-3">
      <Label className="!text-[10px]">{label}</Label>
      <p className="mt-1 font-serif text-2xl leading-none">{value}</p>
      <p className="mt-1 text-[11px] text-mute">{unit}</p>
    </Card>
  );
}
