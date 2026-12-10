"use client";

import { useState } from "react";
import { fmtDateShort, ymd } from "@/lib/date";
import { useStore } from "@/lib/store";
import { Photo } from "../inputs";
import { useUi } from "../ui-context";
import { Btn, Card, Chip, Empty, Icon, inputCls } from "../ui";

export default function Notes() {
  const { state, deleteProject } = useStore();
  const ui = useUi();
  const [proj, setProj] = useState<string>("all");
  const [q, setQ] = useState("");
  const project = state.projects.find((p) => p.id === proj);
  const list = state.notes
    .filter((n) => (proj === "all" ? true : proj === "none" ? !n.projectId : n.projectId === proj))
    .filter((n) => !q || (n.title + " " + n.body).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

  return (
    <div className="anim-rise space-y-4">
      <div className="flex items-end justify-between px-1 pt-1">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-mute">Projects · ideas · logs</p>
          <h1 className="mt-1 font-serif text-3xl">Notes</h1>
        </div>
        <Btn small onClick={() => ui.openNote(null, proj !== "all" && proj !== "none" ? proj : null)}><Icon name="plus" size={15} /> New</Btn>
      </div>

      <div className="relative">
        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-mute"><Icon name="search" size={17} /></span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes" className={inputCls + " pl-11"} />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
        <Chip active={proj === "all"} onClick={() => setProj("all")}>All · {state.notes.length}</Chip>
        {state.projects.map((p) => (
          <Chip key={p.id} active={proj === p.id} color={p.color} onClick={() => setProj(p.id)}>
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: proj === p.id ? "#121110" : p.color }} />{p.name}
          </Chip>
        ))}
        <Chip active={proj === "none"} onClick={() => setProj("none")}>Unsorted</Chip>
      </div>

      {project && (
        <div className="flex items-center justify-between rounded-2xl bg-raised px-4 py-2.5 text-sm">
          <span style={{ color: project.color }}>{project.name}</span>
          <button className="text-xs text-mute" onClick={() => { if (confirm(`Remove project “${project.name}”? Notes are kept.`)) { deleteProject(project.id); setProj("all"); } }}>Remove project</button>
        </div>
      )}

      {list.length === 0 ? (
        <Empty icon="notes" title={q ? "No matches" : "No notes yet"} hint="Capture ideas by typing, dictating or photographing a whiteboard." />
      ) : (
        <div className="space-y-3">
          {list.map((n) => {
            const p = state.projects.find((x) => x.id === n.projectId);
            return (
              <Card key={n.id} onClick={() => ui.openNote(n.id)}>
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {n.pinned && <span className="text-accent"><Icon name="pin" size={14} /></span>}
                      <p className="truncate font-serif text-lg">{n.title}</p>
                    </div>
                    {n.body && <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-mute">{n.body}</p>}
                    <p className="mt-2 flex items-center gap-2 text-[11px] text-mute">
                      {p && <span className="flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />{p.name}</span>}
                      <span>{fmtDateShort(ymd(new Date(n.updatedAt)))}</span>
                      {n.imageIds.length > 0 && <span className="flex items-center gap-1"><Icon name="image" size={12} />{n.imageIds.length}</span>}
                    </p>
                  </div>
                  {n.imageIds[0] && <Photo id={n.imageIds[0]} className="h-16 w-16 shrink-0" />}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
