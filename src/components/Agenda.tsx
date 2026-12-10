"use client";

import { fmtTime } from "@/lib/date";
import type { AgendaItem } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { useUi } from "./ui-context";
import { cx, Icon } from "./ui";

const COLORS = { task: "var(--color-task)", habit: "var(--color-habit)", workout: "var(--color-gym)", run: "var(--color-move)" } as const;

export function AgendaList({ items, date }: { items: AgendaItem[]; date: string }) {
  const { state, toggleTask, toggleHabit } = useStore();
  const ui = useUi();
  const clock24 = state.prefs.clock24;
  return (
    <ul className="space-y-2">
      {items.map((it) => {
        const color = it.quit && it.kind === "habit" ? "var(--color-gym)" : COLORS[it.kind];
        const toggleable = it.kind === "task" || it.kind === "habit";
        return (
          <li key={it.key} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-3">
            <button
              aria-label={it.done ? "Mark as not done" : "Mark as done"}
              disabled={!toggleable}
              onClick={() => {
                if (state.prefs.haptics && navigator.vibrate) navigator.vibrate(12);
                it.kind === "task" ? toggleTask(it.id, date) : toggleHabit(it.id, date);
              }}
              className={cx("grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition", it.done ? "border-transparent text-bg" : "text-transparent")}
              style={{ borderColor: it.done ? undefined : color, background: it.done ? color : "transparent" }}
            >
              <Icon name="check" size={15} stroke={2.6} />
            </button>
            <button
              className="min-w-0 flex-1 text-left"
              onClick={() => {
                if (it.kind === "task") ui.openCapture({ taskId: it.id });
                else if (it.kind === "habit") ui.openHabit(it.id);
                else if (it.kind === "workout") ui.openWorkout(it.id);
                else ui.goto("body", "move");
              }}
            >
              <p className={cx("truncate text-[15px]", it.done && toggleable && "text-mute line-through decoration-mute/50")}>
                {it.emoji && <span className="mr-1.5">{it.emoji}</span>}
                {it.title}
              </p>
              {(it.sub || it.time) && (
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-mute">
                  {it.time && (
                    <span className="inline-flex items-center gap-1" style={{ color }}>
                      <Icon name={it.alarm ? "bell" : "clock"} size={12} /> {fmtTime(it.time, clock24)}
                    </span>
                  )}
                  {it.sub && <span>{it.sub}</span>}
                </p>
              )}
            </button>
            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: color, opacity: 0.55 }} />
          </li>
        );
      })}
    </ul>
  );
}
