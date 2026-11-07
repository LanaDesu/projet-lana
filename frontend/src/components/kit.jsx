import { HelpCircle } from "lucide-react";

export const Panel = ({ className = "", children, ...p }) => <div className={`panel p-5 ${className}`} {...p}>{children}</div>;

export const Section = ({ title, right, children, className = "", testid }) => (
  <Panel className={`panel-accent ${className}`} data-testid={testid}>
    <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {right}
    </div>
    {children}
  </Panel>
);

export const fmt = (n) => (n == null || Number.isNaN(n) ? "—" : Math.round(n).toLocaleString("fr-FR"));
export const pct = (x) => `${Math.round((x || 0) * 100)} %`;

export const Bar = ({ value, testid }) => (
  <div className="bar" data-testid={testid}><div style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} /></div>
);

export function Gauge({ value, size = 92, label, sub, testid }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r, v = Math.min(1, Math.max(0, value || 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} data-testid={testid}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--line)" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--accent)" strokeWidth="6" fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: "stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)" }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-lg font-bold">{label ?? pct(v)}</span>
        {sub && <span className="text-[10px] muted">{sub}</span>}
      </div>
    </div>
  );
}

export const Field = ({ label, children, hint }) => (
  <label className="flex flex-col gap-1.5 min-w-0">
    <span className="label">{label}</span>
    {children}
    {hint && <span className="text-[11px] muted">{hint}</span>}
  </label>
);

export const NumInput = ({ value, onChange, testid, min = 0, max, int = true, ...p }) => (
  <input type="number" min={min} max={max} step={int ? 1 : "any"} className="inp font-mono" value={value ?? 0} data-testid={testid}
    onChange={(e) => {
      let v = e.target.value === "" ? 0 : Number(e.target.value);
      if (Number.isNaN(v)) return;
      if (int) v = Math.round(v);
      if (min != null) v = Math.max(min, v);
      if (max != null) v = Math.min(max, v);
      onChange(v);
    }} {...p} />
);

export const Empty = ({ children, testid }) => (
  <div className="text-sm muted border border-dashed rounded-xl p-6 text-center" style={{ borderColor: "var(--line)" }} data-testid={testid}>{children}</div>
);

export const Tip = ({ text }) => (
  <span title={text} className="inline-flex align-middle cursor-help muted"><HelpCircle size={13} /></span>
);

export const Avatar = ({ name, element, size = 44 }) => {
  const init = (name || "?").split(/\s|\(/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <div className="rounded-xl flex items-center justify-center font-display font-bold shrink-0 skew"
      style={{ width: size, height: size, background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 35%, transparent), color-mix(in srgb, var(--accent2) 20%, transparent))", border: "1px solid color-mix(in srgb, var(--accent) 40%, transparent)", fontSize: size / 3 }}
      title={element}>{init}</div>
  );
};
