"use client";

import { useState } from "react";
import { addDays, DOW_NAMES, fmtDateLong, MONTHS, monthMatrix, parseYmd, relativeDay, startOfWeek } from "@/lib/date";
import { agendaFor, habitBestStreak, habitDoneOn, habitDueOn, habitStreak, overdueTasks } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { AgendaList } from "../Agenda";
import { useUi } from "../ui-context";
import { Btn, Card, Empty, Icon, IconBtn, Segmented, Title, cx } from "../ui";

export default function Plan() {
  const ui = useUi();
  return (
    <div className="anim-rise space-y-4">
      <div className="flex items-end justify-between px-1 pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-mute">Calendar · alarms · habits</p>
          <h1 className="mt-1 font-serif text-3xl">Plan</h1>
        </div>
      </div>
      <Segmented value={ui.planSub} onChange={(v) => ui.goto("plan", v)} options={[{ value: "agenda", label: "Agenda" }, { value: "habits", label: "Habits" }]} />
      {ui.planSub === "agenda" ? <Agenda /> : <Habits />}
    </div>
  );
}

function Agenda() {
  const { state, today } = useStore();
  const ui = useUi();
  const [sel, setSel] = useState(today);
  const [cursor, setCursor] = useState(() => {
    const d = parseYmd(today);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const ws = state.prefs.weekStart;
  const cells = monthMatrix(cursor.y, cursor.m, ws);
  const head = Array.from({ length: 7 }, (_, i) => DOW_NAMES[(i + ws) % 7].slice(0, 1));
  const items = agendaFor(state, sel);
  const overdue = overdueTasks(state, today);

  const move = (delta: number) => {
    const d = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <>
      <Card className="!p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <IconBtn icon="chevL" label="Previous month" onClick={() => move(-1)} />
          <button onClick={() => { setSel(today); setCursor({ y: parseYmd(today).getFullYear(), m: parseYmd(today).getMonth() }); }} className="font-serif text-lg">
            {MONTHS[cursor.m]} <span className="text-mute">{cursor.y}</span>
          </button>
          <IconBtn icon="chevR" label="Next month" onClick={() => move(1)} />
        </div>
        <div className="grid grid-cols-7 text-center text-[11px] text-mute">
          {head.map((h, i) => <span key={i} className="py-1">{h}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((d) => {
            const inMonth = parseYmd(d).getMonth() === cursor.m;
            const ag = agendaFor(state, d);
            const hasTask = ag.some((a) => a.kind === "task");
            const hasHabit = ag.some((a) => a.kind === "habit");
            const hasTrain = ag.some((a) => a.kind === "workout" || a.kind === "run");
            const hasAlarm = ag.some((a) => a.alarm && !a.done);
            const isSel = d === sel;
            return (
              <button key={d} onClick={() => setSel(d)} className={cx("relative mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-2xl text-sm transition", !inMonth && "opacity-30", isSel ? "bg-accent text-bg" : d === today ? "border border-accent/60" : "")}>
                <span className={cx(isSel && "font-semibold")}>{parseYmd(d).getDate()}</span>
                <span className="mt-0.5 flex h-1.5 gap-[3px]">
                  {hasTask && <i className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? "var(--bg)" : "var(--color-task)" }} />}
                  {hasHabit && <i className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? "var(--bg)" : "var(--color-habit)" }} />}
                  {hasTrain && <i className="h-1.5 w-1.5 rounded-full" style={{ background: isSel ? "var(--bg)" : "var(--color-gym)" }} />}
                </span>
                {hasAlarm && !isSel && <Icon name="bell" size={8} className="absolute right-1 top-1 text-accent" />}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex justify-center gap-4 text-[10px] text-mute">
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-task" />tasks</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-habit" />habits</span>
          <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-gym" />training</span>
          <span className="flex items-center gap-1"><Icon name="bell" size={9} className="text-accent" />alarm</span>
        </div>
      </Card>

      {overdue.length > 0 && sel === today && (
        <div className="rounded-2xl border border-gym/30 bg-gym/10 p-3">
          <p className="mb-2 px-1 text-xs uppercase tracking-wider text-gym">Overdue</p>
          <ul className="space-y-1">
            {overdue.slice(0, 5).map((t) => (
              <li key={t.id} className="flex items-center gap-2 rounded-xl bg-bg/40 px-3 py-2 text-sm">
                <button className="flex-1 truncate text-left" onClick={() => ui.openCapture({ taskId: t.id })}>{t.title} <span className="text-xs text-mute">· {relativeDay(t.date)}</span></button>
                <button className="text-xs text-accent" onClick={() => ui.openCapture({ taskId: t.id })}>Reschedule</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Title right={<Btn small onClick={() => ui.openCapture({ mode: "task", date: sel })}><Icon name="plus" size={15} /> Add</Btn>}>
        {relativeDay(sel)}
        {sel !== today && relativeDay(sel) !== fmtDateLong(sel) && <span className="ml-2 text-sm text-mute">{fmtDateLong(sel)}</span>}
      </Title>
      {items.length ? <AgendaList items={items} date={sel} /> : <Empty icon="calendar" title="Nothing scheduled" hint="Tasks, alarms, habits and workouts all land here." />}
    </>
  );
}

function Habits() {
  const { state, today, toggleHabit } = useStore();
  const ui = useUi();
  const week = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(today, state.prefs.weekStart), i));
  const build = state.habits.filter((h) => h.kind === "build");
  const quit = state.habits.filter((h) => h.kind === "quit");

  const group = (title: string, list: typeof build, color: string, quitMode: boolean) =>
    list.length > 0 && (
      <>
        <Title>{title}</Title>
        <div className="space-y-3">
          {list.map((h) => {
            const streak = habitStreak(state, h, today);
            const best = habitBestStreak(state, h, today);
            const dueToday = habitDueOn(h, today);
            return (
              <Card key={h.id}>
                <div className="flex items-start justify-between gap-3">
                  <button className="min-w-0 text-left" onClick={() => ui.openHabit(h.id)}>
                    <p className="truncate text-[15px]"><span className="mr-2 text-lg">{h.emoji}</span>{h.name}</p>
                    <p className="mt-1 text-xs text-mute">
                      {h.days.length === 7 ? "Every day" : h.days.map((d) => DOW_NAMES[d]).join(" · ")}
                      {h.time ? ` · ${h.time}` : ""}{h.alarm ? " 🔔" : ""}
                    </p>
                  </button>
                  <div className="text-right">
                    <p className="flex items-center justify-end gap-1 font-serif text-2xl" style={{ color }}><Icon name="flame" size={16} />{streak}</p>
                    <p className="text-[10px] uppercase tracking-wider text-mute">{quitMode ? "days clean" : "streak"} · best {best}</p>
                  </div>
                </div>
                <div className="mt-3 flex justify-between">
                  {week.map((d) => {
                    const due = habitDueOn(h, d);
                    const done = habitDoneOn(state, h, d);
                    const future = d > today;
                    return (
                      <button key={d} disabled={!due || future} onClick={() => toggleHabit(h.id, d)} aria-label={`${d} ${done ? "done" : "not done"}`} className="flex flex-col items-center gap-1">
                        <span className="text-[10px] text-mute">{DOW_NAMES[parseYmd(d).getDay()].slice(0, 1)}</span>
                        <span className={cx("grid h-9 w-9 place-items-center rounded-full border text-xs transition", d === today && !done && due && "border-2")} style={{ background: done ? color : "transparent", borderColor: due ? color : "var(--line)", opacity: due ? (future ? 0.4 : 1) : 0.35, color: done ? "var(--bg)" : "var(--mute)" }}>
                          {done ? <Icon name="check" size={15} stroke={2.8} /> : parseYmd(d).getDate()}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {dueToday && !habitDoneOn(state, h, today) && (
                  <Btn small variant="soft" className="mt-3 w-full" onClick={() => toggleHabit(h.id, today)}>
                    {quitMode ? "I stayed clean today" : "Mark done today"}
                  </Btn>
                )}
              </Card>
            );
          })}
        </div>
      </>
    );

  return (
    <>
      <Btn className="w-full" onClick={() => ui.openHabit(null)}><Icon name="plus" size={17} /> New habit</Btn>
      {state.habits.length === 0 && <Empty icon="flame" title="No habits yet" hint="Build a good one or quit a bad one — pick the days and it repeats on your calendar." />}
      {group("Building", build, "var(--color-habit)", false)}
      {group("Quitting", quit, "var(--color-gym)", true)}
    </>
  );
}
