"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { CaptureMode } from "@/lib/parse";
import type { TabKey } from "@/lib/types";

export interface CaptureReq {
  mode?: CaptureMode;
  date?: string;
  taskId?: string;
  text?: string;
}
export type BodySub = "train" | "fuel" | "move";
export type PlanSub = "agenda" | "habits";

interface Ui {
  tab: TabKey;
  bodySub: BodySub;
  planSub: PlanSub;
  settingsOpen: boolean;
  capture: CaptureReq | null;
  habit: { id: string | null } | null;
  workout: { id: string | null; date?: string } | null;
  note: { id: string | null; projectId?: string | null } | null;
  toastMsg: string;
  goto: (tab: TabKey, sub?: BodySub | PlanSub) => void;
  setSettingsOpen: (v: boolean) => void;
  openCapture: (r?: CaptureReq) => void;
  closeCapture: () => void;
  openHabit: (id?: string | null) => void;
  closeHabit: () => void;
  openWorkout: (id?: string | null, date?: string) => void;
  closeWorkout: () => void;
  openNote: (id?: string | null, projectId?: string | null) => void;
  closeNote: () => void;
  toast: (m: string) => void;
}

const Ctx = createContext<Ui | null>(null);
export const useUi = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("UiProvider missing");
  return c;
};

export function UiProvider({ startTab, children }: { startTab: TabKey; children: ReactNode }) {
  const [tab, setTab] = useState<TabKey>(startTab);
  const [bodySub, setBodySub] = useState<BodySub>("train");
  const [planSub, setPlanSub] = useState<PlanSub>("agenda");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [capture, setCapture] = useState<CaptureReq | null>(null);
  const [habit, setHabit] = useState<{ id: string | null } | null>(null);
  const [workout, setWorkout] = useState<{ id: string | null; date?: string } | null>(null);
  const [note, setNote] = useState<{ id: string | null; projectId?: string | null } | null>(null);
  const [toastMsg, setToastMsg] = useState("");
  const tm = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((m: string) => {
    setToastMsg(m);
    if (tm.current) clearTimeout(tm.current);
    tm.current = setTimeout(() => setToastMsg(""), 2200);
  }, []);

  const value = useMemo<Ui>(
    () => ({
      tab, bodySub, planSub, settingsOpen, capture, habit, workout, note, toastMsg,
      goto: (t, sub) => {
        setSettingsOpen(false);
        setTab(t);
        if (sub) {
          if (t === "body") setBodySub(sub as BodySub);
          if (t === "plan") setPlanSub(sub as PlanSub);
        }
        window.scrollTo({ top: 0 });
      },
      setSettingsOpen,
      openCapture: (r) => setCapture(r ?? {}),
      closeCapture: () => setCapture(null),
      openHabit: (id) => setHabit({ id: id ?? null }),
      closeHabit: () => setHabit(null),
      openWorkout: (id, date) => setWorkout({ id: id ?? null, date }),
      closeWorkout: () => setWorkout(null),
      openNote: (id, projectId) => setNote({ id: id ?? null, projectId }),
      closeNote: () => setNote(null),
      toast,
    }),
    [tab, bodySub, planSub, settingsOpen, capture, habit, workout, note, toastMsg, toast]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
