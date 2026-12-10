"use client";

import { useEffect, useMemo, useState } from "react";
import { todayStr, nowHM, uid, DOW_FULL } from "@/lib/date";
import { detectMode, parseLift, parseMeal, parseSteps, parseTask, type CaptureMode } from "@/lib/parse";
import { useStore } from "@/lib/store";
import { dispToKg, kgToDisp, round, wUnit } from "@/lib/units";
import type { MealType, Repeat } from "@/lib/types";
import { MicButton, PhotoPicker } from "./inputs";
import { useUi } from "./ui-context";
import { Btn, Chip, cx, Field, inputCls, NumInput, Sheet, Toggle } from "./ui";

const MODES: { v: CaptureMode; label: string }[] = [
  { v: "task", label: "Task" },
  { v: "meal", label: "Meal" },
  { v: "lift", label: "Lift" },
  { v: "note", label: "Note" },
  { v: "steps", label: "Steps" },
];

const PLACEHOLDER: Record<CaptureMode, string> = {
  task: "Call the dentist tomorrow at 5pm…",
  meal: "Chicken rice bowl 650 kcal 45g protein 70g carbs 15g fat",
  lift: "Bench press 60 kg 8 reps 3 sets",
  note: "Jot something down, say it, or snap it…",
  steps: "4500 steps",
};

export default function Capture() {
  const ui = useUi();
  const req = ui.capture;
  return (
    <Sheet open={!!req} onClose={ui.closeCapture} title={req?.taskId ? "Edit task" : "Quick capture"}>
      {req && <CaptureBody key={JSON.stringify(req)} />}
    </Sheet>
  );
}

function CaptureBody() {
  const ui = useUi();
  const req = ui.capture!;
  const store = useStore();
  const { state, today } = store;
  const units = state.prefs.units;
  const editing = req.taskId ? state.tasks.find((t) => t.id === req.taskId) : undefined;
  const baseDate = req.date ?? today;

  const [text, setText] = useState(editing?.title ?? req.text ?? "");
  const [manual, setManual] = useState<CaptureMode | null>(editing ? "task" : (req.mode ?? null));
  const mode: CaptureMode = manual ?? detectMode(text);
  const [images, setImages] = useState<string[]>(editing?.imageIds ?? []);

  // task fields
  const [date, setDate] = useState(editing?.date ?? baseDate);
  const [time, setTime] = useState(editing?.time ?? "");
  const [alarm, setAlarm] = useState(editing?.alarm ?? false);
  const [remind, setRemind] = useState(editing?.remind ?? 0);
  const [repeat, setRepeat] = useState<Repeat>(editing?.repeat ?? "none");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  // meal fields
  const [kcal, setKcal] = useState(0);
  const [p, setP] = useState(0);
  const [c, setC] = useState(0);
  const [f, setF] = useState(0);
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [mealName, setMealName] = useState("");
  // lift fields
  const [lName, setLName] = useState("");
  const [lW, setLW] = useState(0);
  const [lReps, setLReps] = useState(8);
  const [lSets, setLSets] = useState(1);
  // steps / note
  const [stepN, setStepN] = useState(0);
  const [projectId, setProjectId] = useState<string>("");

  const parsedTask = useMemo(() => parseTask(text, baseDate), [text, baseDate]);

  // keep editable fields in sync with what was typed / dictated
  useEffect(() => {
    if (editing) return;
    if (mode === "task") {
      const pt = parseTask(text, baseDate);
      setDate(pt.date);
      setTime(pt.time ?? "");
      setAlarm(pt.alarm);
      setRepeat(pt.repeat);
    } else if (mode === "meal") {
      const pm = parseMeal(text);
      setKcal(pm.kcal); setP(pm.p); setC(pm.c); setF(pm.f); setMealType(pm.type); setMealName(pm.name);
    } else if (mode === "lift") {
      const pl = parseLift(text);
      const kg = pl.unit === "lb" ? pl.weight / 2.20462 : pl.unit === "kg" ? pl.weight : dispToKg(pl.weight, units);
      setLName(pl.name); setLW(round(kgToDisp(kg, units), 1)); setLReps(pl.reps); setLSets(pl.sets);
    } else if (mode === "steps") setStepN(parseSteps(text));
  }, [text, mode, editing, baseDate, units]);

  const append = (t: string) => setText((cur) => (cur ? cur + " " : "") + t);

  const canSave = (() => {
    if (mode === "task") return text.trim().length > 0;
    if (mode === "meal") return text.trim().length > 0 || kcal > 0;
    if (mode === "lift") return lName.length > 0 && lReps > 0;
    if (mode === "note") return text.trim().length > 0 || images.length > 0;
    return stepN > 0;
  })();

  const save = () => {
    if (mode === "task") {
      store.saveTask({
        id: editing?.id,
        title: editing ? text.trim() : parsedTask.title,
        notes: notes.trim() || undefined,
        date: date || today,
        time: time || undefined,
        alarm: alarm && !!time,
        remind,
        repeat,
        imageIds: images,
      });
      ui.toast(editing ? "Task updated" : time && alarm ? "Task & alarm set" : "Task added");
    } else if (mode === "meal") {
      store.addMeal({ date: req.date ?? today, time: nowHM(), type: mealType, name: mealName || "Meal", kcal, p, c, f, imageIds: images });
      ui.toast("Meal logged");
    } else if (mode === "lift") {
      const kg = dispToKg(lW, units);
      const sets = Array.from({ length: Math.max(1, lSets) }, () => ({ w: kg, r: lReps }));
      const day = req.date ?? today;
      const ex = [...state.workouts].reverse().find((w) => w.date === day);
      if (ex) {
        const has = ex.exercises.find((e) => e.name.toLowerCase() === lName.toLowerCase());
        store.saveWorkout({
          ...ex,
          exercises: has
            ? ex.exercises.map((e) => (e === has ? { ...e, sets: [...e.sets, ...sets] } : e))
            : [...ex.exercises, { id: uid(), name: lName, sets }],
        });
      } else {
        store.saveWorkout({ date: day, time: nowHM(), title: "Training", exercises: [{ id: uid(), name: lName, sets }] });
      }
      ui.toast(`${lName} logged`);
    } else if (mode === "note") {
      const first = text.trim().split("\n")[0];
      store.saveNote({ title: first.slice(0, 60) || "Photo note", body: text.trim(), projectId: projectId || null, imageIds: images });
      ui.toast("Note saved");
    } else {
      store.addSteps(stepN, req.date ?? today);
      ui.toast(`+${stepN.toLocaleString()} steps`);
    }
    ui.closeCapture();
  };

  return (
    <div className="space-y-4">
      {!editing && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {MODES.map((m) => (
            <Chip key={m.v} active={mode === m.v} onClick={() => setManual(m.v)}>
              {m.label}
            </Chip>
          ))}
        </div>
      )}
      {!editing && !manual && text && <p className="-mt-2 text-xs text-mute">Auto-detected as <span className="text-accent">{mode}</span> — tap a type to change.</p>}

      <div>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={mode === "note" ? 5 : 3}
          autoFocus
          placeholder={PLACEHOLDER[mode]}
          className={cx(inputCls, "resize-none leading-relaxed")}
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <MicButton onText={append} />
          {mode !== "lift" && mode !== "steps" && <PhotoPicker ids={images} onChange={setImages} />}
          <span className="ml-auto text-[11px] text-mute">type · speak · snap</span>
        </div>
      </div>

      {mode === "task" && (
        <div className="space-y-3 rounded-3xl border border-line p-4">
          {text.trim() && !editing && <p className="text-sm text-mute">Title: <span className="text-ink">{parsedTask.title}</span></p>}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Date"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} /></Field>
            <Field label="Time"><input type="time" value={time} onChange={(e) => { setTime(e.target.value); if (e.target.value && !alarm) setAlarm(true); }} className={inputCls} /></Field>
          </div>
          <div className="flex items-center justify-between rounded-2xl bg-raised px-4 py-3">
            <div>
              <p className="text-sm">Alarm</p>
              <p className="text-xs text-mute">{time ? "Rings at the set time" : "Set a time to enable"}</p>
            </div>
            <Toggle on={alarm && !!time} onChange={(v) => time && setAlarm(v)} label="Alarm" />
          </div>
          {alarm && time && (
            <Field label="Remind me">
              <select value={remind} onChange={(e) => setRemind(Number(e.target.value))} className={inputCls}>
                <option value={0}>At the time</option>
                <option value={5}>5 minutes before</option>
                <option value={15}>15 minutes before</option>
                <option value={30}>30 minutes before</option>
                <option value={60}>1 hour before</option>
              </select>
            </Field>
          )}
          <Field label="Repeat">
            <select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat)} className={inputCls}>
              <option value="none">Doesn&apos;t repeat</option>
              <option value="daily">Every day</option>
              <option value="weekdays">Weekdays</option>
              <option value="weekly">Weekly on {DOW_FULL[new Date(date + "T00:00").getDay()] ?? "this day"}</option>
              <option value="monthly">Monthly</option>
            </select>
          </Field>
          <Field label="Details (optional)"><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={cx(inputCls, "resize-none")} /></Field>
        </div>
      )}

      {mode === "meal" && (
        <div className="space-y-3 rounded-3xl border border-line p-4">
          <Field label="Name"><input value={mealName} onChange={(e) => setMealName(e.target.value)} className={inputCls} /></Field>
          <div className="flex gap-2 overflow-x-auto">
            {(["breakfast", "lunch", "dinner", "snack"] as MealType[]).map((t) => (
              <Chip key={t} active={mealType === t} onClick={() => setMealType(t)} className="capitalize">{t}</Chip>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            <Field label="kcal"><NumInput value={kcal} onChange={setKcal} /></Field>
            <Field label="Protein"><NumInput value={p} onChange={setP} /></Field>
            <Field label="Carbs"><NumInput value={c} onChange={setC} /></Field>
            <Field label="Fat"><NumInput value={f} onChange={setF} /></Field>
          </div>
          <p className="text-xs text-mute">Say “… 600 calories 40 protein 60 carbs 20 fat” and the numbers fill in. Photos are saved with the meal.</p>
        </div>
      )}

      {mode === "lift" && (
        <div className="space-y-3 rounded-3xl border border-line p-4">
          <Field label="Exercise"><input value={lName} onChange={(e) => setLName(e.target.value)} className={inputCls} /></Field>
          <div className="grid grid-cols-3 gap-2">
            <Field label={`Weight (${wUnit(units)})`}><NumInput value={lW} onChange={setLW} /></Field>
            <Field label="Reps"><NumInput value={lReps} onChange={setLReps} step="1" /></Field>
            <Field label="Sets"><NumInput value={lSets} onChange={setLSets} step="1" /></Field>
          </div>
          <p className="text-xs text-mute">Added to today&apos;s workout.</p>
        </div>
      )}

      {mode === "note" && state.projects.length > 0 && (
        <Field label="Project">
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
            <option value="">No project</option>
            {state.projects.map((pr) => <option key={pr.id} value={pr.id}>{pr.name}</option>)}
          </select>
        </Field>
      )}

      {mode === "steps" && (
        <div className="rounded-3xl border border-line p-4">
          <Field label="Steps to add"><NumInput value={stepN} onChange={setStepN} step="1" /></Field>
        </div>
      )}

      <div className="flex gap-2 pt-1">
        {editing && (
          <Btn variant="danger" onClick={() => { store.deleteTask(editing.id); ui.toast("Task deleted"); ui.closeCapture(); }}>Delete</Btn>
        )}
        <Btn className="flex-1" disabled={!canSave} onClick={save}>{editing ? "Save changes" : "Save"}</Btn>
      </div>
    </div>
  );
}

export { todayStr };
