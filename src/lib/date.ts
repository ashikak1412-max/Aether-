export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd();
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const addDays = (s: string, n: number) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const dowOf = (s: string) => parseYmd(s).getDay();
export const rangeDays = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const nowHM = () => {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const DOW_SHORT = ["S", "M", "T", "W", "T", "F", "S"];
export const DOW_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DOW_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function fmtTime(t: string | undefined, clock24: boolean) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  if (clock24) return `${pad(h)}:${pad(m)}`;
  const ap = h >= 12 ? "pm" : "am";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${pad(m)} ${ap}`;
}

export function fmtDateLong(s: string) {
  const d = parseYmd(s);
  return `${DOW_FULL[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function fmtDateShort(s: string) {
  const d = parseYmd(s);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

export function relativeDay(s: string) {
  const t = todayStr();
  if (s === t) return "Today";
  if (s === addDays(t, 1)) return "Tomorrow";
  if (s === addDays(t, -1)) return "Yesterday";
  return fmtDateLong(s);
}

export function startOfWeek(s: string, weekStart: 0 | 1) {
  const dow = dowOf(s);
  const diff = (dow - weekStart + 7) % 7;
  return addDays(s, -diff);
}

/** 6 rows × 7 columns for a month grid */
export function monthMatrix(year: number, month: number, weekStart: 0 | 1) {
  const first = ymd(new Date(year, month, 1));
  const start = startOfWeek(first, weekStart);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

export function fmtDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
