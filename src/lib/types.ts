export type Sex = "male" | "female" | "other";
export type Goal = "lose" | "maintain" | "gain";
export type Activity = "low" | "light" | "moderate" | "high";

export interface Profile {
  name: string;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  age: number;
  sex: Sex;
  goal: Goal;
  activity: Activity;
  stepGoal: number;
  waterGoalMl: number;
  kcalOverride: number; // 0 = auto
}

export type AccentKey = "sand" | "clay" | "sage" | "dusk" | "slate" | "rose";
export type SurfaceKey = "charcoal" | "espresso" | "midnight";
export type TabKey = "home" | "plan" | "body" | "notes" | "insights";

export interface Prefs {
  accent: AccentKey;
  surface: SurfaceKey;
  textScale: "sm" | "md" | "lg";
  compact: boolean;
  units: "metric" | "imperial";
  weekStart: 0 | 1;
  clock24: boolean;
  sound: boolean;
  haptics: boolean;
  reduceMotion: boolean;
  autoSteps: boolean;
  startTab: TabKey;
  autoSync: boolean;
}

export type Repeat = "none" | "daily" | "weekdays" | "weekly" | "monthly";

/** A task, calendar event and alarm in one. */
export interface Task {
  id: string;
  title: string;
  notes?: string;
  date: string; // yyyy-mm-dd (first occurrence)
  time?: string; // HH:MM
  alarm: boolean;
  remind: number; // minutes before time
  repeat: Repeat;
  doneDates: string[];
  imageIds: string[];
  createdAt: number;
}

export interface Habit {
  id: string;
  name: string;
  kind: "build" | "quit";
  days: number[]; // 0 = Sunday
  time?: string;
  alarm: boolean;
  start: string;
  emoji: string;
}

export interface WorkoutSet {
  w: number; // kg
  r: number;
}
export interface Exercise {
  id: string;
  name: string;
  sets: WorkoutSet[];
}
export interface Workout {
  id: string;
  date: string;
  time?: string;
  title: string;
  exercises: Exercise[];
  notes?: string;
  durationMin?: number;
}

export type MealType = "breakfast" | "lunch" | "dinner" | "snack";
export interface Meal {
  id: string;
  date: string;
  time: string;
  type: MealType;
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  imageIds: string[];
}

export interface Project {
  id: string;
  name: string;
  color: string;
}
export interface Note {
  id: string;
  projectId: string | null;
  title: string;
  body: string;
  pinned: boolean;
  imageIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface HRSample {
  t: number;
  bpm: number;
}

export interface Run {
  id: string;
  date: string;
  startedAt: number;
  durationSec: number;
  distanceM: number;
  points: [number, number][]; // lat, lng
  hr: [number, number][]; // seconds since start, bpm
  avgHr?: number;
  maxHr?: number;
}

export interface WeightEntry {
  date: string;
  kg: number;
}

export interface AppState {
  v: 1;
  profile: Profile;
  prefs: Prefs;
  tasks: Task[];
  habits: Habit[];
  habitLogs: Record<string, string[]>;
  workouts: Workout[];
  meals: Meal[];
  water: Record<string, number>;
  projects: Project[];
  notes: Note[];
  steps: Record<string, number>;
  hr: HRSample[];
  runs: Run[];
  weights: WeightEntry[];
  updatedAt: number;
}

export const DEFAULT_PROFILE: Profile = {
  name: "",
  heightCm: 175,
  weightKg: 72,
  targetWeightKg: 70,
  age: 28,
  sex: "male",
  goal: "maintain",
  activity: "moderate",
  stepGoal: 10000,
  waterGoalMl: 2500,
  kcalOverride: 0,
};

export const DEFAULT_PREFS: Prefs = {
  accent: "sand",
  surface: "charcoal",
  textScale: "md",
  compact: false,
  units: "metric",
  weekStart: 1,
  clock24: true,
  sound: true,
  haptics: true,
  reduceMotion: false,
  autoSteps: false,
  startTab: "home",
  autoSync: true,
};

export function emptyState(name = ""): AppState {
  return {
    v: 1,
    profile: { ...DEFAULT_PROFILE, name },
    prefs: { ...DEFAULT_PREFS },
    tasks: [],
    habits: [],
    habitLogs: {},
    workouts: [],
    meals: [],
    water: {},
    projects: [],
    notes: [],
    steps: {},
    hr: [],
    runs: [],
    weights: [],
    updatedAt: 0,
  };
}

export const ACCENTS: Record<AccentKey, { label: string; hex: string }> = {
  sand: { label: "Sand", hex: "#d1a36f" },
  clay: { label: "Clay", hex: "#c7775d" },
  sage: { label: "Sage", hex: "#92aa8c" },
  dusk: { label: "Dusk", hex: "#8e8cb8" },
  slate: { label: "Slate", hex: "#7e9db5" },
  rose: { label: "Rose", hex: "#bf8a9a" },
};
