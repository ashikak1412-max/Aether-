"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { dataKey, pullState, pushState } from "./auth";
import { todayStr, uid } from "./date";
import {
  DEFAULT_PREFS,
  DEFAULT_PROFILE,
  emptyState,
  type AppState,
  type Habit,
  type HRSample,
  type Meal,
  type Note,
  type Prefs,
  type Profile,
  type Project,
  type Run,
  type Task,
  type Workout,
} from "./types";

export type SyncStatus = "idle" | "syncing" | "synced" | "offline" | "newer" | "error";

function load(username: string): AppState {
  try {
    const raw = localStorage.getItem(dataKey(username));
    if (raw) return normalize(JSON.parse(raw), username);
  } catch {
    /* fall through */
  }
  return emptyState(username);
}

export function normalize(p: Partial<AppState>, username = ""): AppState {
  const base = emptyState(username);
  const s: AppState = {
    ...base,
    ...p,
    profile: { ...DEFAULT_PROFILE, name: username, ...(p.profile ?? {}) },
    prefs: { ...DEFAULT_PREFS, ...(p.prefs ?? {}) },
  };
  const cutoff = Date.now() - 8 * 86400000;
  s.hr = (s.hr ?? []).filter((h) => h.t > cutoff);
  return s;
}

interface Store {
  username: string;
  state: AppState;
  today: string;
  sync: { status: SyncStatus; last: number };
  // generic
  update: (fn: (s: AppState) => AppState) => void;
  replaceAll: (s: AppState) => void;
  syncNow: (force?: boolean) => Promise<void>;
  restoreFromCloud: () => Promise<boolean>;
  // domain
  setProfile: (p: Partial<Profile>) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  saveTask: (t: Omit<Task, "id" | "createdAt" | "doneDates"> & Partial<Pick<Task, "id" | "doneDates">>) => string;
  deleteTask: (id: string) => void;
  toggleTask: (id: string, date: string) => void;
  saveHabit: (h: Omit<Habit, "id"> & { id?: string }) => void;
  deleteHabit: (id: string) => void;
  toggleHabit: (id: string, date: string) => void;
  saveWorkout: (w: Omit<Workout, "id"> & { id?: string }) => void;
  deleteWorkout: (id: string) => void;
  addMeal: (m: Omit<Meal, "id">) => void;
  deleteMeal: (id: string) => void;
  addWater: (ml: number, date?: string) => void;
  saveNote: (n: Partial<Note> & { title: string; body: string }) => string;
  deleteNote: (id: string) => void;
  addProject: (name: string, color: string) => string;
  deleteProject: (id: string) => void;
  addSteps: (n: number, date?: string) => void;
  setSteps: (n: number, date?: string) => void;
  addHr: (bpm: number, t?: number) => void;
  addRun: (r: Omit<Run, "id">) => void;
  deleteRun: (id: string) => void;
  addWeight: (kg: number, date?: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error("StoreProvider missing");
  return c;
}

export function StoreProvider({ username, children }: { username: string; children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => load(username));
  const [today, setToday] = useState(todayStr());
  const [sync, setSync] = useState<{ status: SyncStatus; last: number }>({ status: "idle", last: 0 });
  const pushedAt = useRef(0);
  const stateRef = useRef(state);
  stateRef.current = state;

  // roll "today" over at midnight / when the app is resumed
  useEffect(() => {
    const tick = () => setToday((t) => (t === todayStr() ? t : todayStr()));
    const id = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);

  // persist
  useEffect(() => {
    const id = setTimeout(() => {
      try {
        localStorage.setItem(dataKey(username), JSON.stringify(state));
      } catch {
        /* storage full – ignore */
      }
    }, 250);
    return () => clearTimeout(id);
  }, [state, username]);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((s) => ({ ...fn(s), updatedAt: Date.now() }));
  }, []);

  const doSync = useCallback(
    async (force = false) => {
      const s = stateRef.current;
      if (!navigator.onLine) {
        setSync((x) => ({ ...x, status: "offline" }));
        return;
      }
      setSync((x) => ({ ...x, status: "syncing" }));
      const r = await pushState(username, s, force);
      if (r.status === "saved") {
        pushedAt.current = s.updatedAt;
        setSync({ status: "synced", last: Date.now() });
      } else if (r.status === "newer") setSync((x) => ({ ...x, status: "newer" }));
      else setSync((x) => ({ ...x, status: r.status === "offline" ? "offline" : "error" }));
    },
    [username]
  );

  // background auto-sync
  useEffect(() => {
    if (!state.prefs.autoSync || state.updatedAt === 0 || state.updatedAt === pushedAt.current) return;
    const id = setTimeout(() => void doSync(), 5000);
    return () => clearTimeout(id);
  }, [state.updatedAt, state.prefs.autoSync, doSync]);

  useEffect(() => {
    const on = () => {
      if (stateRef.current.prefs.autoSync && stateRef.current.updatedAt > pushedAt.current) void doSync();
      else setSync((x) => (x.status === "offline" ? { ...x, status: "idle" } : x));
    };
    const off = () => setSync((x) => ({ ...x, status: "offline" }));
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [doSync]);

  const restoreFromCloud = useCallback(async () => {
    const d = await pullState(username);
    if (!d) return false;
    const n = normalize(d, username);
    pushedAt.current = n.updatedAt;
    setState(n);
    setSync({ status: "synced", last: Date.now() });
    return true;
  }, [username]);

  const api = useMemo<Store>(() => {
    const mapTask = (id: string, fn: (t: Task) => Task) => update((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? fn(t) : t)) }));
    return {
      username,
      state,
      today,
      sync,
      update,
      replaceAll: (s) => setState({ ...s, updatedAt: Date.now() }),
      syncNow: doSync,
      restoreFromCloud,
      setProfile: (p) => update((s) => ({ ...s, profile: { ...s.profile, ...p } })),
      setPrefs: (p) => update((s) => ({ ...s, prefs: { ...s.prefs, ...p } })),
      saveTask: (t) => {
        const id = t.id ?? uid();
        update((s) => {
          const existing = s.tasks.find((x) => x.id === id);
          const full: Task = { ...t, id, doneDates: t.doneDates ?? existing?.doneDates ?? [], createdAt: existing?.createdAt ?? Date.now() };
          return { ...s, tasks: existing ? s.tasks.map((x) => (x.id === id ? full : x)) : [...s.tasks, full] };
        });
        return id;
      },
      deleteTask: (id) => update((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) })),
      toggleTask: (id, date) =>
        mapTask(id, (t) => ({ ...t, doneDates: t.doneDates.includes(date) ? t.doneDates.filter((d) => d !== date) : [...t.doneDates, date] })),
      saveHabit: (h) =>
        update((s) => {
          const id = h.id ?? uid();
          const full: Habit = { ...h, id };
          return { ...s, habits: s.habits.some((x) => x.id === id) ? s.habits.map((x) => (x.id === id ? full : x)) : [...s.habits, full] };
        }),
      deleteHabit: (id) =>
        update((s) => {
          const { [id]: _drop, ...logs } = s.habitLogs;
          void _drop;
          return { ...s, habits: s.habits.filter((h) => h.id !== id), habitLogs: logs };
        }),
      toggleHabit: (id, date) =>
        update((s) => {
          const cur = s.habitLogs[id] ?? [];
          return { ...s, habitLogs: { ...s.habitLogs, [id]: cur.includes(date) ? cur.filter((d) => d !== date) : [...cur, date] } };
        }),
      saveWorkout: (w) =>
        update((s) => {
          const id = w.id ?? uid();
          const full: Workout = { ...w, id };
          return { ...s, workouts: s.workouts.some((x) => x.id === id) ? s.workouts.map((x) => (x.id === id ? full : x)) : [...s.workouts, full] };
        }),
      deleteWorkout: (id) => update((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== id) })),
      addMeal: (m) => update((s) => ({ ...s, meals: [...s.meals, { ...m, id: uid() }] })),
      deleteMeal: (id) => update((s) => ({ ...s, meals: s.meals.filter((m) => m.id !== id) })),
      addWater: (ml, date = todayStr()) =>
        update((s) => ({ ...s, water: { ...s.water, [date]: Math.max(0, (s.water[date] ?? 0) + ml) } })),
      saveNote: (n) => {
        const id = n.id ?? uid();
        update((s) => {
          const ex = s.notes.find((x) => x.id === id);
          const full: Note = {
            id,
            projectId: n.projectId ?? ex?.projectId ?? null,
            title: n.title,
            body: n.body,
            pinned: n.pinned ?? ex?.pinned ?? false,
            imageIds: n.imageIds ?? ex?.imageIds ?? [],
            createdAt: ex?.createdAt ?? Date.now(),
            updatedAt: Date.now(),
          };
          return { ...s, notes: ex ? s.notes.map((x) => (x.id === id ? full : x)) : [full, ...s.notes] };
        });
        return id;
      },
      deleteNote: (id) => update((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) })),
      addProject: (name, color) => {
        const id = uid();
        const p: Project = { id, name, color };
        update((s) => ({ ...s, projects: [...s.projects, p] }));
        return id;
      },
      deleteProject: (id) =>
        update((s) => ({
          ...s,
          projects: s.projects.filter((p) => p.id !== id),
          notes: s.notes.map((n) => (n.projectId === id ? { ...n, projectId: null } : n)),
        })),
      addSteps: (n, date = todayStr()) => update((s) => ({ ...s, steps: { ...s.steps, [date]: Math.max(0, Math.round((s.steps[date] ?? 0) + n)) } })),
      setSteps: (n, date = todayStr()) => update((s) => ({ ...s, steps: { ...s.steps, [date]: Math.max(0, Math.round(n)) } })),
      addHr: (bpm, t = Date.now()) =>
        update((s) => {
          const last = s.hr[s.hr.length - 1];
          if (last && t - last.t < 30000 && t >= last.t) return s;
          const sample: HRSample = { t, bpm: Math.round(bpm) };
          return { ...s, hr: [...s.hr, sample].slice(-12000) };
        }),
      addRun: (r) => update((s) => ({ ...s, runs: [...s.runs, { ...r, id: uid() }] })),
      deleteRun: (id) => update((s) => ({ ...s, runs: s.runs.filter((r) => r.id !== id) })),
      addWeight: (kg, date = todayStr()) =>
        update((s) => ({
          ...s,
          profile: date === todayStr() ? { ...s.profile, weightKg: kg } : s.profile,
          weights: [...s.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) => a.date.localeCompare(b.date)),
        })),
    };
  }, [username, state, today, sync, update, doSync, restoreFromCloud]);

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
