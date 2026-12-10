import { addDays, rangeDays } from "./date";
import {
  agendaFor,
  computeTargets,
  habitDoneOn,
  habitDueOn,
  hrOn,
  mealsOn,
  stepsToM,
  sumMacros,
  taskOccursOn,
  workoutVolume,
} from "./selectors";
import type { AppState } from "./types";

export interface Period {
  days: string[];
  tasksDone: number;
  tasksDue: number;
  habitsDone: number;
  habitsDue: number;
  consistency: number; // 0-1 tasks+habits
  avgKcal: number;
  avgProtein: number;
  loggedMealDays: number;
  avgSteps: number;
  distanceKm: number;
  workouts: number;
  volume: number;
  runs: number;
  runKm: number;
  avgHr: number;
}

export function periodStats(s: AppState, end: string, n: number, today: string): Period {
  const days = rangeDays(end, n);
  let tasksDone = 0, tasksDue = 0, habitsDone = 0, habitsDue = 0;
  let kcal = 0, protein = 0, mealDays = 0, steps = 0, stepDays = 0, workouts = 0, volume = 0, runs = 0, runM = 0;
  let hrSum = 0, hrN = 0;
  for (const d of days) {
    if (d <= today) {
      s.tasks.forEach((t) => {
        if (taskOccursOn(t, d)) {
          tasksDue++;
          if (t.doneDates.includes(d)) tasksDone++;
        }
      });
      s.habits.forEach((h) => {
        if (habitDueOn(h, d)) {
          habitsDue++;
          if (habitDoneOn(s, h, d)) habitsDone++;
        }
      });
    }
    const m = mealsOn(s, d);
    if (m.length) {
      const t = sumMacros(m);
      kcal += t.kcal;
      protein += t.p;
      mealDays++;
    }
    if (s.steps[d]) {
      steps += s.steps[d];
      stepDays++;
    }
    s.workouts.forEach((w) => {
      if (w.date === d) {
        workouts++;
        volume += workoutVolume(w);
      }
    });
    s.runs.forEach((r) => {
      if (r.date === d) {
        runs++;
        runM += r.distanceM;
      }
    });
    hrOn(s, d).forEach((h) => {
      hrSum += h.bpm;
      hrN++;
    });
  }
  const due = tasksDue + habitsDue;
  return {
    days,
    tasksDone,
    tasksDue,
    habitsDone,
    habitsDue,
    consistency: due ? (tasksDone + habitsDone) / due : 0,
    avgKcal: mealDays ? kcal / mealDays : 0,
    avgProtein: mealDays ? protein / mealDays : 0,
    loggedMealDays: mealDays,
    avgSteps: stepDays ? steps / stepDays : 0,
    distanceKm: days.reduce((a, d) => a + stepsToM(s.steps[d] ?? 0, s.profile), 0) / 1000,
    workouts,
    volume,
    runs,
    runKm: runM / 1000,
    avgHr: hrN ? hrSum / hrN : 0,
  };
}

export const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? 100 : 0);

export interface Remark {
  area: "tasks" | "gym" | "food" | "move" | "body" | "heart" | "overall";
  tone: "good" | "warn" | "info";
  text: string;
}

export function commentary(s: AppState, today: string, n = 7): Remark[] {
  const cur = periodStats(s, today, n, today);
  const prev = periodStats(s, addDays(today, -n), n, today);
  const tg = computeTargets(s.profile);
  const out: Remark[] = [];
  const label = n === 7 ? "week" : `${n} days`;

  // Consistency
  if (cur.tasksDue + cur.habitsDue === 0) {
    out.push({ area: "tasks", tone: "info", text: "Nothing scheduled yet. Add a task or a habit and AETHER will start tracking your consistency." });
  } else {
    const c = Math.round(cur.consistency * 100);
    const p = Math.round(prev.consistency * 100);
    const diff = c - p;
    if (c >= 80) out.push({ area: "tasks", tone: "good", text: `${c}% of your tasks and habits got done this ${label}. That's the discipline of someone who doesn't settle.` });
    else if (c >= 50) out.push({ area: "tasks", tone: "info", text: `${c}% completion this ${label}${prev.tasksDue + prev.habitsDue ? (diff >= 0 ? `, up ${diff} pts` : `, down ${-diff} pts`) + " on the one before" : ""}. Trim the list to the few things that matter and finish them.` });
    else out.push({ area: "tasks", tone: "warn", text: `Only ${c}% done this ${label}. Pick one habit and protect it every day — momentum comes from one win.` });
  }
  const bestHabit = s.habits
    .map((h) => {
      const due = cur.days.filter((d) => d <= today && habitDueOn(h, d));
      const done = due.filter((d) => habitDoneOn(s, h, d));
      return { h, rate: due.length ? done.length / due.length : -1, due: due.length };
    })
    .filter((x) => x.due >= 2)
    .sort((a, b) => a.rate - b.rate);
  if (bestHabit.length >= 2 && bestHabit[0].rate < 0.5)
    out.push({ area: "tasks", tone: "warn", text: `"${bestHabit[0].h.name}" is your weakest habit at ${Math.round(bestHabit[0].rate * 100)}%. Attach it to an alarm or an existing routine.` });

  // Gym
  if (cur.workouts || prev.workouts) {
    const v = pct(cur.volume, prev.volume);
    if (cur.workouts === 0) out.push({ area: "gym", tone: "warn", text: `No training logged this ${label}. Even a short session keeps the streak alive.` });
    else if (prev.volume > 0 && v > 5) out.push({ area: "gym", tone: "good", text: `Training volume is up ${Math.round(v)}% across ${cur.workouts} session${cur.workouts > 1 ? "s" : ""}. Progressive overload is working.` });
    else if (prev.volume > 0 && v < -10) out.push({ area: "gym", tone: "warn", text: `Volume is down ${Math.round(-v)}% vs the previous period (${cur.workouts} vs ${prev.workouts} sessions). Plan your next session on the calendar.` });
    else out.push({ area: "gym", tone: "info", text: `${cur.workouts} session${cur.workouts > 1 ? "s" : ""} this ${label}, volume steady. Add a rep or a little weight to one lift next time.` });
  }

  // Food
  if (cur.loggedMealDays >= 2) {
    const dk = cur.avgKcal - tg.kcal;
    const pr = cur.avgProtein / tg.protein;
    if (Math.abs(dk) <= tg.kcal * 0.08) out.push({ area: "food", tone: "good", text: `Calories average ${Math.round(cur.avgKcal)} — right on your ${tg.kcal} target.` });
    else if (dk > 0) out.push({ area: "food", tone: s.profile.goal === "gain" ? "info" : "warn", text: `You're averaging ${Math.round(dk)} kcal above target${s.profile.goal === "lose" ? ", which slows fat loss" : ""}.` });
    else out.push({ area: "food", tone: s.profile.goal === "lose" ? "info" : "warn", text: `You're averaging ${Math.round(-dk)} kcal under target${s.profile.goal === "gain" ? " — too little to build" : ""}.` });
    if (pr < 0.85) out.push({ area: "food", tone: "warn", text: `Protein averages ${Math.round(cur.avgProtein)} g vs ${tg.protein} g goal. Add a protein anchor to each meal.` });
    else if (pr >= 0.95) out.push({ area: "food", tone: "good", text: `Protein is dialled in at ${Math.round(cur.avgProtein)} g/day.` });
  } else out.push({ area: "food", tone: "info", text: "Log meals on at least two days to unlock nutrition comparisons." });

  // Movement
  if (cur.avgSteps > 0) {
    const goal = s.profile.stepGoal;
    const ch = pct(cur.avgSteps, prev.avgSteps);
    if (cur.avgSteps >= goal) out.push({ area: "move", tone: "good", text: `${Math.round(cur.avgSteps).toLocaleString()} steps a day — above your ${goal.toLocaleString()} goal.` });
    else out.push({ area: "move", tone: prev.avgSteps && ch > 5 ? "good" : "info", text: `${Math.round(cur.avgSteps).toLocaleString()} steps a day (${Math.round((cur.avgSteps / goal) * 100)}% of goal)${prev.avgSteps ? `, ${ch >= 0 ? "+" : ""}${Math.round(ch)}% vs before` : ""}. A 15-minute walk after meals closes the gap.` });
  }
  if (cur.runs) out.push({ area: "move", tone: "good", text: `${cur.runs} run${cur.runs > 1 ? "s" : ""} for ${cur.runKm.toFixed(1)} km this ${label}${prev.runKm ? ` (${pct(cur.runKm, prev.runKm) >= 0 ? "+" : ""}${Math.round(pct(cur.runKm, prev.runKm))}% vs before)` : ""}.` });

  // Body weight
  const w = [...s.weights].sort((a, b) => a.date.localeCompare(b.date));
  if (w.length >= 2) {
    const first = w[Math.max(0, w.length - 8)];
    const last = w[w.length - 1];
    const delta = last.kg - first.kg;
    const target = s.profile.targetWeightKg;
    const toGo = last.kg - target;
    out.push({
      area: "body",
      tone: Math.abs(delta) < 0.1 ? "info" : (s.profile.goal === "lose" && delta < 0) || (s.profile.goal === "gain" && delta > 0) ? "good" : "info",
      text: `Weight ${delta >= 0 ? "+" : ""}${delta.toFixed(1)} kg across your last ${Math.min(8, w.length)} weigh-ins${target ? `; ${Math.abs(toGo).toFixed(1)} kg ${toGo > 0 ? "above" : "below"} your target` : ""}.`,
    });
  }

  // Heart
  if (cur.avgHr > 0) out.push({ area: "heart", tone: "info", text: `Average recorded heart rate ${Math.round(cur.avgHr)} bpm${prev.avgHr ? ` (${Math.round(prev.avgHr)} before)` : ""}. A falling resting rate over weeks signals improving fitness.` });

  // Today overall
  const today1 = agendaFor(s, today).filter((i) => i.kind === "task" || i.kind === "habit");
  if (today1.length && today1.every((i) => i.done)) out.unshift({ area: "overall", tone: "good", text: "Everything scheduled for today is done. Not average — remarkable." });
  return out;
}
