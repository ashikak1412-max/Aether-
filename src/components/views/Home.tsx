"use client";

import { fmtDateLong } from "@/lib/date";
import {
  agendaFor,
  computeTargets,
  habitStreak,
  hrOn,
  mealsOn,
  overdueTasks,
  stepsOn,
  stepsToM,
  sumMacros,
} from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { fmtDist, nf } from "@/lib/units";
import { AgendaList } from "../Agenda";
import { useSensors } from "../sensors";
import { useUi } from "../ui-context";
import { Btn, Card, Concentric, Empty, Icon, Label, Title } from "../ui";

export default function Home() {
  const store = useStore();
  const ui = useUi();
  const sens = useSensors();
  const { state, today } = store;
  const { profile, prefs } = state;
  const tg = computeTargets(profile);
  const items = agendaFor(state, today);
  const checklist = items.filter((i) => i.kind === "task" || i.kind === "habit");
  const done = checklist.filter((i) => i.done).length;
  const eaten = sumMacros(mealsOn(state, today));
  const steps = stepsOn(state, today);
  const water = state.water[today] ?? 0;
  const overdue = overdueTasks(state, today);
  const hrToday = hrOn(state, today);
  const hrNow = sens.hr.bpm ?? hrToday[hrToday.length - 1]?.bpm;
  const hour = new Date().getHours();
  const greet = hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const planFrac = checklist.length ? done / checklist.length : 0;
  const streaks = state.habits
    .map((h) => ({ h, s: habitStreak(state, h, today) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, 6);

  return (
    <div className="anim-rise space-y-4">
      <div className="px-1 pt-1">
        <p className="text-[11px] uppercase tracking-[0.2em] text-mute">{fmtDateLong(today)}</p>
        <h1 className="mt-1 font-serif text-3xl leading-tight">
          {greet}{profile.name ? `, ${profile.name.split(" ")[0]}` : ""}.
        </h1>
        <p className="mt-1 text-sm text-mute">You don&apos;t wake up to be average.</p>
      </div>

      <Card className="flex items-center gap-4">
        <Concentric
          size={150}
          rings={[
            { frac: planFrac, color: "var(--color-task)" },
            { frac: tg.kcal ? eaten.kcal / tg.kcal : 0, color: "var(--color-food)" },
            { frac: steps / profile.stepGoal, color: "var(--color-move)" },
            { frac: water / profile.waterGoalMl, color: "#6fa3a3" },
          ]}
        >
          <div>
            <p className="font-serif text-2xl leading-none">{checklist.length ? `${done}/${checklist.length}` : "—"}</p>
            <p className="mt-1 text-[10px] uppercase tracking-wider text-mute">done</p>
          </div>
        </Concentric>
        <ul className="flex-1 space-y-2.5 text-sm">
          <Legend color="var(--color-task)" label="Plan" value={checklist.length ? `${done} of ${checklist.length}` : "nothing due"} />
          <Legend color="var(--color-food)" label="Fuel" value={`${nf(eaten.kcal)} / ${nf(tg.kcal)} kcal`} />
          <Legend color="var(--color-move)" label="Move" value={`${nf(steps)} / ${nf(profile.stepGoal)}`} />
          <Legend color="#6fa3a3" label="Water" value={`${(water / 1000).toFixed(2)} / ${(profile.waterGoalMl / 1000).toFixed(1)} L`} />
        </ul>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        <Tile icon="route" color="var(--color-move)" label="Distance" value={fmtDist(stepsToM(steps, profile), prefs.units)} onClick={() => ui.goto("body", "move")} />
        <Tile icon="heart" color="var(--color-heart)" label="Heart" value={hrNow ? `${hrNow} bpm` : "–"} onClick={() => ui.goto("body", "move")} />
        <Tile icon="bolt" color="var(--color-gym)" label="Protein" value={`${Math.round(eaten.p)}/${tg.protein} g`} onClick={() => ui.goto("body", "fuel")} />
      </div>

      {overdue.length > 0 && (
        <button onClick={() => ui.goto("plan")} className="flex w-full items-center gap-3 rounded-2xl border border-gym/30 bg-gym/10 px-4 py-3 text-left text-sm text-gym">
          <Icon name="clock" size={18} />
          {overdue.length} overdue task{overdue.length > 1 ? "s" : ""} — tap to review
        </button>
      )}

      <Title right={<button className="text-sm text-accent" onClick={() => ui.goto("plan")}>Calendar</button>}>Today</Title>
      {items.length ? (
        <AgendaList items={items} date={today} />
      ) : (
        <Empty icon="calendar" title="A clean slate" hint="Tap + to add a task, set an alarm, or log something by voice." />
      )}

      {streaks.length > 0 && (
        <>
          <Title>Streaks</Title>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {streaks.map(({ h, s }) => (
              <div key={h.id} className="min-w-[110px] rounded-3xl border border-line bg-surface p-3">
                <p className="text-xl">{h.emoji}</p>
                <p className="mt-1 truncate text-sm">{h.name}</p>
                <p className="mt-1 flex items-center gap-1 text-xs" style={{ color: h.kind === "quit" ? "var(--color-gym)" : "var(--color-habit)" }}>
                  <Icon name="flame" size={13} /> {s} {h.kind === "quit" ? "days clean" : s === 1 ? "day" : "days"}
                </p>
              </div>
            ))}
          </div>
        </>
      )}

      <Title>Quick log</Title>
      <div className="grid grid-cols-2 gap-3">
        <Btn variant="soft" onClick={() => store.addWater(250)}><Icon name="drop" size={17} /> +250 ml water</Btn>
        <Btn variant="soft" onClick={() => ui.openCapture({ mode: "meal" })}><Icon name="utensils" size={17} /> Log a meal</Btn>
        <Btn variant="soft" onClick={() => ui.openWorkout(null)}><Icon name="dumbbell" size={17} /> Log workout</Btn>
        <Btn variant="soft" onClick={() => { ui.goto("body", "move"); }}><Icon name="route" size={17} /> Start a run</Btn>
      </div>
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />
      <div className="min-w-0">
        <Label className="!text-[10px] leading-none">{label}</Label>
        <p className="mt-0.5 truncate text-[13px]">{value}</p>
      </div>
    </li>
  );
}

function Tile({ icon, color, label, value, onClick }: { icon: string; color: string; label: string; value: string; onClick: () => void }) {
  return (
    <Card onClick={onClick} className="!p-3">
      <span style={{ color }}><Icon name={icon} size={18} /></span>
      <p className="mt-2 truncate font-serif text-lg leading-tight">{value}</p>
      <Label className="mt-0.5 !text-[10px]">{label}</Label>
    </Card>
  );
}
