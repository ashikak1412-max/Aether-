"use client";

import { useUi } from "../ui-context";
import { Segmented } from "../ui";
import Fuel from "./Fuel";
import Move from "./Move";
import Train from "./Train";

export default function Body() {
  const ui = useUi();
  return (
    <div className="anim-rise space-y-4">
      <div className="px-1 pt-1">
        <p className="text-[11px] uppercase tracking-[0.2em] text-mute">Gym · nutrition · movement</p>
        <h1 className="mt-1 font-serif text-3xl">Body</h1>
      </div>
      <Segmented
        value={ui.bodySub}
        onChange={(v) => ui.goto("body", v)}
        options={[{ value: "train", label: "Train" }, { value: "fuel", label: "Fuel" }, { value: "move", label: "Move" }]}
      />
      {ui.bodySub === "train" && <Train />}
      {ui.bodySub === "fuel" && <Fuel />}
      {ui.bodySub === "move" && <Move />}
    </div>
  );
}
