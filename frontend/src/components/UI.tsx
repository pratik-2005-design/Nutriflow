import type { ReactNode } from "react";
import { Sunrise, Salad, Apple, MoonStar } from "lucide-react";

const AVATAR_TONES = [
  "linear-gradient(135deg,#059669,#0f766e)",
  "linear-gradient(135deg,#2563eb,#4f46e5)",
  "linear-gradient(135deg,#d97706,#ea580c)",
  "linear-gradient(135deg,#7c3aed,#9333ea)",
  "linear-gradient(135deg,#0891b2,#0284c7)",
  "linear-gradient(135deg,#be123c,#e11d48)",
];

function toneForName(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++)
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

export function Avatar({
  name,
  size = "md",
  status,
  className = "",
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  status?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`nf-avatar nf-avatar-${size} ${className}`}
      style={{ background: toneForName(name) }}
      aria-hidden="true"
    >
      {initials(name)}
      {status && <span className="nf-avatar-dot" />}
    </span>
  );
}

export function Badge({
  children,
  tone = "green",
  className = "",
}: {
  children: ReactNode;
  tone?: "green" | "blue" | "amber" | "violet" | "rose" | "slate";
  className?: string;
}) {
  return (
    <span className={`nf-badge nf-badge-${tone} ${className}`}>{children}</span>
  );
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "green",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon: ReactNode;
  tone?: "green" | "blue" | "violet" | "amber";
}) {
  return (
    <article className={`nf-stat nf-stat-${tone}`}>
      <div className="nf-stat-icon">{icon}</div>
      <div className="nf-stat-body">
        <small>{label}</small>
        <strong>{value}</strong>
        {sub && <span className="nf-stat-sub">{sub}</span>}
      </div>
    </article>
  );
}

export function EmptyState({
  title,
  description,
  image = "/images/meals-empty.svg",
  action,
}: {
  title: string;
  description: string;
  image?: string;
  action?: ReactNode;
}) {
  return (
    <div className="nf-empty">
      <img src={image} alt="" aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </div>
  );
}

export function MacroPill({
  label,
  value,
  tone,
}: {
  label: string;
  value: ReactNode;
  tone: "green" | "blue" | "amber" | "slate";
}) {
  return (
    <span className={`nf-macro-pill nf-macro-pill-${tone}`}>
      <span className="nf-macro-dot" />
      <span className="nf-macro-label">{label}</span>
      <b>{value}</b>
    </span>
  );
}

export function MealSlotIcon({ slot }: { slot: string }) {
  const key = slot.toLowerCase();
  const Icon =
    key === "breakfast"
      ? Sunrise
      : key === "lunch"
        ? Salad
        : key === "snacks"
          ? Apple
          : MoonStar;
  return (
    <span className={`nf-slot-icon nf-slot-${key}`} aria-hidden="true">
      <Icon />
    </span>
  );
}

export function HydrationMeter({
  current = 0,
  target = 2000,
}: {
  current?: number;
  target?: number | null;
}) {
  const goal = target && target > 0 ? target : 2000;
  const pct = Math.min(100, Math.round((current / goal) * 100));
  return (
    <div className="nf-hydration">
      <div className="nf-hydration-head">
        <span>
          <strong>{current.toLocaleString()}</strong> ml
        </span>
        <span className="nf-hydration-pct">{pct}% of goal</span>
      </div>
      <div className="nf-hydration-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="nf-hydration-fill" style={{ width: pct + "%" }} />
      </div>
      <small>Daily goal · {target ? target.toLocaleString() + " ml" : "—"}</small>
    </div>
  );
}
