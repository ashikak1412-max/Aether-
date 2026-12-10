"use client";

import { useMemo, useState } from "react";
import { addDays, DOW_NAMES, fmtDateShort, rangeDays, parseYmd } from "@/lib/date";
import { commentary, pct, periodStats, type Remark } from "@/lib/insights";
import { agendaFor, computeTargets, mealsOn, stepsOn, sumMacros, workoutVolume, dayScore } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { kgToDisp, nf, round, wUnit } from "@/lib/units";
import { BarChart, Card, Concentric, Delta, Donut, Heatmap, Icon, Label, LineChart, Segmented, Title, cx } from "../ui";

const AREA_COLOR: Record<Remark["area"], string> = {
  tasks: "var(--color-task)",
  gym: "var(--color-gym)",
  food: "var(--color-food)",
  move: "var(--color-move)",
  body: "var(--color-habit)",
  heart: "var(--color-heart)",
  overall: "var(--accent)",
};

export default function Insights() {
  const { state, today } = useStore();
  const [range, setRange] = useState<"7" | "14" | "30">("7");
  const n = Number(range);
  const u = state.prefs.units;
  const tg = computeTargets(state.profile);
  const cur = useMemo(() => periodStats(state, today, n, today), [state, today, n]);
  const prev = useMemo(() => periodStats(state, addDays(today, -n), n, today), [state, today, n]);
  const remarks = useMemo(() => commentary(state, today, n), [state, today, n]);
  const days = rangeDays(today, n);
  const lbl = (d: string) => (n <= 7 ? DOW_NAMES[parseYmd(d).getDay()].slice(0, 2) : fmtDateShort(d));

  const todayItems = agendaFor(state, today).filter((i) => i.kind === "task" || i.kind === "habit");
  const eaten = sumMacros(mealsOn(state, today));

  const kcalData = days.map((d) => ({ label: lbl(d), v: sumMacros(mealsOn(state, d)).kcal }));
  const stepData = days.map((d) => ({ label: lbl(d), v: stepsOn(state, d) }));
  const volData = days.map((d) => ({ label: lbl(d), v: Math.round(kgToDisp(state.workouts.filter((w) => w.date === d).reduce((a, w) => a + workoutVolume(w), 0), u)) }));
  const weightData = state.weights.slice(-14).map((w) => ({ label: fmtDateShort(w.date), v: round(kgToDisp(w.kg, u), 1) }));
  const macroTotals = days.reduce((a, d) => {
    const m = sumMacros(mealsOn(state, d));
    return { p: a.p + m.p, c: a.c + m.c, f: a.f + m.f };
  }, { p: 0, c: 0, f: 0 });

  // 12-week consistency heatmap (column = week, row = weekday)
  const heat = useMemo(() => {
    const cells: { v: number; label?: string }[] = [];
    const start = addDays(today, -(12 * 7 - 1));
    const first = parseYmd(start).getDay();
    const offset = (first - state.prefs.weekStart + 7) % 7;
    const from = addDays(start, -offset);
    for (let i = 0; i < 13 * 7; i++) {
      const d = addDays(from, i);
      if (d > today || d < start) { cells.push({ v: -1 }); continue; }
      const s = dayScore(state, d);
      cells.push({ v: s.total ? s.done / s.total : 0, label: `${d}: ${s.done}/${s.total}` });
    }
    return cells;
  }, [state, today]);

  const rows: { label: string; cur: string; prev: string; d: number; invert?: boolean }[] = [
    { label: "Tasks & habits done", cur: `${Math.round(cur.consistency * 100)}%`, prev: `${Math.round(prev.consistency * 100)}%`, d: cur.consistency * 100 - prev.consistency * 100 },
    { label: "Training sessions", cur: `${cur.workouts}`, prev: `${prev.workouts}`, d: pct(cur.workouts, prev.workouts) },
    { label: `Volume (${wUnit(u)})`, cur: nf(kgToDisp(cur.volume, u)), prev: nf(kgToDisp(prev.volume, u)), d: pct(cur.volume, prev.volume) },
    { label: "Avg calories", cur: nf(cur.avgKcal), prev: nf(prev.avgKcal), d: 0 },
    { label: "Avg protein (g)", cur: nf(cur.avgProtein), prev: nf(prev.avgProtein), d: pct(cur.avgProtein, prev.avgProtein) },
    { label: "Avg steps", cur: nf(cur.avgSteps), prev: nf(prev.avgSteps), d: pct(cur.avgSteps, prev.avgSteps) },
    { label: "Run distance (km)", cur: cur.runKm.toFixed(1), prev: prev.runKm.toFixed(1), d: pct(cur.runKm, prev.runKm) },
  ];

  const macroSum = macroTotals.p * 4 + macroTotals.c * 4 + macroTotals.f * 9;

  return (
    <div className="anim-rise space-y-4">
      <div className="px-1 pt-1">
        <p className="text-[11px] uppercase tracking-[0.2em] text-mute">Progress · comparison · coaching</p>
        <h1 className="mt-1 font-serif text-3xl">Insights</h1>
      </div>
      <Segmented value={range} onChange={setRange} options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} />

      <Card className="flex items-center gap-4">
        <Concentric
          size={150}
          rings={[
            { frac: todayItems.length ? todayItems.filter((i) => i.done).length / todayItems.length : 0, color: "var(--color-task)" },
            { frac: tg.kcal ? eaten.kcal / tg.kcal : 0, color: "var(--color-food)" },
            { frac: eaten.p / tg.protein, color: "var(--color-gym)" },
            { frac: stepsOn(state, today) / state.profile.stepGoal, color: "var(--color-move)" },
          ]}
        >
          <div><p className="font-serif text-xl">Today</p></div>
        </Concentric>
        <ul className="flex-1 space-y-2 text-sm">
          {[
            ["var(--color-task)", "Plan", `${todayItems.filter((i) => i.done).length}/${todayItems.length}`],
            ["var(--color-food)", "Calories", `${Math.round((eaten.kcal / tg.kcal) * 100)}%`],
            ["var(--color-gym)", "Protein", `${Math.round((eaten.p / tg.protein) * 100)}%`],
            ["var(--color-move)", "Steps", `${Math.round((stepsOn(state, today) / state.profile.stepGoal) * 100)}%`],
          ].map(([c, l, v]) => (
            <li key={l} className="flex items-center justify-between"><span className="flex items-center gap-2 text-mute"><i className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l}</span><span>{v}</span></li>
          ))}
        </ul>
      </Card>

      <Title>Coach notes</Title>
      <div className="space-y-2">
        {remarks.length === 0 && <p className="px-1 text-sm text-mute">Log a few days and AETHER will comment on your progress.</p>}
        {remarks.map((r, i) => (
          <div key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-3.5">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-raised" style={{ color: AREA_COLOR[r.area] }}>
              <Icon name={r.tone === "good" ? "check" : r.tone === "warn" ? "bolt" : "target"} size={16} />
            </span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.15em]" style={{ color: AREA_COLOR[r.area] }}>{r.area}</p>
              <p className="mt-0.5 text-sm leading-relaxed">{r.text}</p>
            </div>
          </div>
        ))}
      </div>

      <Title>This vs previous {n} days</Title>
      <Card className="!p-0 overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_4.5rem] gap-x-3 border-b border-line px-4 py-2 text-[10px] uppercase tracking-wider text-mute">
          <span />
          <span>Now</span><span>Before</span><span className="text-right">Change</span>
        </div>
        {rows.map((r, i) => (
          <div key={r.label} className={cx("grid grid-cols-[1fr_auto_auto_4.5rem] items-center gap-x-3 px-4 py-3 text-sm", i > 0 && "border-t border-line/60")}>
            <span className="text-mute">{r.label}</span>
            <span className="font-medium">{r.cur}</span>
            <span className="text-mute">{r.prev}</span>
            <span className="text-right">{r.label === "Avg calories" ? <span className="text-xs text-mute">{cur.avgKcal ? `${cur.avgKcal > tg.kcal ? "+" : ""}${Math.round(cur.avgKcal - tg.kcal)} vs goal` : "—"}</span> : <Delta value={r.d} suffix={r.label.startsWith("Tasks") ? " pts" : "%"} />}</span>
          </div>
        ))}
      </Card>

      <Title>Consistency · 12 weeks</Title>
      <Card>
        <Heatmap cells={heat} color="var(--color-habit)" />
        <p className="mt-3 text-xs text-mute">Each square is a day — brighter means more of your tasks and habits were completed.</p>
      </Card>

      <Title>Calories</Title>
      <Card>
        <BarChart data={kcalData} color="var(--color-food)" goal={tg.kcal} />
        <p className="mt-2 text-xs text-mute">Dashed line = your {nf(tg.kcal)} kcal target</p>
      </Card>

      <Title>Macro split</Title>
      <Card className="flex items-center gap-5">
        <Donut size={110} stroke={15} segments={[{ v: macroTotals.p * 4, color: "var(--color-gym)" }, { v: macroTotals.c * 4, color: "var(--color-task)" }, { v: macroTotals.f * 9, color: "var(--color-move)" }]}>
          <span className="text-[10px] uppercase tracking-wider text-mute">{n}d</span>
        </Donut>
        <div className="flex-1 space-y-2 text-sm">
          {[["Protein", macroTotals.p * 4, "var(--color-gym)"], ["Carbs", macroTotals.c * 4, "var(--color-task)"], ["Fat", macroTotals.f * 9, "var(--color-move)"]].map(([l, v, c]) => (
            <div key={l as string} className="flex items-center justify-between"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: c as string }} />{l as string}</span><span className="text-mute">{macroSum ? Math.round(((v as number) / macroSum) * 100) : 0}%</span></div>
          ))}
        </div>
      </Card>

      <Title>Steps</Title>
      <Card><BarChart data={stepData} color="var(--color-move)" goal={state.profile.stepGoal} /></Card>

      <Title>Training volume</Title>
      <Card><BarChart data={volData} color="var(--color-gym)" /></Card>

      <Title>Body weight</Title>
      <Card>
        <LineChart data={weightData} color="var(--color-habit)" goal={round(kgToDisp(state.profile.targetWeightKg, u), 1)} />
        <Label className="mt-2">{weightData.length ? "Dashed line = target" : ""}</Label>
      </Card>
    </div>
  );
}
