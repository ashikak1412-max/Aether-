import type { Prefs } from "./types";

const LB = 2.20462;
const IN = 0.393701;

export const kgToDisp = (kg: number, u: Prefs["units"]) => (u === "imperial" ? kg * LB : kg);
export const dispToKg = (v: number, u: Prefs["units"]) => (u === "imperial" ? v / LB : v);
export const wUnit = (u: Prefs["units"]) => (u === "imperial" ? "lb" : "kg");
export const fmtW = (kg: number, u: Prefs["units"], d = 1) => `${round(kgToDisp(kg, u), d)} ${wUnit(u)}`;

export const kmToDisp = (km: number, u: Prefs["units"]) => (u === "imperial" ? km * 0.621371 : km);
export const dUnit = (u: Prefs["units"]) => (u === "imperial" ? "mi" : "km");
export const fmtDist = (m: number, u: Prefs["units"]) => `${kmToDisp(m / 1000, u).toFixed(2)} ${dUnit(u)}`;

export const cmToDisp = (cm: number, u: Prefs["units"]) => (u === "imperial" ? cm * IN : cm);
export const dispToCm = (v: number, u: Prefs["units"]) => (u === "imperial" ? v / IN : v);
export const hUnit = (u: Prefs["units"]) => (u === "imperial" ? "in" : "cm");

export function round(n: number, d = 0) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

export function fmtPace(durationSec: number, distanceM: number, u: Prefs["units"]) {
  if (distanceM < 20) return "–";
  const km = kmToDisp(distanceM / 1000, u);
  const secPer = durationSec / km;
  const m = Math.floor(secPer / 60);
  const s = Math.round(secPer % 60);
  return `${m}:${String(s).padStart(2, "0")} /${dUnit(u)}`;
}

export const nf = (n: number) => Math.round(n).toLocaleString("en-US");
