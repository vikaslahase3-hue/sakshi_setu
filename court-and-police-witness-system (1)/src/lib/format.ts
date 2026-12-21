/* Marathi / Devanagari formatting helpers — usable on both server and client. */

const DEV_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

/** Convert Latin digits to Devanagari digits: 15 -> १५ */
export function toDev(input: string | number): string {
  return String(input).replace(/[0-9]/g, (d) => DEV_DIGITS[Number(d)]);
}

export const MONTHS_MR = [
  "जानेवारी",
  "फेब्रुवारी",
  "मार्च",
  "एप्रिल",
  "मे",
  "जून",
  "जुलै",
  "ऑगस्ट",
  "सप्टेंबर",
  "ऑक्टोबर",
  "नोव्हेंबर",
  "डिसेंबर",
];

/** "2026-03-15" -> Date at local midnight */
export function parseISO(iso: string): Date {
  const [y, m, d] = (iso || "").split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function todayISO(): string {
  const n = new Date();
  const p = (v: number) => String(v).padStart(2, "0");
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
}

/** "2026-03-15" -> "१५ मार्च २०२६" */
export function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  const d = parseISO(iso);
  return `${toDev(d.getDate())} ${MONTHS_MR[d.getMonth()]} ${toDev(d.getFullYear())}`;
}

/** "2026-03-15" -> "१५/०३/२०२६" */
export function fmtDateNum(iso?: string | null): string {
  if (!iso) return "—";
  const d = parseISO(iso);
  const p = (v: number) => String(v).padStart(2, "0");
  return toDev(`${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`);
}

/** Whole days from today until the given ISO date (0 = today, negative = passed). */
export function daysUntil(iso?: string | null): number {
  if (!iso) return 999;
  const a = new Date();
  a.setHours(0, 0, 0, 0);
  const b = parseISO(iso);
  b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export type Tone = "now" | "soon" | "week" | "fortnight" | "later" | "overdue";

export type Urgency = {
  days: number;
  /** short Marathi label, e.g. "आज" / "उद्या" / "२ दिवस" */
  label: string;
  /** Marathi sentence for the chip sub-line */
  sub: string;
  en: string;
  tone: Tone;
};

export function urgency(iso?: string | null): Urgency {
  const days = daysUntil(iso);
  if (days < 0)
    return {
      days,
      label: "तारखा गेली",
      sub: `${toDev(-days)} दिवस उतरले`,
      en: "DATE PASSED",
      tone: "overdue",
    };
  if (days === 0)
    return { days, label: "आज", sub: "आजच न्यायालयात उपस्थिती", en: "TODAY", tone: "now" };
  if (days === 1)
    return { days, label: "उद्या", sub: "१ दिवस उरला", en: "TOMORROW", tone: "now" };
  if (days <= 3)
    return { days, label: `${toDev(days)} दिवस`, sub: `${toDev(days)} दिवस उरले`, en: `${days} DAYS`, tone: "soon" };
  if (days <= 7)
    return { days, label: `${toDev(days)} दिवस`, sub: `${toDev(days)} दिवस उरले`, en: `${days} DAYS`, tone: "week" };
  if (days <= 15)
    return {
      days,
      label: `${toDev(days)} दिवस`,
      sub: `${toDev(days)} दिवस उरले`,
      en: `${days} DAYS`,
      tone: "fortnight",
    };
  return { days, label: `${toDev(days)} दिवस`, sub: `${toDev(days)} दिवस उरले`, en: `${days} DAYS`, tone: "later" };
}

/** Reminder buckets requested by the department: 0 / 1 / 2 / 7 / 15 days. */
export const REMINDER_BUCKETS = [
  { key: "all", days: 9999, mr: "सर्व", en: "ALL" },
  { key: "15", days: 15, mr: "१५ दिवस", en: "15 DAYS" },
  { key: "7", days: 7, mr: "७ दिवस", en: "7 DAYS" },
  { key: "2", days: 2, mr: "२ दिवस", en: "2 DAYS" },
  { key: "1", days: 1, mr: "१ दिवस", en: "1 DAY" },
  { key: "0", days: 0, mr: "आज", en: "TODAY" },
] as const;

export const TONE_TEXT: Record<Tone, string> = {
  now: "text-stamp",
  soon: "text-[#B4600F]",
  week: "text-khaki",
  fortnight: "text-navy",
  later: "text-muted",
  overdue: "text-stamp",
};

export const TONE_CHIP: Record<Tone, string> = {
  now: "border-stamp text-stamp bg-stamp/8",
  soon: "border-[#B4600F] text-[#B4600F] bg-[#B4600F]/8",
  week: "border-khaki text-khaki bg-khaki/8",
  fortnight: "border-navy text-navy bg-navy/8",
  later: "border-rule text-muted bg-ink/4",
  overdue: "border-stamp text-stamp bg-stamp/10",
};

export type StatusKey = "pending" | "acknowledged" | "assigned" | "completed" | "postponed";

export const STATUS: Record<StatusKey, { mr: string; en: string; cls: string }> = {
  pending: { mr: "प्राप्त", en: "RECEIVED", cls: "border-navy text-navy" },
  acknowledged: { mr: "स्वीकृत", en: "ACKNOWLEDGED", cls: "border-khaki text-khaki" },
  assigned: { mr: "नेमणूक झाली", en: "OFFICER ASSIGNED", cls: "border-navy text-navy" },
  completed: { mr: "पूर्ण", en: "COMPLETED", cls: "border-approved text-approved" },
  postponed: { mr: "स्थगित", en: "ADJOURNED", cls: "border-muted text-muted" },
};

export function statusOf(key?: string) {
  return STATUS[(key as StatusKey) ?? "pending"] ?? STATUS.pending;
}

export const WITNESS_GROUPS = {
  all: {
    mr: "गुन्ह्यातील एकूण साक्षीदार / पंच यांची नावे",
    en: "ALL WITNESSES / PANCHAS IN THE CASE",
    cols: ["अनुक्र.", "साक्षीदार / पंच यांची नावे", "भेट चेतल्याचा दिनांक", "मोबाईल क्रमांक"],
  },
  court: {
    mr: "(अ) पेशी खालील साक्षीदारांची साक्ष न्यायालयात होणे आवश्यक आहे.",
    en: "(A) WITNESSES WHO MUST APPEAR IN COURT",
    cols: ["अनुक्र.", "साक्षीदाराची नावे", "मोबाईल क्रमांक"],
  },
  notusable: {
    mr: "(ब) पेशी खालील साक्षीदारांची साक्ष सरकारी पक्षास पुरावा वाटत नाही.",
    en: "(B) WITNESSES WHOSE TESTIMONY IS NOT SUPPORTIVE",
    cols: ["अनुक्र.", "साक्षीदाराची नावे"],
  },
} as const;

export type WitnessGroup = keyof typeof WITNESS_GROUPS;

export type Witness = {
  id: string;
  group: WitnessGroup;
  name: string;
  mobile?: string;
  metOn?: string;
  status?: "pending" | "notified" | "present" | "absent";
};

export type UpdateEntry = {
  at: string;
  by: string;
  role: "court" | "police";
  text: string;
};

export type Requisition = {
  id: number;
  refNo: string;
  courtOfficerId: number;
  officerName?: string;
  officerCode?: string;
  officerDesignation?: string;
  courtName: string;
  caseType: string;
  crNo: string;
  ccNo: string;
  sections: string;
  complainant: string;
  accused: string;
  hearingDate: string;
  hearingTime: string;
  query: string;
  witnesses: Witness[];
  status: StatusKey;
  escortOfficer: string;
  vehicleNo: string;
  departureTime: string;
  policeRemarks: string;
  updates: UpdateEntry[];
  createdAt: string;
};

export type SessionUser = {
  id: number;
  code: string;
  name: string;
  role: "court" | "police";
  designation: string;
  station: string;
};
