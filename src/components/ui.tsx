"use client";

import { useEffect, type ReactNode } from "react";

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

/* ---------- icons ---------- */
const P: Record<string, ReactNode> = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6" />,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  dumbbell: <path d="M6 8v8M3 10v4M18 8v8M21 10v4M6 12h12" />,
  notes: <path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  sliders: <><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  bell: <path d="M6 17v-6a6 6 0 0112 0v6l2 2H4zM10 21h4" />,
  flame: <path d="M12 3c1 4 5 5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z" />,
  route: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h6a4 4 0 000-8h-4a4 4 0 010-8h6" /></>,
  heart: <path d="M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z" />,
  drop: <path d="M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z" />,
  chevL: <path d="M15 5l-7 7 7 7" />,
  chevR: <path d="M9 5l7 7-7 7" />,
  pin: <path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  repeat: <path d="M4 11V9a3 3 0 013-3h11l-3-3M20 13v2a3 3 0 01-3 3H6l3 3" />,
  steps: <path d="M8 4c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5zM6.5 16h3v2a1.5 1.5 0 01-3 0zM16 8c2 0 3 2 3 5s-1 4-3 4-3-1-3-4 1-5 3-5z" />,
  utensils: <path d="M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  cloud: <path d="M7 18a4 4 0 010-8 5 5 0 019.6-1A4.5 4.5 0 0117 18z" />,
  logout: <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />,
  search: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></>,
  bolt: <path d="M13 3L5 13h6l-1 8 8-10h-6z" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  upload: <path d="M12 16V5M7 9l5-5 5 5M5 20h14" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="1.5" /><path d="M21 16l-5-5-9 9" /></>,
  bluetooth: <path d="M7 7l10 10-5 4V3l5 4L7 17" />,
  pause: <path d="M8 5v14M16 5v14" />,
};

export function Icon({ name, size = 20, className, stroke = 1.8 }: { name: keyof typeof P | string; size?: number; className?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {P[name]}
    </svg>
  );
}

/* ---------- primitives ---------- */
export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={cx("block w-full rounded-3xl border border-line bg-surface p-4 text-left", onClick && "active:scale-[.99] transition-transform", className)}>
      {children}
    </Tag>
  );
}

export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cx("text-[11px] font-medium uppercase tracking-[0.14em] text-mute", className)}>{children}</p>;
}

export function Title({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1">
      <h2 className="font-serif text-lg text-ink">{children}</h2>
      {right}
    </div>
  );
}

export function Btn({
  children, onClick, variant = "primary", className, disabled, type = "button", small,
}: {
  children: ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "soft" | "danger"; className?: string; disabled?: boolean; type?: "button" | "submit"; small?: boolean;
}) {
  const v = {
    primary: "bg-accent text-bg font-semibold",
    ghost: "border border-line text-ink",
    soft: "bg-raised text-ink",
    danger: "bg-heart/15 text-heart",
  }[variant];
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={cx("inline-flex items-center justify-center gap-2 rounded-2xl transition active:scale-[.97] disabled:opacity-40", small ? "px-3 py-2 text-sm" : "px-5 py-3 text-[15px]", v, className)}>
      {children}
    </button>
  );
}

export function IconBtn({ icon, onClick, label, className, active }: { icon: string; onClick?: () => void; label: string; className?: string; active?: boolean }) {
  return (
    <button aria-label={label} onClick={onClick} className={cx("grid h-10 w-10 place-items-center rounded-2xl transition active:scale-95", active ? "bg-accent text-bg" : "bg-raised text-ink", className)}>
      <Icon name={icon} size={18} />
    </button>
  );
}

export function Chip({ children, active, onClick, color, className }: { children: ReactNode; active?: boolean; onClick?: () => void; color?: string; className?: string }) {
  return (
    <button
      onClick={onClick}
      style={active && color ? { background: color, color: "#121110" } : undefined}
      className={cx("shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition", active ? (color ? "border-transparent font-medium" : "border-transparent bg-accent font-medium text-bg") : "border-line text-mute", className)}
    >
      {children}
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="flex rounded-2xl border border-line bg-surface p-1">
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cx("flex-1 rounded-xl py-2 text-sm transition", value === o.value ? "bg-raised text-ink" : "text-mute")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cx("relative h-7 w-12 shrink-0 rounded-full transition", on ? "bg-accent" : "bg-raised border border-line")}>
      <span className={cx("absolute top-0.5 h-6 w-6 rounded-full transition-all", on ? "left-[22px] bg-bg" : "left-0.5 bg-mute")} />
    </button>
  );
}

export const inputCls = "w-full rounded-2xl border border-line bg-raised px-4 py-3 text-ink placeholder:text-mute/70 outline-none focus:border-accent/70";

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block", className)}>
      <Label className="mb-1.5 ml-1">{label}</Label>
      {children}
    </label>
  );
}

export function NumInput({ value, onChange, className, placeholder, step = "any" }: { value: number | ""; onChange: (v: number) => void; className?: string; placeholder?: string; step?: string }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      step={step}
      value={value === 0 ? "" : value}
      placeholder={placeholder ?? "0"}
      onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))}
      className={cx(inputCls, className)}
    />
  );
}

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", k);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="anim-fade absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="anim-sheet relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[2rem] border border-b-0 border-line bg-surface">
        <div className="flex items-center justify-between px-5 pb-2 pt-4">
          <div className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
          <h3 className="font-serif text-xl">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-raised text-mute">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-5 pt-2">{children}</div>
        {footer && <div className="safe-bottom border-t border-line bg-surface px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function Empty({ icon, title, hint }: { icon: string; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-8 text-center">
      <div className="mb-2 grid h-11 w-11 place-items-center rounded-2xl bg-raised text-mute"><Icon name={icon} /></div>
      <p className="text-sm text-ink">{title}</p>
      {hint && <p className="mt-1 text-xs text-mute">{hint}</p>}
    </div>
  );
}

export function Bar({ value, max, color, height = 6 }: { value: number; max: number; color: string; height?: number }) {
  const f = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="w-full overflow-hidden rounded-full bg-raised" style={{ height }}>
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${f * 100}%`, background: color }} />
    </div>
  );
}

/* ---------- charts ---------- */
export function Ring({ value, max, size = 96, stroke = 9, color, children }: { value: number; max: number; size?: number; stroke?: number; color: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const f = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--raised)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} style={{ transition: "stroke-dashoffset .7s ease" }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Concentric({ rings, size = 190, children }: { rings: { frac: number; color: string }[]; size?: number; children?: ReactNode }) {
  const stroke = Math.max(8, size / 17);
  const gap = 5;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {rings.map((r, i) => {
          const rad = size / 2 - stroke / 2 - i * (stroke + gap);
          const c = 2 * Math.PI * rad;
          return (
            <g key={i}>
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke="var(--raised)" strokeWidth={stroke} />
              <circle cx={size / 2} cy={size / 2} r={rad} fill="none" stroke={r.color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, Math.max(0.0, r.frac)))} style={{ transition: "stroke-dashoffset .8s ease" }} opacity={r.frac > 0 ? 1 : 0.25} />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Donut({ segments, size = 120, stroke = 16, children }: { segments: { v: number; color: string }[]; size?: number; stroke?: number; children?: ReactNode }) {
  const total = segments.reduce((a, s) => a + s.v, 0);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let off = 0;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--raised)" strokeWidth={stroke} />
        {total > 0 &&
          segments.map((s, i) => {
            const len = (s.v / total) * c;
            const el = <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={stroke} strokeDasharray={`${Math.max(0, len - 3)} ${c}`} strokeDashoffset={-off} strokeLinecap="round" />;
            off += len;
            return el;
          })}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const W = 320;

export function LineChart({ data, color, height = 120, goal, fmt = (n: number) => String(Math.round(n)), area = true, labelEvery }: {
  data: { label: string; v: number | null }[]; color: string; height?: number; goal?: number; fmt?: (n: number) => string; area?: boolean; labelEvery?: number;
}) {
  const vals = data.map((d) => d.v).filter((v): v is number => v !== null);
  if (vals.length === 0) return <div className="grid place-items-center text-xs text-mute" style={{ height }}>No data yet</div>;
  let min = Math.min(...vals, ...(goal !== undefined ? [goal] : []));
  let max = Math.max(...vals, ...(goal !== undefined ? [goal] : []));
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15;
  min -= pad; max += pad;
  const px = 8, py = 10;
  const x = (i: number) => px + (data.length === 1 ? (W - 2 * px) / 2 : (i * (W - 2 * px)) / (data.length - 1));
  const y = (v: number) => py + (1 - (v - min) / (max - min)) * (height - 2 * py);
  let d = "";
  let started = false;
  data.forEach((p, i) => {
    if (p.v === null) { started = false; return; }
    d += `${started ? "L" : "M"}${x(i).toFixed(1)} ${y(p.v).toFixed(1)} `;
    started = true;
  });
  const firstI = data.findIndex((p) => p.v !== null);
  const lastI = data.length - 1 - [...data].reverse().findIndex((p) => p.v !== null);
  const areaD = `${d} L${x(lastI)} ${height - py} L${x(firstI)} ${height - py} Z`;
  const every = labelEvery ?? Math.ceil(data.length / 4);
  const gid = `g${color.replace(/[^a-z0-9]/gi, "")}${height}`;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity=".28" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {goal !== undefined && <line x1={px} x2={W - px} y1={y(goal)} y2={y(goal)} stroke="var(--mute)" strokeDasharray="3 4" strokeOpacity=".6" />}
        {area && vals.length > 1 && <path d={areaD} fill={`url(#${gid})`} />}
        <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        {data.length <= 40 && data.map((p, i) => p.v !== null && <circle key={i} cx={x(i)} cy={y(p.v)} r={i === lastI ? 4 : 2.2} fill={i === lastI ? color : "var(--surface)"} stroke={color} strokeWidth="1.5" />)}
      </svg>
      <div className="mt-1 flex justify-between px-1 text-[10px] text-mute">
        {data.map((p, i) => (i % every === 0 || i === data.length - 1 ? <span key={i}>{p.label}</span> : <span key={i} className="invisible w-0 overflow-hidden">.</span>))}
      </div>
      <p className="sr-only">Latest {fmt(vals[vals.length - 1])}</p>
    </div>
  );
}

export function BarChart({ data, color, height = 120, goal, labelEvery }: { data: { label: string; v: number; color?: string }[]; color: string; height?: number; goal?: number; labelEvery?: number }) {
  const max = Math.max(1, ...data.map((d) => d.v), goal ?? 0) * 1.1;
  const py = 8;
  const bw = (W - 16) / data.length;
  const every = labelEvery ?? Math.ceil(data.length / 7);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} className="w-full" role="img">
        {data.map((d, i) => {
          const h = (d.v / max) * (height - 2 * py);
          const w = Math.max(3, bw * 0.62);
          return <rect key={i} x={8 + i * bw + (bw - w) / 2} y={height - py - h} width={w} height={Math.max(d.v > 0 ? 2 : 0, h)} rx={Math.min(5, w / 2)} fill={d.color ?? color} opacity={i === data.length - 1 ? 1 : 0.72} />;
        })}
        {goal !== undefined && <line x1="4" x2={W - 4} y1={height - py - (goal / max) * (height - 2 * py)} y2={height - py - (goal / max) * (height - 2 * py)} stroke="var(--ink)" strokeOpacity=".45" strokeDasharray="3 4" />}
      </svg>
      <div className="mt-1 flex px-1 text-[10px] text-mute">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center">{i % every === 0 ? d.label : ""}</span>
        ))}
      </div>
    </div>
  );
}

export function Heatmap({ cells, color, cols = 7 }: { cells: { v: number; label?: string }[]; color: string; cols?: number }) {
  // cells arranged column-major: each group of `cols` = one week column
  const weeks: { v: number; label?: string }[][] = [];
  for (let i = 0; i < cells.length; i += cols) weeks.push(cells.slice(i, i + cols));
  return (
    <div className="flex justify-between gap-1">
      {weeks.map((w, i) => (
        <div key={i} className="flex flex-1 flex-col gap-1">
          {w.map((c, j) => (
            <div key={j} title={c.label} className="aspect-square w-full rounded-[5px]" style={{ background: c.v < 0 ? "transparent" : c.v === 0 ? "var(--raised)" : color, opacity: c.v <= 0 ? 1 : 0.25 + c.v * 0.75 }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function Delta({ value, suffix = "%", invert }: { value: number; suffix?: string; invert?: boolean }) {
  if (!isFinite(value) || Math.abs(value) < 0.5) return <span className="text-xs text-mute">—</span>;
  const up = value > 0;
  const good = invert ? !up : up;
  return (
    <span className={cx("text-xs font-medium", good ? "text-habit" : "text-gym")}>
      {up ? "▲" : "▼"} {Math.abs(Math.round(value))}{suffix}
    </span>
  );
}
