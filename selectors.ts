import { addDays, dowOf, parseYmd, rangeDays } from "./date";
import type { AppState, Habit, Meal, Profile, Task, Workout } from "./types";

export function taskOccursOn(t: Task, d: string): boolean {
  if (t.repeat === "none") return t.date === d;
  if (d < t.date) return false;
  switch (t.repeat) {
    case "daily":
      return true;
    case "weekdays": {
      const w = dowOf(d);
      return w >= 1 && w <= 5;
    }
    case "weekly":
      return dowOf(d) === dowOf(t.date);
    case "monthly":
      return parseYmd(d).getDate() === parseYmd(t.date).getDate();
  }
  return false;
}
export const taskDoneOn = (t: Task, d: string) => t.doneDates.includes(d);

export const habitDueOn = (h: Habit, d: string) => d >= h.start && h.days.includes(dowOf(d));
export const habitDoneOn = (s: AppState, h: Habit, d: string) => (s.habitLogs[h.id] ?? []).includes(d);

export function habitStreak(s: AppState, h: Habit, today: string) {
  const logs = new Set(s.habitLogs[h.id] ?? []);
  let streak = 0;
  let d = today;
  for (let i = 0; i < 730; i++) {
    if (d < h.start) break;
    if (h.days.includes(dowOf(d))) {
      if (logs.has(d)) streak++;
      else if (d !== today) break;
    }
    d = addDays(d, -1);
  }
  return streak;
}

export function habitBestStreak(s: AppState, h: Habit, today: string) {
  const logs = new Set(s.habitLogs[h.id] ?? []);
  let best = 0;
  let cur = 0;
  let d = h.start;
  for (let i = 0; i < 800 && d <= today; i++) {
    if (h.days.includes(dowOf(d))) {
      if (logs.has(d)) {
        cur++;
        best = Math.max(best, cur);
      } else if (d !== today) cur = 0;
    }
    d = addDays(d, 1);
  }
  return best;
}

export const mealsOn = (s: AppState, d: string) => s.meals.filter((m) => m.date === d);
export function sumMacros(meals: Meal[]) {
  return meals.reduce(
    (a, m) => ({ kcal: a.kcal + m.kcal, p: a.p + m.p, c: a.c + m.c, f: a.f + m.f }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
}

export function computeTargets(p: Profile) {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const bmr = p.sex === "male" ? base + 5 : p.sex === "female" ? base - 161 : base - 78;
  const mult = { low: 1.2, light: 1.375, moderate: 1.55, high: 1.725 }[p.activity];
  const tdee = bmr * mult;
  const adj = p.goal === "lose" ? -400 : p.goal === "gain" ? 300 : 0;
  const kcal = Math.round(p.kcalOverride > 0 ? p.kcalOverride : tdee + adj);
  const protein = Math.round(p.weightKg * (p.goal === "lose" ? 2.0 : 1.8));
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), kcal, protein, fat, carbs };
}

export const strideM = (p: Profile) => (p.heightCm * 0.415) / 100;
export const stepsToM = (steps: number, p: Profile) => steps * strideM(p);

export const workoutVolume = (w: Workout) =>
  w.exercises.reduce((a, e) => a + e.sets.reduce((b, st) => b + st.w * st.r, 0), 0);
export const est1RM = (w: number, r: number) => (r <= 1 ? w : w * (1 + r / 30));

export function exerciseNames(s: AppState) {
  const set = new Map<string, number>();
  s.workouts.forEach((w) => w.exercises.forEach((e) => set.set(e.name, (set.get(e.name) ?? 0) + 1)));
  return [...set.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

export type AgendaItem = {
  key: string;
  kind: "task" | "habit" | "workout" | "run";
  id: string;
  title: string;
  time?: string;
  done?: boolean;
  sub?: string;
  alarm?: boolean;
  emoji?: string;
  quit?: boolean;
};

export function agendaFor(s: AppState, d: string): AgendaItem[] {
  const items: AgendaItem[] = [];
  s.tasks.forEach((t) => {
    if (taskOccursOn(t, d))
      items.push({
        key: `t-${t.id}`,
        kind: "task",
        id: t.id,
        title: t.title,
        time: t.time,
        done: taskDoneOn(t, d),
        alarm: t.alarm,
        sub: t.repeat !== "none" ? `repeats ${t.repeat}` : undefined,
      });
  });
  s.habits.forEach((h) => {
    if (habitDueOn(h, d))
      items.push({
        key: `h-${h.id}`,
        kind: "habit",
        id: h.id,
        title: h.kind === "quit" ? `Stay clear: ${h.name}` : h.name,
        time: h.time,
        done: habitDoneOn(s, h, d),
        alarm: h.alarm,
        emoji: h.emoji,
        quit: h.kind === "quit",
        sub: h.kind === "quit" ? "quitting" : "habit",
      });
  });
  s.workouts.forEach((w) => {
    if (w.date === d)
      items.push({ key: `w-${w.id}`, kind: "workout", id: w.id, title: w.title || "Workout", time: w.time, done: true, sub: `${w.exercises.length} exercises` });
  });
  s.runs.forEach((r) => {
    if (r.date === d)
      items.push({
        key: `r-${r.id}`,
        kind: "run",
        id: r.id,
        title: `Run · ${(r.distanceM / 1000).toFixed(2)} km`,
        time: new Date(r.startedAt).toTimeString().slice(0, 5),
        done: true,
      });
  });
  const rank = { task: 0, habit: 1, workout: 2, run: 3 } as const;
  return items.sort((a, b) => {
    if (a.time && b.time) return a.time.localeCompare(b.time);
    if (a.time) return -1;
    if (b.time) return 1;
    return rank[a.kind] - rank[b.kind];
  });
}

/** Tasks from past days that were never completed */
export function overdueTasks(s: AppState, today: string) {
  return s.tasks.filter((t) => t.repeat === "none" && t.date < today && !t.doneDates.length);
}

export function dayScore(s: AppState, d: string) {
  const items = agendaFor(s, d).filter((i) => i.kind === "task" || i.kind === "habit");
  const done = items.filter((i) => i.done).length;
  return { done, total: items.length };
}

export function stepsOn(s: AppState, d: string) {
  return s.steps[d] ?? 0;
}

export function hrOn(s: AppState, d: string) {
  const start = parseYmd(d).getTime();
  const end = start + 86400000;
  return s.hr.filter((h) => h.t >= start && h.t < end);
}

export function lastNDays(n: number, today: string) {
  return rangeDays(today, n);
}
