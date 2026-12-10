import { addDays, dowOf, pad, todayStr } from "./date";
import type { MealType, Repeat } from "./types";

export type CaptureMode = "task" | "meal" | "lift" | "note" | "steps";

export function detectMode(text: string): CaptureMode {
  const t = text.toLowerCase().trim();
  if (!t) return "task";
  if (/^(note|idea|journal)\b/.test(t)) return "note";
  if (/^(task|todo|remind|reminder|alarm|wake)\b/.test(t)) return "task";
  if (/^(meal|ate|eat|had|food|breakfast|lunch|dinner|snack)\b/.test(t) || /\b\d+\s*(kcal|cal|calories)\b/.test(t) || /\b\d+\s*g?\s*(protein|carbs?|fat)\b/.test(t)) return "meal";
  if (/^(lift|set|gym)\b/.test(t) || /\b\d+(\.\d+)?\s*(kg|kgs|kilos?|lbs?|pounds?)\b.*\b\d+\s*(reps?|x)\b/.test(t) || /\b\d+\s*(kg|lbs?)?\s*[x×]\s*\d+\b/.test(t) || /\b\d+\s*reps?\b/.test(t)) return "lift";
  if (/^(steps?|walked)\b/.test(t) || /\b\d+\s*steps\b/.test(t)) return "steps";
  if (/\b(tomorrow|today|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|every|daily|weekly|at \d|\d{1,2}(:\d{2})?\s*(am|pm)|remind|alarm|call|buy|pay|finish|send|book|submit)\b/.test(t)) return "task";
  return t.length > 80 ? "note" : "task";
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export interface ParsedTask {
  title: string;
  date: string;
  time?: string;
  alarm: boolean;
  repeat: Repeat;
}

export function parseTask(raw: string, base = todayStr()): ParsedTask {
  let t = " " + raw.trim() + " ";
  let date = base;
  let time: string | undefined;
  let repeat: Repeat = "none";
  const lower = () => t.toLowerCase();

  let alarm = /\b(remind|alarm|wake)\b/i.test(t);
  t = t.replace(/^\s*(task|todo|remind me to|remind me|reminder|alarm|set an alarm for|set alarm for|wake me up)\b[:\s-]*/i, " ");

  // repeat
  if (/\b(every ?day|daily)\b/i.test(t)) { repeat = "daily"; t = t.replace(/\b(every ?day|daily)\b/gi, " "); }
  else if (/\bevery weekday\b|\bweekdays\b/i.test(t)) { repeat = "weekdays"; t = t.replace(/\bevery weekday\b|\bweekdays\b/gi, " "); }
  else if (/\bevery month\b|\bmonthly\b/i.test(t)) { repeat = "monthly"; t = t.replace(/\bevery month\b|\bmonthly\b/gi, " "); }
  else if (/\bevery week\b|\bweekly\b/i.test(t)) { repeat = "weekly"; t = t.replace(/\bevery week\b|\bweekly\b/gi, " "); }
  const ev = lower().match(/\bevery (sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
  if (ev) {
    repeat = "weekly";
    const target = WEEKDAYS.indexOf(ev[1]);
    let d = base;
    while (dowOf(d) !== target) d = addDays(d, 1);
    date = d;
    t = t.replace(new RegExp(`\\bevery ${ev[1]}\\b`, "i"), " ");
  }

  // date words
  if (!ev) {
    if (/\btomorrow\b/i.test(t)) { date = addDays(base, 1); t = t.replace(/\btomorrow\b/gi, " "); }
    else if (/\b(today|tonight)\b/i.test(t)) { date = base; t = t.replace(/\b(today|tonight)\b/gi, " "); }
    else {
      const inN = lower().match(/\bin (\d+) days?\b/);
      const iso = t.match(/\b(\d{4}-\d{2}-\d{2})\b/);
      const wd = lower().match(/\b(?:on |next |this )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/);
      if (iso) { date = iso[1]; t = t.replace(iso[0], " "); }
      else if (inN) { date = addDays(base, Number(inN[1])); t = t.replace(new RegExp(inN[0], "i"), " "); }
      else if (wd) {
        const target = WEEKDAYS.indexOf(wd[1]);
        let d = addDays(base, 1);
        while (dowOf(d) !== target) d = addDays(d, 1);
        date = d;
        t = t.replace(new RegExp(`\\b(?:on |next |this )?${wd[1]}\\b`, "i"), " ");
      }
    }
  }

  // time
  const to24 = (h: number, m: number, ap?: string) => {
    if (ap) {
      const a = ap.toLowerCase();
      if (a === "pm" && h < 12) h += 12;
      if (a === "am" && h === 12) h = 0;
    }
    if (h > 23 || m > 59) return undefined;
    return `${pad(h)}:${pad(m)}`;
  };
  let m = t.match(/\b(?:at|@|by|for)?\s*(\d{1,2}):(\d{2})\s*(am|pm)?\b/i);
  if (m) { time = to24(Number(m[1]), Number(m[2]), m[3]); if (time) t = t.replace(m[0], " "); }
  else if ((m = t.match(/\b(?:at|@|by|for)?\s*(\d{1,2})\s*(am|pm)\b/i))) { time = to24(Number(m[1]), 0, m[2]); if (time) t = t.replace(m[0], " "); }
  else if ((m = t.match(/\bat (\d{1,2})\b/i))) { const h = Number(m[1]); time = to24(h < 7 ? h + 12 : h, 0); if (time) t = t.replace(m[0], " "); }
  else if (/\bnoon\b/i.test(t)) { time = "12:00"; t = t.replace(/\bnoon\b/gi, " "); }
  else if (/\bmidnight\b/i.test(t)) { time = "00:00"; t = t.replace(/\bmidnight\b/gi, " "); }

  if (time) alarm = true;
  const title = t.replace(/\s+/g, " ").replace(/^[\s,.\-:]+|[\s,.\-:]+$/g, "").replace(/^(to|that)\s+/i, "");
  return { title: title ? title[0].toUpperCase() + title.slice(1) : raw.trim(), date, time, alarm, repeat };
}

export interface ParsedMeal {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  type: MealType;
}

export function guessMealType(hour = new Date().getHours()): MealType {
  if (hour < 10) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 18) return "snack";
  return "dinner";
}

export function parseMeal(raw: string): ParsedMeal {
  let t = " " + raw + " ";
  const grab = (res: RegExp[]) => {
    for (const re of res) {
      const m = t.match(re);
      if (m) {
        t = t.replace(m[0], " ");
        return Number(m[1]);
      }
    }
    return 0;
  };
  const kcal = grab([/(\d+(?:\.\d+)?)\s*(?:kcal|calories|calorie|cals?)\b/i, /\b(?:kcal|calories|cals?)\s*[:=]?\s*(\d+(?:\.\d+)?)/i]);
  const p = grab([/(\d+(?:\.\d+)?)\s*g?\s*(?:of\s+)?(?:protein|prot)\b/i, /\bprotein\s*[:=]?\s*(\d+(?:\.\d+)?)/i, /(\d+(?:\.\d+)?)\s*g?\s*p\b/i]);
  const c = grab([/(\d+(?:\.\d+)?)\s*g?\s*(?:of\s+)?(?:carbs?|carbohydrates?)\b/i, /\bcarbs?\s*[:=]?\s*(\d+(?:\.\d+)?)/i, /(\d+(?:\.\d+)?)\s*g?\s*c\b/i]);
  const f = grab([/(\d+(?:\.\d+)?)\s*g?\s*(?:of\s+)?fats?\b/i, /\bfats?\s*[:=]?\s*(\d+(?:\.\d+)?)/i, /(\d+(?:\.\d+)?)\s*g?\s*f\b/i]);
  let type: MealType = guessMealType();
  const tm = t.match(/^\s*(?:i\s+)?(?:had|ate|eat|meal|food)?\s*(?:for\s+)?(breakfast|lunch|dinner|snack)\b/i);
  if (tm) type = tm[1].toLowerCase() as MealType;
  t = t.replace(/^\s*(meal|food|ate|eat|had|i had|i ate)\b[:\s]*/i, " ").replace(/\b(for )?(breakfast|lunch|dinner|snack)\b[:\s]*/i, " ");
  t = t.replace(/\b(and|with|,)\s*$/i, "");
  const name = t.replace(/[,;]+/g, " ").replace(/\s+/g, " ").trim();
  return { name: name ? name[0].toUpperCase() + name.slice(1) : "Meal", kcal: Math.round(kcal), p: Math.round(p), c: Math.round(c), f: Math.round(f), type };
}

export interface ParsedLift {
  name: string;
  weight: number;
  unit?: "kg" | "lb";
  reps: number;
  sets: number;
}

export function parseLift(raw: string): ParsedLift {
  const t = raw.replace(/^\s*(lift|set|gym|log)\b[:\s]*/i, "").trim();
  const nm = t.match(/^[a-z][a-z \-'\/]*?(?=\s*\d|$)/i);
  let name = (nm?.[0] ?? "").trim().replace(/\b(for|at|of)$/i, "").trim();
  if (!name) name = "Exercise";
  name = name.replace(/\b\w/g, (c) => c.toUpperCase());
  const wm = t.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|kilograms?|lbs?|pounds?)\b/i);
  let weight = 0;
  let unit: "kg" | "lb" | undefined;
  if (wm) {
    weight = Number(wm[1]);
    unit = /^(l|p)/i.test(wm[2]) ? "lb" : "kg";
  }
  const rest = wm ? t.replace(wm[0], " ") : t;
  const sets = Number(rest.match(/(\d+)\s*sets?\b/i)?.[1] ?? rest.match(/\b[x×]\s*(\d+)\s*sets?\b/i)?.[1] ?? 1) || 1;
  let reps = Number(rest.match(/(\d+)\s*reps?\b/i)?.[1] ?? 0);
  if (!reps) reps = Number(rest.match(/[x×]\s*(\d+)\b/i)?.[1] ?? 0);
  if (!reps) reps = Number(rest.match(/\bfor\s+(\d+)\b/i)?.[1] ?? 0);
  if (!wm) {
    const nums = [...t.matchAll(/(\d+(?:\.\d+)?)/g)].map((x) => Number(x[1]));
    if (nums.length) weight = nums[0];
    if (!reps && nums.length > 1) reps = nums[1];
  }
  return { name, weight, unit, reps: reps || 8, sets };
}

export function parseSteps(raw: string) {
  const m = raw.match(/(\d[\d,]*)/);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
}
