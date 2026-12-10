"use client";

import { useState } from "react";
import { DOW_NAMES, nowHM, todayStr, uid } from "@/lib/date";
import { exerciseNames } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { dispToKg, kgToDisp, round, wUnit } from "@/lib/units";
import type { Exercise } from "@/lib/types";
import { MicButton, PhotoPicker } from "./inputs";
import { useUi } from "./ui-context";
import { Btn, Chip, cx, Field, Icon, inputCls, NumInput, Sheet, Toggle } from "./ui";

/* ======================= HABIT ======================= */
const EMOJIS = ["💧", "📖", "🧘", "🏃", "🥗", "😴", "✍️", "🚭", "🍷", "📵", "🍬", "☕", "🛏️", "🧠", "🦷", "🌿"];

export function HabitSheet() {
  const ui = useUi();
  return (
    <Sheet open={!!ui.habit} onClose={ui.closeHabit} title={ui.habit?.id ? "Edit habit" : "New habit"}>
      {ui.habit && <HabitForm key={ui.habit.id ?? "new"} id={ui.habit.id} />}
    </Sheet>
  );
}

function HabitForm({ id }: { id: string | null }) {
  const ui = useUi();
  const { state, saveHabit, deleteHabit } = useStore();
  const ex = id ? state.habits.find((h) => h.id === id) : undefined;
  const [name, setName] = useState(ex?.name ?? "");
  const [kind, setKind] = useState<"build" | "quit">(ex?.kind ?? "build");
  const [days, setDays] = useState<number[]>(ex?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [time, setTime] = useState(ex?.time ?? "");
  const [alarm, setAlarm] = useState(ex?.alarm ?? false);
  const [emoji, setEmoji] = useState(ex?.emoji ?? "🌿");
  const order = state.prefs.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-line bg-bg p-1">
        {(["build", "quit"] as const).map((k) => (
          <button key={k} onClick={() => { setKind(k); if (k === "quit" && emoji === "🌿") setEmoji("🚭"); }} className={cx("rounded-xl py-2.5 text-sm transition", kind === k ? (k === "build" ? "bg-habit text-bg font-semibold" : "bg-gym text-bg font-semibold") : "text-mute")}>
            {k === "build" ? "Build a habit" : "Quit a habit"}
          </button>
        ))}
      </div>
      <Field label={kind === "build" ? "What will you do?" : "What are you leaving behind?"}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === "build" ? "Read 20 pages" : "Smoking, sugar, scrolling…"} className={inputCls} />
      </Field>
      <div className="flex flex-wrap gap-2">
        {EMOJIS.map((e) => (
          <button key={e} onClick={() => setEmoji(e)} className={cx("grid h-10 w-10 place-items-center rounded-xl border text-lg", emoji === e ? "border-accent bg-accent/15" : "border-line")}>{e}</button>
        ))}
      </div>
      <div>
        <p className="mb-2 ml-1 text-[11px] font-medium uppercase tracking-[0.14em] text-mute">Repeats on</p>
        <div className="flex justify-between gap-1">
          {order.map((d) => (
            <button key={d} onClick={() => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))} className={cx("h-11 flex-1 rounded-xl border text-xs transition", days.includes(d) ? "border-transparent bg-accent font-semibold text-bg" : "border-line text-mute")}>
              {DOW_NAMES[d].slice(0, 2)}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Chip onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>Every day</Chip>
          <Chip onClick={() => setDays([1, 2, 3, 4, 5])}>Weekdays</Chip>
          <Chip onClick={() => setDays([0, 6])}>Weekend</Chip>
        </div>
      </div>
      <div className="grid grid-cols-2 items-end gap-3">
        <Field label="Time (optional)"><input type="time" value={time} onChange={(e) => { setTime(e.target.value); if (e.target.value) setAlarm(true); }} className={inputCls} /></Field>
        <div className="flex h-[46px] items-center justify-between rounded-2xl bg-raised px-4">
          <span className="text-sm">Alarm</span>
          <Toggle on={alarm && !!time} onChange={(v) => time && setAlarm(v)} label="Alarm" />
        </div>
      </div>
      <div className="flex gap-2">
        {ex && <Btn variant="danger" onClick={() => { deleteHabit(ex.id); ui.closeHabit(); }}>Delete</Btn>}
        <Btn className="flex-1" disabled={!name.trim() || days.length === 0} onClick={() => {
          saveHabit({ id: ex?.id, name: name.trim(), kind, days, time: time || undefined, alarm: alarm && !!time, start: ex?.start ?? todayStr(), emoji });
          ui.toast(ex ? "Habit updated" : "Habit created");
          ui.closeHabit();
        }}>Save habit</Btn>
      </div>
    </div>
  );
}

/* ======================= WORKOUT ======================= */
interface ExForm { id: string; name: string; sets: { w: number; r: number }[] }

export function WorkoutSheet() {
  const ui = useUi();
  return (
    <Sheet open={!!ui.workout} onClose={ui.closeWorkout} title={ui.workout?.id ? "Edit workout" : "Log workout"}>
      {ui.workout && <WorkoutForm key={ui.workout.id ?? "new"} id={ui.workout.id} date={ui.workout.date} />}
    </Sheet>
  );
}

function WorkoutForm({ id, date }: { id: string | null; date?: string }) {
  const ui = useUi();
  const store = useStore();
  const { state } = store;
  const u = state.prefs.units;
  const ex = id ? state.workouts.find((w) => w.id === id) : undefined;
  const names = exerciseNames(state);
  const [title, setTitle] = useState(ex?.title ?? "");
  const [day, setDay] = useState(ex?.date ?? date ?? todayStr());
  const [dur, setDur] = useState(ex?.durationMin ?? 0);
  const [notes, setNotes] = useState(ex?.notes ?? "");
  const [exs, setExs] = useState<ExForm[]>(
    ex ? ex.exercises.map((e) => ({ id: e.id, name: e.name, sets: e.sets.map((s) => ({ w: round(kgToDisp(s.w, u), 1), r: s.r })) })) : [{ id: uid(), name: "", sets: [{ w: 0, r: 8 }] }]
  );

  const lastOf = (name: string) => {
    const w = [...state.workouts].reverse().find((x) => x.exercises.some((e) => e.name.toLowerCase() === name.toLowerCase()));
    const e = w?.exercises.find((e2) => e2.name.toLowerCase() === name.toLowerCase());
    return e?.sets[e.sets.length - 1];
  };
  const setEx = (i: number, fn: (e: ExForm) => ExForm) => setExs((l) => l.map((e, j) => (j === i ? fn(e) : e)));

  const save = () => {
    const exercises: Exercise[] = exs
      .filter((e) => e.name.trim())
      .map((e) => ({ id: e.id, name: e.name.trim(), sets: e.sets.filter((s) => s.r > 0).map((s) => ({ w: dispToKg(s.w, u), r: s.r })) }))
      .filter((e) => e.sets.length);
    if (!exercises.length) return;
    store.saveWorkout({ id: ex?.id, date: day, time: ex?.time ?? nowHM(), title: title.trim() || "Training", exercises, notes: notes.trim() || undefined, durationMin: dur || undefined });
    ui.toast("Workout saved");
    ui.closeWorkout();
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Push day" className={inputCls} /></Field>
        <Field label="Date"><input type="date" value={day} onChange={(e) => setDay(e.target.value)} className={inputCls} /></Field>
      </div>
      <datalist id="ex-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      {exs.map((e, i) => (
        <div key={e.id} className="rounded-3xl border border-line p-3">
          <div className="flex items-center gap-2">
            <input list="ex-names" value={e.name} placeholder="Exercise" onChange={(ev) => setEx(i, (x) => ({ ...x, name: ev.target.value }))} onBlur={() => {
              const l = lastOf(e.name);
              if (l && e.sets.length === 1 && e.sets[0].w === 0) setEx(i, (x) => ({ ...x, sets: [{ w: round(kgToDisp(l.w, u), 1), r: l.r }] }));
            }} className={cx(inputCls, "py-2.5")} />
            <button aria-label="Remove exercise" onClick={() => setExs((l) => l.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-mute"><Icon name="trash" size={16} /></button>
          </div>
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-[1.5rem_1fr_1fr_2rem] gap-2 px-1 text-[10px] uppercase tracking-wider text-mute">
              <span>Set</span><span>{wUnit(u)}</span><span>Reps</span><span />
            </div>
            {e.sets.map((s, j) => (
              <div key={j} className="grid grid-cols-[1.5rem_1fr_1fr_2rem] items-center gap-2">
                <span className="text-center text-sm text-mute">{j + 1}</span>
                <NumInput value={s.w} onChange={(v) => setEx(i, (x) => ({ ...x, sets: x.sets.map((y, k) => (k === j ? { ...y, w: v } : y)) }))} className="py-2.5" />
                <NumInput value={s.r} onChange={(v) => setEx(i, (x) => ({ ...x, sets: x.sets.map((y, k) => (k === j ? { ...y, r: v } : y)) }))} step="1" className="py-2.5" />
                <button aria-label="Remove set" onClick={() => setEx(i, (x) => ({ ...x, sets: x.sets.filter((_, k) => k !== j) }))} className="text-mute"><Icon name="minus" size={16} /></button>
              </div>
            ))}
          </div>
          <button onClick={() => setEx(i, (x) => ({ ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] ?? { w: 0, r: 8 }) }] }))} className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-raised py-2 text-sm text-gym">
            <Icon name="plus" size={14} /> Add set
          </button>
        </div>
      ))}
      <Btn variant="ghost" className="w-full" onClick={() => setExs((l) => [...l, { id: uid(), name: "", sets: [{ w: 0, r: 8 }] }])}><Icon name="plus" size={16} /> Add exercise</Btn>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Minutes" className="col-span-1"><NumInput value={dur} onChange={setDur} step="1" /></Field>
        <Field label="Notes" className="col-span-2"><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Felt strong" className={inputCls} /></Field>
      </div>
      <div className="flex gap-2">
        {ex && <Btn variant="danger" onClick={() => { store.deleteWorkout(ex.id); ui.closeWorkout(); }}>Delete</Btn>}
        <Btn className="flex-1" onClick={save}>Save workout</Btn>
      </div>
    </div>
  );
}

/* ======================= NOTE ======================= */
const PROJECT_COLORS = ["#d6b985", "#93ab8e", "#c77b61", "#b992a6", "#7f9fb8", "#a8a08f"];

export function NoteSheet() {
  const ui = useUi();
  return (
    <Sheet open={!!ui.note} onClose={ui.closeNote} title={ui.note?.id ? "Note" : "New note"}>
      {ui.note && <NoteForm key={ui.note.id ?? "new"} id={ui.note.id} projectId={ui.note.projectId} />}
    </Sheet>
  );
}

function NoteForm({ id, projectId: pre }: { id: string | null; projectId?: string | null }) {
  const ui = useUi();
  const store = useStore();
  const ex = id ? store.state.notes.find((n) => n.id === id) : undefined;
  const [title, setTitle] = useState(ex?.title ?? "");
  const [body, setBody] = useState(ex?.body ?? "");
  const [projectId, setProjectId] = useState<string>(ex?.projectId ?? pre ?? "");
  const [pinned, setPinned] = useState(ex?.pinned ?? false);
  const [images, setImages] = useState<string[]>(ex?.imageIds ?? []);
  const [newProject, setNewProject] = useState("");

  return (
    <div className="space-y-4">
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className={cx(inputCls, "font-serif text-lg")} />
      <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} placeholder="Write, dictate or attach a photo…" className={cx(inputCls, "resize-none leading-relaxed")} />
      <div className="flex flex-wrap items-center gap-2">
        <MicButton onText={(t) => setBody((b) => (b ? b + " " : "") + t)} />
        <PhotoPicker ids={images} onChange={setImages} max={6} />
        <button onClick={() => setPinned(!pinned)} className={cx("ml-auto flex items-center gap-1 rounded-2xl px-3 py-2.5 text-sm", pinned ? "bg-accent text-bg" : "bg-raised text-mute")}>
          <Icon name="pin" size={15} /> {pinned ? "Pinned" : "Pin"}
        </button>
      </div>
      <Field label="Project">
        <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
          <option value="">No project</option>
          {store.state.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <div className="flex gap-2">
        <input value={newProject} onChange={(e) => setNewProject(e.target.value)} placeholder="Or start a new project…" className={inputCls} />
        <Btn variant="soft" disabled={!newProject.trim()} onClick={() => {
          const pid = store.addProject(newProject.trim(), PROJECT_COLORS[store.state.projects.length % PROJECT_COLORS.length]);
          setProjectId(pid);
          setNewProject("");
        }}>Add</Btn>
      </div>
      <div className="flex gap-2">
        {ex && <Btn variant="danger" onClick={() => { store.deleteNote(ex.id); ui.closeNote(); }}>Delete</Btn>}
        <Btn className="flex-1" disabled={!title.trim() && !body.trim() && !images.length} onClick={() => {
          store.saveNote({ id: ex?.id, title: title.trim() || body.trim().split("\n")[0].slice(0, 60) || "Untitled", body, projectId: projectId || null, pinned, imageIds: images });
          ui.toast("Note saved");
          ui.closeNote();
        }}>Save note</Btn>
      </div>
    </div>
  );
}
