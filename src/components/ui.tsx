import type { ReactNode } from "react";
import { toDev, urgency, TONE_CHIP, statusOf, type Requisition } from "@/lib/format";

/** System mark — hand-drawn scales-of-justice inside a ruled seal. */
export function Emblem({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" fill="none">
      <circle cx="32" cy="32" r="30" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="32" cy="32" r="26" stroke="currentColor" strokeWidth="0.8" strokeDasharray="2 3.5" />
      <path d="M32 15.5v33" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M17.5 23.5h29" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="32" cy="20.5" r="2.4" fill="currentColor" />
      <path
        d="M17.5 23.5 12.6 33.4a6.1 6.1 0 0 0 9.8 0Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M46.5 23.5 41.6 33.4a6.1 6.1 0 0 0 9.8 0Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M24 48.5h16" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M27.5 43.5h9l3 5h-15Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  );
}

/** Punched docket rail that runs down the left edge of every dashboard. */
export function DocketRail({ label, accent = "navy" }: { label: string; accent?: "navy" | "khaki" }) {
  const line = accent === "navy" ? "bg-navy" : "bg-khaki";
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-y-0 left-0 z-30 hidden w-11 flex-col items-center justify-between border-r border-dashed border-rule bg-[#E7DFCF] py-6 lg:flex"
    >
      <div className="flex flex-col items-center gap-5 pt-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-3.5 w-3.5 rounded-full border border-rule bg-[#D6CCB6] shadow-[inset_0_1px_2px_rgba(0,0,0,.25)]"
          />
        ))}
      </div>
      <span
        className={`text-[10px] font-semibold uppercase tracking-[0.32em] ${line} whitespace-nowrap`}
        style={{ writingMode: "vertical-rl", textOrientation: "mixed" }}
      >
        {label}
      </span>
      <div className="flex flex-col items-center gap-5 pb-2">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-3.5 w-3.5 rounded-full border border-rule bg-[#D6CCB6] shadow-[inset_0_1px_2px_rgba(0,0,0,.25)]"
          />
        ))}
      </div>
    </div>
  );
}

export function SmallCaps({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`block text-[10px] font-semibold uppercase tracking-[0.24em] ${className}`}>
      {children}
    </span>
  );
}

export function UrgencyChip({ date, className = "" }: { date: string; className?: string }) {
  const u = urgency(date);
  const pulse = u.days <= 1 && u.days >= 0 ? "chip-pulse" : "";
  return (
    <span
      className={`inline-flex items-baseline gap-1.5 border px-2 py-[3px] text-[11px] font-semibold ${TONE_CHIP[u.tone]} ${pulse} ${className}`}
    >
      <span className="font-sans">{u.label}</span>
      <span className="text-[9px] tracking-[0.16em] opacity-70">{u.en}</span>
    </span>
  );
}

export function StatusStamp({ status, className = "" }: { status?: string; className?: string }) {
  const s = statusOf(status);
  return (
    <span
      className={`inline-block -rotate-2 border-2 px-2 py-[2px] text-[11px] font-bold uppercase tracking-[0.14em] ${s.cls} ${className}`}
    >
      {s.mr}
    </span>
  );
}

/** Label + dotted leader input, exactly like a printed government form. */
export function LeaderField({
  label,
  en,
  value,
  onChange,
  placeholder,
  type = "text",
  required,
  className = "",
}: {
  label: string;
  en?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-display text-[15px] leading-tight text-inkhead">{label}</span>
        {en ? <span className="text-[9px] uppercase tracking-[0.18em] text-muted">{en}</span> : null}
        {required ? <span className="text-stamp">*</span> : null}
      </span>
      <input
        type={type}
        value={value}
        required={required}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="leader-input"
      />
    </label>
  );
}

export function Sheet({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative border border-rule bg-paper shadow-[0_1px_0_rgba(0,0,0,.05),0_18px_40px_-32px_rgba(34,30,24,.6)] ${className}`}
    >
      {children}
    </div>
  );
}

export function RequisitionHead({ r }: { r: Requisition }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-rule px-5 py-3">
      <div className="flex items-center gap-3">
        <span className="font-mono text-[13px] font-semibold tracking-wide text-inkhead">
          निवेदन क्र. {toDev(r.refNo)}
        </span>
        <StatusStamp status={r.status} />
      </div>
      <UrgencyChip date={r.hearingDate} />
    </div>
  );
}
