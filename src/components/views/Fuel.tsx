"use client";

import { useState } from "react";
import { addDays, fmtDateShort, relativeDay } from "@/lib/date";
import { computeTargets, mealsOn, sumMacros } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { dispToKg, fmtW, kgToDisp, nf, round, wUnit } from "@/lib/units";
import { Photo } from "../inputs";
import { useUi } from "../ui-context";
import { Bar, Btn, Card, Chip, Donut, Empty, Icon, IconBtn, Label, LineChart, NumInput, Ring, Title } from "../ui";
import type { MealType } from "@/lib/types";

const TYPES: MealType[] = ["breakfast", "lunch", "dinner", "snack"];

export default function Fuel() {
  const store = useStore();
  const ui = useUi();
  const { state, today } = store;
  const [day, setDay] = useState(today);
  const [w, setW] = useState(0);
  const u = state.prefs.units;
  const tg = computeTargets(state.profile);
  const meals = mealsOn(state, day);
  const tot = sumMacros(meals);
  const water = state.water[day] ?? 0;
  const left = tg.kcal - tot.kcal;
  const recent = [...state.meals].reverse().filter((m, i, a) => a.findIndex((x) => x.name === m.name) === i).slice(0, 6);
  const weights = state.weights.slice(-12);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <IconBtn icon="chevL" label="Previous day" onClick={() => setDay(addDays(day, -1))} />
        <button onClick={() => setDay(today)} className="text-center">
          <p className="font-serif text-lg">{relativeDay(day)}</p>
          <p className="text-[11px] text-mute">{fmtDateShort(day)}</p>
        </button>
        <IconBtn icon="chevR" label="Next day" onClick={() => setDay(addDays(day, 1))} />
      </div>

      <Card>
        <div className="flex items-center gap-4">
          <Ring value={tot.kcal} max={tg.kcal} size={118} stroke={11} color={tot.kcal > tg.kcal * 1.1 ? "var(--color-gym)" : "var(--color-food)"}>
            <div>
              <p className="font-serif text-2xl leading-none">{nf(Math.abs(left))}</p>
              <p className="mt-1 text-[10px] uppercase tracking-wider text-mute">{left >= 0 ? "kcal left" : "kcal over"}</p>
            </div>
          </Ring>
          <div className="flex-1 space-y-3">
            <Macro label="Protein" v={tot.p} t={tg.protein} color="var(--color-gym)" />
            <Macro label="Carbs" v={tot.c} t={tg.carbs} color="var(--color-task)" />
            <Macro label="Fat" v={tot.f} t={tg.fat} color="var(--color-move)" />
          </div>
        </div>
        <p className="mt-3 text-xs text-mute">Target {nf(tg.kcal)} kcal from your profile · eaten {nf(tot.kcal)}</p>
      </Card>

      <Btn className="w-full" onClick={() => ui.openCapture({ mode: "meal", date: day })}><Icon name="plus" size={17} /> Log a meal — type, speak or photo</Btn>

      {recent.length > 0 && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
          {recent.map((m) => (
            <Chip key={m.id} onClick={() => { store.addMeal({ ...m, date: day, imageIds: [] }); ui.toast(`${m.name} added`); }}>
              + {m.name} · {m.kcal}
            </Chip>
          ))}
        </div>
      )}

      <Card>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-raised" style={{ color: "#6fa3a3" }}><Icon name="drop" /></span>
            <div>
              <p className="font-serif text-xl leading-none">{(water / 1000).toFixed(2)} L</p>
              <p className="mt-1 text-xs text-mute">of {(state.profile.waterGoalMl / 1000).toFixed(1)} L</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Btn small variant="soft" onClick={() => store.addWater(-250, day)}>−</Btn>
            <Btn small variant="soft" onClick={() => store.addWater(250, day)}>+250</Btn>
            <Btn small variant="soft" onClick={() => store.addWater(500, day)}>+500</Btn>
          </div>
        </div>
        <div className="mt-3"><Bar value={water} max={state.profile.waterGoalMl} color="#6fa3a3" /></div>
      </Card>

      <Title>Meals</Title>
      {meals.length === 0 ? (
        <Empty icon="utensils" title="No meals logged" hint="Try: “chicken rice 650 kcal 45 protein 70 carbs 15 fat”" />
      ) : (
        <div className="space-y-4">
          {TYPES.filter((t) => meals.some((m) => m.type === t)).map((t) => (
            <div key={t}>
              <Label className="mb-1.5 ml-1 capitalize">{t} · {nf(meals.filter((m) => m.type === t).reduce((a, m) => a + m.kcal, 0))} kcal</Label>
              <div className="space-y-2">
                {meals.filter((m) => m.type === t).map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3">
                    {m.imageIds[0] && <Photo id={m.imageIds[0]} className="h-14 w-14 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px]">{m.name}</p>
                      <p className="mt-0.5 text-xs text-mute">{m.kcal} kcal · P {m.p} · C {m.c} · F {m.f}</p>
                    </div>
                    <button aria-label="Delete meal" onClick={() => store.deleteMeal(m.id)} className="p-2 text-mute"><Icon name="trash" size={16} /></button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tot.kcal > 0 && (
        <Card className="flex items-center gap-4">
          <Donut size={96} stroke={13} segments={[{ v: tot.p * 4, color: "var(--color-gym)" }, { v: tot.c * 4, color: "var(--color-task)" }, { v: tot.f * 9, color: "var(--color-move)" }]}>
            <span className="text-[10px] uppercase tracking-wider text-mute">split</span>
          </Donut>
          <div className="space-y-1 text-sm">
            {[["Protein", tot.p * 4, "var(--color-gym)"], ["Carbs", tot.c * 4, "var(--color-task)"], ["Fat", tot.f * 9, "var(--color-move)"]].map(([l, v, c]) => (
              <p key={l as string} className="flex items-center gap-2"><i className="h-2 w-2 rounded-full" style={{ background: c as string }} />{l as string} <span className="text-mute">{Math.round(((v as number) / Math.max(1, tot.p * 4 + tot.c * 4 + tot.f * 9)) * 100)}%</span></p>
            ))}
          </div>
        </Card>
      )}

      <Title>Body weight</Title>
      <Card>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <Label>Current</Label>
            <p className="font-serif text-3xl">{fmtW(state.profile.weightKg, u)}</p>
          </div>
          <p className="text-xs text-mute">target {fmtW(state.profile.targetWeightKg, u)}</p>
        </div>
        {weights.length > 1 && <LineChart color="var(--color-food)" data={weights.map((x) => ({ label: fmtDateShort(x.date), v: round(kgToDisp(x.kg, u), 1) }))} goal={round(kgToDisp(state.profile.targetWeightKg, u), 1)} />}
        <div className="mt-3 flex gap-2">
          <NumInput value={w} onChange={setW} placeholder={`Weigh-in (${wUnit(u)})`} />
          <Btn disabled={!w} onClick={() => { store.addWeight(dispToKg(w, u)); setW(0); ui.toast("Weight logged"); }}>Log</Btn>
        </div>
      </Card>
    </div>
  );
}

function Macro({ label, v, t, color }: { label: string; v: number; t: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs">
        <span className="text-mute">{label}</span>
        <span>{Math.round(v)} <span className="text-mute">/ {t} g</span></span>
      </div>
      <Bar value={v} max={t} color={color} />
    </div>
  );
}
