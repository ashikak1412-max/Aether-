"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { ACCENTS, type TabKey } from "@/lib/types";
import AlarmHost from "./AlarmHost";
import Capture from "./Capture";
import { HabitSheet, NoteSheet, WorkoutSheet } from "./sheets";
import Settings from "./Settings";
import { UiProvider, useUi } from "./ui-context";
import { cx, Icon } from "./ui";
import Body from "./views/Body";
import Home from "./views/Home";
import Insights from "./views/Insights";
import Notes from "./views/Notes";
import Plan from "./views/Plan";

const TABS: { key: TabKey; label: string; icon: string }[] = [
  { key: "home", label: "Today", icon: "home" },
  { key: "plan", label: "Plan", icon: "calendar" },
  { key: "body", label: "Body", icon: "dumbbell" },
  { key: "notes", label: "Notes", icon: "notes" },
  { key: "insights", label: "Insights", icon: "chart" },
];

function Theme() {
  const { prefs } = useStore().state;
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.surface = prefs.surface;
    r.dataset.text = prefs.textScale;
    r.dataset.compact = prefs.compact ? "1" : "0";
    r.dataset.reduce = prefs.reduceMotion ? "1" : "0";
    r.style.setProperty("--accent", ACCENTS[prefs.accent].hex);
  }, [prefs]);
  return null;
}

export default function Shell() {
  const { state } = useStore();
  return (
    <UiProvider startTab={state.prefs.startTab}>
      <Theme />
      <ShellInner />
    </UiProvider>
  );
}

function ShellInner() {
  const ui = useUi();
  const { sync } = useStore();
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  return (
    <div className="mx-auto min-h-dvh max-w-xl">
      <header className="safe-top sticky top-0 z-20 bg-bg/85 backdrop-blur-md">
        <div className="flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icons/icon-192.png" alt="" className="h-7 w-7 rounded-lg" />
            <span className="text-[13px] font-medium uppercase tracking-[0.4em]">Aether</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-[11px] text-mute" title={sync.status}>
              <i className={cx("h-1.5 w-1.5 rounded-full", !online ? "bg-task" : sync.status === "synced" ? "bg-habit" : sync.status === "error" ? "bg-heart" : "bg-mute")} />
              {online ? (sync.status === "syncing" ? "syncing" : "online") : "offline"}
            </span>
            <button aria-label="Settings" onClick={() => ui.setSettingsOpen(true)} className="grid h-10 w-10 place-items-center rounded-2xl bg-raised"><Icon name="sliders" size={18} /></button>
          </div>
        </div>
      </header>

      <main className="px-4 pb-40 pt-2">
        {ui.tab === "home" && <Home />}
        {ui.tab === "plan" && <Plan />}
        {ui.tab === "body" && <Body />}
        {ui.tab === "notes" && <Notes />}
        {ui.tab === "insights" && <Insights />}
      </main>

      <button
        aria-label="Quick capture"
        onClick={() => ui.openCapture({})}
        className="safe-fab fixed right-5 z-30 grid h-14 w-14 place-items-center rounded-full bg-accent text-bg shadow-[0_10px_30px_-8px_rgba(0,0,0,.7)] transition active:scale-95"
        style={{ bottom: "calc(5.2rem + env(safe-area-inset-bottom))" }}
      >
        <Icon name="plus" size={26} stroke={2.2} />
      </button>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-xl justify-around px-2 pt-1.5">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => ui.goto(t.key)} className={cx("flex w-16 flex-col items-center gap-1 rounded-2xl py-1.5 text-[10.5px] transition", ui.tab === t.key ? "text-accent" : "text-mute")}>
              <Icon name={t.icon} size={22} stroke={ui.tab === t.key ? 2.1 : 1.7} />
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <Capture />
      <HabitSheet />
      <WorkoutSheet />
      <NoteSheet />
      {ui.settingsOpen && <Settings />}
      <AlarmHost />

      {ui.toastMsg && (
        <div className="anim-rise pointer-events-none fixed inset-x-0 top-0 z-[80] flex justify-center px-4 safe-top">
          <div className="mt-3 rounded-full border border-line bg-raised px-4 py-2 text-sm shadow-xl">{ui.toastMsg}</div>
        </div>
      )}
    </div>
  );
}
