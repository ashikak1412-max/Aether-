"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { SESSION_KEY } from "@/lib/auth";
import { computeTargets } from "@/lib/selectors";
import { normalize, useStore } from "@/lib/store";
import { ACCENTS, emptyState, type AccentKey, type Activity, type Goal, type Prefs, type SurfaceKey, type TabKey } from "@/lib/types";
import { cmToDisp, dispToCm, dispToKg, hUnit, kgToDisp, nf, round, wUnit } from "@/lib/units";
import { useTestAlarm } from "./AlarmHost";
import { useSensors } from "./sensors";
import { useUi } from "./ui-context";
import { Btn, Card, Chip, cx, Field, Icon, inputCls, Label, NumInput, Toggle } from "./ui";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
declare global {
  interface Window {
    __aetherInstall?: InstallEvent | null;
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="mt-6 px-1 font-serif text-lg">{title}</h2>
      <Card className="space-y-4">{children}</Card>
    </section>
  );
}

function Row({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <p className="text-[15px]">{title}</p>
        {hint && <p className="text-xs text-mute">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export default function Settings() {
  const ui = useUi();
  const store = useStore();
  const sens = useSensors();
  const testAlarm = useTestAlarm();
  const { state, sync } = store;
  const { profile: p, prefs } = state;
  const u = prefs.units;
  const tg = computeTargets(p);
  const [weightDraft, setWeightDraft] = useState(round(kgToDisp(p.weightKg, u), 1));
  const [notif, setNotif] = useState<string>(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  const [msg, setMsg] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const [canInstall, setCanInstall] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    setCanInstall(!!window.__aetherInstall);
    setInstalled(window.matchMedia("(display-mode: standalone)").matches);
  }, []);

  const setPref = <K extends keyof Prefs>(k: K, v: Prefs[K]) => store.setPrefs({ [k]: v } as Partial<Prefs>);

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `aether-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importData = async (f: File | undefined) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!j || typeof j !== "object" || !("profile" in j)) throw new Error("bad");
      store.replaceAll(normalize(j, store.username));
      setMsg("Backup imported.");
    } catch {
      setMsg("That file isn't a valid AETHER backup.");
    }
  };

  const syncLabel = {
    idle: "Not synced yet",
    syncing: "Syncing…",
    synced: sync.last ? `Backed up ${new Date(sync.last).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Backed up",
    offline: "Offline — will sync when you're back online",
    newer: "Cloud has newer data from another device",
    error: "Sync failed — try again",
  }[sync.status];

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-bg anim-fade">
      <div className="mx-auto max-w-xl px-4 pb-24 safe-top">
        <div className="sticky top-0 z-10 -mx-4 flex items-center gap-3 bg-bg/90 px-4 py-4 backdrop-blur">
          <button aria-label="Back" onClick={() => ui.setSettingsOpen(false)} className="grid h-10 w-10 place-items-center rounded-2xl bg-raised"><Icon name="chevL" size={18} /></button>
          <h1 className="font-serif text-2xl">Settings</h1>
        </div>

        <Section title="Your body & goals">
          <Field label="Name"><input value={p.name} onChange={(e) => store.setProfile({ name: e.target.value })} className={inputCls} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Height (${hUnit(u)})`}><NumInput value={round(cmToDisp(p.heightCm, u), 1)} onChange={(v) => store.setProfile({ heightCm: dispToCm(v, u) })} /></Field>
            <Field label={`Weight (${wUnit(u)})`}>
              <NumInput value={weightDraft} onChange={setWeightDraft} />
            </Field>
            <Field label={`Target weight (${wUnit(u)})`}><NumInput value={round(kgToDisp(p.targetWeightKg, u), 1)} onChange={(v) => store.setProfile({ targetWeightKg: dispToKg(v, u) })} /></Field>
            <Field label="Age"><NumInput value={p.age} onChange={(v) => store.setProfile({ age: v })} step="1" /></Field>
          </div>
          {round(dispToKg(weightDraft, u), 1) !== round(p.weightKg, 1) && weightDraft > 0 && (
            <Btn small onClick={() => { store.addWeight(dispToKg(weightDraft, u)); setMsg("Weight saved to your history."); }}>Save weight</Btn>
          )}
          <Field label="Sex (for calorie maths)">
            <div className="flex gap-2">
              {(["male", "female", "other"] as const).map((s) => <Chip key={s} active={p.sex === s} onClick={() => store.setProfile({ sex: s })} className="capitalize">{s}</Chip>)}
            </div>
          </Field>
          <Field label="Goal">
            <div className="flex gap-2">
              {([["lose", "Lose fat"], ["maintain", "Maintain"], ["gain", "Build muscle"]] as [Goal, string][]).map(([k, l]) => <Chip key={k} active={p.goal === k} onClick={() => store.setProfile({ goal: k })}>{l}</Chip>)}
            </div>
          </Field>
          <Field label="Activity level">
            <select value={p.activity} onChange={(e) => store.setProfile({ activity: e.target.value as Activity })} className={inputCls}>
              <option value="low">Low — desk job, little exercise</option>
              <option value="light">Light — 1–3 workouts a week</option>
              <option value="moderate">Moderate — 3–5 workouts a week</option>
              <option value="high">High — daily hard training</option>
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Daily steps goal"><NumInput value={p.stepGoal} onChange={(v) => store.setProfile({ stepGoal: v || 10000 })} step="500" /></Field>
            <Field label="Water goal (ml)"><NumInput value={p.waterGoalMl} onChange={(v) => store.setProfile({ waterGoalMl: v || 2500 })} step="250" /></Field>
          </div>
          <Field label="Calorie target override (0 = automatic)"><NumInput value={p.kcalOverride} onChange={(v) => store.setProfile({ kcalOverride: v })} step="50" /></Field>
          <div className="rounded-2xl bg-raised p-4 text-sm">
            <Label className="mb-2">Your daily targets</Label>
            <p className="font-serif text-2xl">{nf(tg.kcal)} <span className="text-base text-mute">kcal</span></p>
            <p className="mt-1 text-mute">Protein {tg.protein} g · Carbs {tg.carbs} g · Fat {tg.fat} g</p>
            <p className="mt-2 text-xs text-mute">BMR {nf(tg.bmr)} · maintenance {nf(tg.tdee)} kcal (Mifflin-St Jeor).</p>
          </div>
        </Section>

        <Section title="Appearance">
          <div>
            <Label className="mb-2">Accent colour</Label>
            <div className="flex flex-wrap gap-3">
              {(Object.keys(ACCENTS) as AccentKey[]).map((k) => (
                <button key={k} aria-label={ACCENTS[k].label} onClick={() => setPref("accent", k)} className={cx("grid h-11 w-11 place-items-center rounded-full border-2", prefs.accent === k ? "border-ink" : "border-transparent")} style={{ background: ACCENTS[k].hex }}>
                  {prefs.accent === k && <Icon name="check" size={16} className="text-bg" stroke={3} />}
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label className="mb-2">Surface</Label>
            <div className="flex gap-2">
              {([["charcoal", "Charcoal"], ["espresso", "Espresso"], ["midnight", "Midnight"]] as [SurfaceKey, string][]).map(([k, l]) => <Chip key={k} active={prefs.surface === k} onClick={() => setPref("surface", k)}>{l}</Chip>)}
            </div>
          </div>
          <div>
            <Label className="mb-2">Text size</Label>
            <div className="flex gap-2">
              {([["sm", "Small"], ["md", "Medium"], ["lg", "Large"]] as const).map(([k, l]) => <Chip key={k} active={prefs.textScale === k} onClick={() => setPref("textScale", k)}>{l}</Chip>)}
            </div>
          </div>
          <Row title="Compact layout" hint="Tighter cards, more on screen"><Toggle on={prefs.compact} onChange={(v) => setPref("compact", v)} /></Row>
          <Row title="Reduce motion"><Toggle on={prefs.reduceMotion} onChange={(v) => setPref("reduceMotion", v)} /></Row>
          <div>
            <Label className="mb-2">Opens on</Label>
            <div className="flex flex-wrap gap-2">
              {([["home", "Home"], ["plan", "Plan"], ["body", "Body"], ["notes", "Notes"], ["insights", "Insights"]] as [TabKey, string][]).map(([k, l]) => <Chip key={k} active={prefs.startTab === k} onClick={() => setPref("startTab", k)}>{l}</Chip>)}
            </div>
          </div>
        </Section>

        <Section title="Units & time">
          <div className="flex gap-2">
            <Chip active={u === "metric"} onClick={() => { setPref("units", "metric"); setWeightDraft(round(p.weightKg, 1)); }}>Metric · kg, km, cm</Chip>
            <Chip active={u === "imperial"} onClick={() => { setPref("units", "imperial"); setWeightDraft(round(kgToDisp(p.weightKg, "imperial"), 1)); }}>Imperial · lb, mi, in</Chip>
          </div>
          <Row title="24-hour clock"><Toggle on={prefs.clock24} onChange={(v) => setPref("clock24", v)} /></Row>
          <Row title="Week starts on Monday"><Toggle on={prefs.weekStart === 1} onChange={(v) => setPref("weekStart", v ? 1 : 0)} /></Row>
        </Section>

        <Section title="Alarms & feedback">
          <Row title="Alarm sound"><Toggle on={prefs.sound} onChange={(v) => setPref("sound", v)} /></Row>
          <Row title="Vibration & haptics"><Toggle on={prefs.haptics} onChange={(v) => setPref("haptics", v)} /></Row>
          <Row title="Notifications" hint={notif === "granted" ? "Enabled — alarms also appear as notifications" : notif === "denied" ? "Blocked in browser settings" : notif === "unsupported" ? "Not supported here" : "Lets alarms reach you when AETHER is in the background"}>
            {notif === "default" ? <Btn small onClick={async () => setNotif(await Notification.requestPermission())}>Enable</Btn> : <span className="text-xs text-mute">{notif}</span>}
          </Row>
          <Btn variant="soft" className="w-full" onClick={testAlarm}><Icon name="bell" size={16} /> Test alarm</Btn>
          <p className="text-xs text-mute">Alarms ring while AETHER is open or running in the background of your phone. Keep the app installed and notifications on for the most reliable reminders.</p>
        </Section>

        <Section title="Sensors">
          <Row title="Automatic step counting" hint="Phone motion sensor, while the app is open">
            <Toggle on={prefs.autoSteps} onChange={async (v) => { const m = await sens.setAutoSteps(v); if (m) setMsg(m); }} />
          </Row>
          <Row title="Heart-rate device" hint={sens.hr.connected ? `Connected: ${sens.hr.device}` : "Bluetooth strap or watch"}>
            {sens.hr.connected ? <Btn small variant="soft" onClick={sens.hr.disconnect}>Disconnect</Btn> : <Btn small onClick={sens.hr.connect}>Pair</Btn>}
          </Row>
        </Section>

        <Section title="Data, backup & install">
          <Row title={`Account · ${store.username}`} hint={syncLabel}>
            <Btn small variant="soft" onClick={() => store.syncNow()}>Sync now</Btn>
          </Row>
          <Row title="Automatic cloud backup" hint="Everything works offline; this just saves a copy when online"><Toggle on={prefs.autoSync} onChange={(v) => setPref("autoSync", v)} /></Row>
          {sync.status === "newer" && (
            <div className="flex gap-2">
              <Btn small variant="soft" onClick={async () => setMsg((await store.restoreFromCloud()) ? "Restored from cloud." : "Couldn't restore.")}>Use cloud version</Btn>
              <Btn small variant="ghost" onClick={() => store.syncNow(true)}>Overwrite cloud</Btn>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <Btn variant="soft" onClick={exportData}><Icon name="download" size={16} /> Export</Btn>
            <Btn variant="soft" onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} /> Import</Btn>
            <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { void importData(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
          <p className="text-xs text-mute">Photos stay on this device only; all other data is backed up.</p>
          {installed ? (
            <p className="text-sm text-habit">✓ Running as an installed app</p>
          ) : canInstall ? (
            <Btn className="w-full" onClick={async () => { const e = window.__aetherInstall; if (e) { await e.prompt(); window.__aetherInstall = null; setCanInstall(false); } }}>Install AETHER on this device</Btn>
          ) : (
            <p className="text-xs text-mute">To install: in Chrome use ⋮ → “Install app”; in Safari use Share → “Add to Home Screen”. AETHER then opens full-screen and works offline.</p>
          )}
        </Section>

        <Section title="Account">
          <Btn variant="soft" className="w-full" onClick={() => { localStorage.removeItem(SESSION_KEY); location.reload(); }}><Icon name="logout" size={16} /> Sign out</Btn>
          <Btn variant="danger" className="w-full" onClick={() => { if (confirm("Erase ALL your AETHER data on this device? This can't be undone.")) { store.replaceAll(emptyState(store.username)); setMsg("All data erased."); } }}>Erase all data</Btn>
        </Section>

        {msg && <p className="mt-4 text-center text-sm text-accent">{msg}</p>}
        <p className="mt-8 text-center text-[11px] uppercase tracking-[0.3em] text-mute">AETHER · you don&apos;t wake up to be average</p>
      </div>
    </div>
  );
}
