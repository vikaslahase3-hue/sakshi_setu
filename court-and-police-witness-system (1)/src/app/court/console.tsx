"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DocketRail,
  Emblem,
  LeaderField,
  Sheet,
  SmallCaps,
  StatusStamp,
  UrgencyChip,
} from "@/components/ui";
import {
  WITNESS_GROUPS,
  daysUntil,
  fmtDate,
  toDev,
  type Requisition,
  type SessionUser,
  type Witness,
  type WitnessGroup,
} from "@/lib/format";
import { mirrorRequisition, firebaseEnabled } from "@/lib/firebase";
import { firebaseHint } from "@/lib/client-helpers";

const COURTS = [
  "न्यायालय न्यायाधीश (मजल), खामगाव",
  "अतिरिक्त सत्र न्यायालय, खामगाव",
  "जिल्हा न्यायालय, खामगाव",
  "मुख्य न्यायाधीश, खामगाव",
];
const CASE_TYPES = [
  "गुन्हा दाखल — सरकारी पक्ष",
  "गुन्हा दाखल — तपास",
  "जामीन अर्ज",
  "सरकारी पक्ष — साक्ष",
  "अपील",
];

const TEMPLATE = `न्यायालयातील आगामी तारखेसाठी साक्षीदारांची उपस्थिती आवश्यक असल्याने खालील तपशील नोंदवून विनंती केली जाते.

सदर साक्षीदारांना थाण्यात बोलावून, वेळेपूर्वी न्यायालयापर्यंत सोबत वाहनात आणण्याची व्यवस्था करावी. साक्षीदार ग्रामीण भागातील असल्याने आधीच फोनवर कळवणे आवश्यक आहे.`;

type Row = { id: string; name: string; mobile: string; metOn: string };

const emptyForm = () => ({
  courtName: COURTS[0],
  caseType: CASE_TYPES[0],
  crNo: "",
  ccNo: "",
  sections: "",
  complainant: "",
  accused: "",
  hearingDate: "",
  hearingTime: "",
  query: "",
});

const newRow = (): Row => ({
  id: `r${Date.now()}${Math.round(Math.random() * 1000)}`,
  name: "",
  mobile: "",
  metOn: "",
});

export default function CourtConsole({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [form, setForm] = useState(emptyForm);
  const [groups, setGroups] = useState<Record<WitnessGroup, Row[]>>({
    all: [newRow()],
    court: [newRow()],
    notusable: [newRow()],
  });
  const [items, setItems] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [stamped, setStamped] = useState<Requisition | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [draftNote, setDraftNote] = useState("");

  const draftKey = `kh-draft-${user.code}`;

  async function load() {
    try {
      const res = await fetch("/api/requests", { cache: "no-store" });
      if (res.status === 401) return router.replace("/");
      const data = await res.json();
      setItems((data.items ?? []) as Requisition[]);
    } catch {
      /* transient */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const d = JSON.parse(raw);
        if (d.form) setForm({ ...emptyForm(), ...d.form });
        if (d.groups) setGroups(d.groups);
        setDraftNote("मसुदा पुनःस्थापित केला.");
      }
    } catch {
      /* ignore corrupt draft */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(draftKey, JSON.stringify({ form, groups }));
      } catch {
        /* quota */
      }
    }, 500);
    return () => clearTimeout(t);
  }, [form, groups, draftKey]);

  const set = (k: keyof ReturnType<typeof emptyForm>) => (v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  const setCell = (g: WitnessGroup, id: string, key: keyof Row, v: string) =>
    setGroups((prev) => ({
      ...prev,
      [g]: prev[g].map((r) => (r.id === id ? { ...r, [key]: v } : r)),
    }));

  const sorted = useMemo(
    () => [...items].sort((a, b) => daysUntil(a.hearingDate) - daysUntil(b.hearingDate)),
    [items],
  );
  const pendingCount = items.filter((r) => r.status === "pending").length;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    const witnesses: Witness[] = (Object.keys(groups) as WitnessGroup[]).flatMap((g) =>
      groups[g]
        .filter((r) => r.name.trim())
        .map((r) => ({
          id: r.id,
          group: g,
          name: r.name.trim(),
          mobile: r.mobile.trim(),
          metOn: r.metOn,
          status: "pending" as const,
        })),
    );

    try {
      const res = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, witnesses }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "निवेदन जतन करता आले नाही.");
        return;
      }
      const item = data.item as Requisition;
      setItems((prev) => [...prev, item]);
      setStamped(item);
      setForm(emptyForm());
      setGroups({ all: [newRow()], court: [newRow()], notusable: [newRow()] });
      try {
        localStorage.removeItem(draftKey);
      } catch {
        /* ignore */
      }
      void mirrorRequisition({ ...item, mirroredBy: user.code, source: "court" });
      setTimeout(() => setStamped(null), 7000);
    } catch {
      setError("सर्व्हरशी जोडणी झाली नाही.");
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  return (
    <div className="min-h-screen bg-paper lg:pl-11">
      <DocketRail label={`निवेदन प्रवेश · ${user.code}`} accent="navy" />

      {/* ── Court band ───────────────────────────────────────────── */}
      <header className="relative bg-inkhead text-paper">
        <div
          className="absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              "radial-gradient(rgba(244,238,226,.7) 1px, transparent 1px)",
            backgroundSize: "16px 16px",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-4">
            <Emblem className="h-10 w-10 text-khakiband" />
            <div>
              <SmallCaps className="text-khakiband/90">Court officer console · न्यायालय</SmallCaps>
              <p className="font-display text-lg leading-tight">{user.name}</p>
              <p className="text-[12px] text-paper/60">
                {user.designation} · {user.station} न्यायालय · {user.code}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <SmallCaps className="text-paper/45">आपली निवेदने</SmallCaps>
              <p className="font-mono text-xl leading-none">{toDev(items.length)}</p>
            </div>
            <button
              onClick={logout}
              className="border border-paper/30 px-4 py-2 text-[13px] text-paper/85 transition-colors hover:border-khakiband hover:text-khakiband"
            >
              बाहेर पडा
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1240px] grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-12 lg:px-8">
        {/* ── Form sheet (7 cols) ─────────────────────────────────── */}
        <section className="lg:col-span-7">
          <form onSubmit={submit} className="sheet-grain border border-rule bg-paper shadow-[0_20px_50px_-40px_rgba(34,30,24,.8)]">
            <div className="border-b-2 border-inkhead/70 px-6 pt-7 pb-5 text-center">
              <SmallCaps className="text-muted">Form “A” · परिशिष्ट</SmallCaps>
              <h1 className="mt-1 text-2xl tracking-wide text-inkhead">परिशिष्ट “अ”</h1>
              <p className="mt-1 font-display text-[15px] text-ink">
                साक्षीदार न्यायालयात उपस्थित करण्यासाठी निवेदन
              </p>
              <div className="mx-auto mt-3 h-px w-40 bg-rule" />
            </div>

            <div className="grid grid-cols-1 gap-x-6 gap-y-4 border-b border-dashed border-rule px-6 py-5 sm:grid-cols-2">
              <div>
                <SmallCaps className="text-muted">Reference no.</SmallCaps>
                <p className="font-mono text-[13px] text-ink/70">जतन केल्यावरच निवेदन क्र.</p>
              </div>
              <div className="sm:text-right">
                <SmallCaps className="text-muted">Date of filing</SmallCaps>
                <p className="font-mono text-[13px] text-ink/70">{fmtDate(new Date().toISOString().slice(0, 10))}</p>
              </div>
              <label className="block sm:col-span-2">
                <span className="mb-1 flex flex-wrap items-baseline gap-x-2">
                  <span className="font-display text-[15px] text-inkhead">न्यायालय</span>
                  <span className="text-[9px] uppercase tracking-[0.18em] text-muted">Court</span>
                  <span className="text-stamp">*</span>
                </span>
                <select
                  value={form.courtName}
                  onChange={(e) => set("courtName")(e.target.value)}
                  required
                  className="leader-input cursor-pointer"
                >
                  {COURTS.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <LeaderField
                label="प्रकरण प्रकार"
                en="Case type"
                value={form.caseType}
                onChange={set("caseType")}
              />
              <LeaderField label="कलम" en="Sections" placeholder="कलम ३०२, ३४ भा.द.वि." value={form.sections} onChange={set("sections")} />
              <LeaderField label="C.R. No." en="Police station case" value={form.crNo} onChange={set("crNo")} placeholder="क्र. ४२/२५" />
              <LeaderField label="C.C. No." en="Court case" value={form.ccNo} onChange={set("ccNo")} placeholder="म.स. ११८/२०२५" />
              <LeaderField label="फिरारदारचे नाव" en="Absconding accused" value={form.complainant} onChange={set("complainant")} />
              <LeaderField label="आरोपीची नावे" en="Accused" value={form.accused} onChange={set("accused")} />
              <LeaderField label="उपस्थितीचा दिनांक" en="Appearance date" type="date" value={form.hearingDate} onChange={set("hearingDate")} required />
              <LeaderField label="वेळ" en="Time" type="time" value={form.hearingTime} onChange={set("hearingTime")} />
            </div>

            {/* ── The free area, converted to one full query textarea ── */}
            <div className="border-b border-dashed border-rule px-6 py-5">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-display text-[16px] text-inkhead">
                  संपूर्ण विनंती / क्वेरी
                  <span className="ml-2 text-[9px] uppercase tracking-[0.18em] text-muted">
                    Full query — type in Marathi
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => set("query")(TEMPLATE)}
                  className="border border-rule px-2 py-1 text-[11px] text-muted transition-colors hover:border-navy hover:text-navy"
                >
                  नमुना भरा
                </button>
              </div>
              <textarea
                value={form.query}
                onChange={(e) => set("query")(e.target.value)}
                rows={8}
                required
                placeholder="येथे संपूर्ण विनंती एकाच वेळी लिहा — कोणत्या प्रकरणात, कोणत्या तारखेला, कोणत्या साक्षीदारांना न्यायालयात उपस्थित करावे आणि थाण्याकडून काय व्यवस्था अपेक्षित आहे…"
                className="ruled-area min-h-[224px]"
              />
              <div className="mt-1 flex justify-between text-[11px] text-muted">
                <span>{draftNote || "मसुदा आपोआप जतन होतो"}</span>
                <span className="font-mono tabnum">{toDev(form.query.length)} अक्षरे</span>
              </div>
            </div>

            {/* ── Three ruled witness tables from the printed form ─── */}
            {(Object.keys(WITNESS_GROUPS) as WitnessGroup[]).map((g) => (
              <WitnessTable
                key={g}
                group={g}
                rows={groups[g]}
                onCell={(id, key, v) => setCell(g, id, key, v)}
                onAdd={() => setGroups((p) => ({ ...p, [g]: [...p[g], newRow()] }))}
                onRemove={(id) => setGroups((p) => ({ ...p, [g]: p[g].filter((r) => r.id !== id) }))}
              />
            ))}

            <div className="flex flex-wrap items-center gap-4 border-t-2 border-inkhead/70 px-6 py-5">
              <button
                type="submit"
                disabled={saving}
                className="bg-inkhead px-6 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-navy disabled:opacity-50"
              >
                {saving ? "जतन करत आहे…" : "निवेदन जतन करा"}
              </button>
              <p className="flex-1 text-[12.5px] leading-snug text-muted">
                जतन केल्यावर हे निवेदन <strong className="text-khaki">एसडीपीओ, खामगाव</strong> यांच्या
                डॅशबोर्डवर ताबडतोब दिसेल.
              </p>
            </div>

            {error ? (
              <p className="border-t border-stamp/40 bg-stamp/8 px-6 py-3 text-[13px] text-stamp">{error}</p>
            ) : null}
          </form>
        </section>

        {/* ── Supervisory rail (5 cols) ───────────────────────────── */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-6 space-y-5">
            <div className="grid grid-cols-3 gap-3">
              {[
                { n: items.length, mr: "एकूण निवेदने", en: "TOTAL" },
                { n: pendingCount, mr: "प्रतीक्षेत", en: "AWAITING SDPO" },
                {
                  n: items.filter((r) => r.status === "completed").length,
                  mr: "पूर्ण झाली",
                  en: "COMPLETED",
                },
              ].map((s) => (
                <div key={s.en} className="border border-rule bg-paper2/60 px-3 py-3">
                  <p className="font-mono text-2xl leading-none text-inkhead tabnum">{toDev(s.n)}</p>
                  <p className="mt-1 text-[12px] leading-tight text-ink/80">{s.mr}</p>
                  <SmallCaps className="mt-0.5 text-muted">{s.en}</SmallCaps>
                </div>
              ))}
            </div>

            <div className="border border-rule bg-paper2/50 px-4 py-3">
              <SmallCaps className="text-muted">Your filed requisitions · आपली निवेदने</SmallCaps>
            </div>

            {loading ? (
              <p className="text-[13px] text-muted">निवेदने लोड होत आहेत…</p>
            ) : sorted.length === 0 ? (
              <div className="border border-dashed border-rule px-4 py-8 text-center">
                <p className="font-display text-[15px] text-ink/70">अजून एकही निवेदन नाही</p>
                <p className="mt-1 text-[12.5px] text-muted">
                  वरील परिशिष्ट “अ” फॉर्म भरून निवेदन जतन करा.
                </p>
              </div>
            ) : (
              <ul className="space-y-3">
                {sorted.map((r, i) => (
                  <li
                    key={r.id}
                    className="settle border border-rule bg-paper transition-shadow hover:shadow-[0_14px_30px_-26px_rgba(34,30,24,.9)]"
                    style={{ animationDelay: `${i * 70}ms` }}
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-dashed border-rule px-4 py-3">
                      <span className="font-mono text-[13px] font-semibold text-inkhead">
                        निवेदन क्र. {toDev(r.refNo)}
                      </span>
                      <StatusStamp status={r.status} />
                    </div>
                    <div className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <UrgencyChip date={r.hearingDate} />
                        <span className="text-[12.5px] text-muted">{fmtDate(r.hearingDate)}</span>
                        {r.hearingTime ? (
                          <span className="font-mono text-[12px] text-muted">· {r.hearingTime}</span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-[13.5px] leading-snug text-ink">{r.courtName}</p>
                      <p className="font-mono text-[12px] text-muted">
                        {r.crNo} · {r.ccNo}
                      </p>
                      <button
                        onClick={() => setOpenId(openId === r.id ? null : r.id)}
                        className="mt-2 text-[12.5px] text-navy underline underline-offset-2 hover:text-stamp"
                      >
                        {openId === r.id ? "तपशील लपवा" : "तपशील पहा"}
                      </button>
                      {openId === r.id ? (
                        <div className="mt-3 space-y-3 border-l-2 border-navy/30 pl-3">
                          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink/85">
                            {r.query}
                          </p>
                          <div className="text-[12.5px] text-ink/80">
                            <span className="text-muted">आवश्यक साक्षीदार: </span>
                            {r.witnesses.filter((w) => w.group === "court").map((w) => w.name).join(", ") ||
                              "—"}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-[11.5px] leading-relaxed text-muted">{firebaseHint()}</p>
          </div>
        </aside>
      </main>

      {/* ── Save confirmation stamp ──────────────────────────────── */}
      {stamped ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-inkhead/45 px-5"
          onClick={() => setStamped(null)}
        >
          <div
            className="stamp-in max-w-md border-4 border-double border-stamp bg-paper px-8 py-7 text-center shadow-2xl"
            style={{ transform: "rotate(-2deg)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <SmallCaps className="text-stamp">Saved & dispatched</SmallCaps>
            <p className="mt-2 font-display text-3xl text-stamp">निवेदन जतन झाले</p>
            <p className="mt-3 font-mono text-lg text-inkhead">निवेदन क्र. {toDev(stamped.refNo)}</p>
            <div className="mx-auto my-4 h-px w-28 bg-stamp/50" />
            <p className="text-[13.5px] leading-relaxed text-ink/85">
              {fmtDate(stamped.hearingDate)} रोजीची उपस्थिती.
              <br />
              निवेदन <strong>एसडीपीओ, खामगाव</strong> यांच्या डॅशबोर्डवर पोहोचले आहे.
            </p>
            <button
              onClick={() => setStamped(null)}
              className="mt-5 border border-inkhead px-5 py-2 text-[14px] text-inkhead transition-colors hover:bg-inkhead hover:text-paper"
            >
              ठीक आहे
            </button>
          </div>
        </div>
      ) : null}

      {firebaseEnabled ? null : (
        <p className="px-5 pb-6 text-center text-[11px] text-muted lg:px-8">
          Firestore कॉन्फिगर नाही — डेटा विभागीय सर्व्हरवर सुरक्षित आहे.
        </p>
      )}
    </div>
  );
}

function WitnessTable({
  group,
  rows,
  onCell,
  onAdd,
  onRemove,
}: {
  group: WitnessGroup;
  rows: Row[];
  onCell: (id: string, key: keyof Row, v: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const meta = WITNESS_GROUPS[group];
  const showMobile = group !== "notusable";
  const showDate = group === "all";

  return (
    <div className="border-b border-dashed border-rule px-6 py-5">
      <p className="mb-3 font-display text-[15.5px] leading-snug text-inkhead">{meta.mr}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse">
          <thead>
            <tr>
              {meta.cols.map((c, i) => (
                <th
                  key={c}
                  className={`border border-ink/25 bg-ink/6 px-2 py-2 text-left text-[12px] font-semibold text-inkhead ${
                    i === 0 ? "w-14" : ""
                  }`}
                >
                  {c}
                </th>
              ))}
              <th className="w-9 border border-ink/25 bg-ink/6" aria-label="हटवा" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r, idx) => (
              <tr key={r.id} className="settle" style={{ animationDelay: `${idx * 40}ms` }}>
                <td className="border border-ink/25 px-2 py-1 text-center font-mono text-[13px] text-muted">
                  {toDev(idx + 1)}
                </td>
                <td className="border border-ink/25 p-0">
                  <input
                    value={r.name}
                    onChange={(e) => onCell(r.id, "name", e.target.value)}
                    placeholder="साक्षीदार / पंच यांचे नाव"
                    className="w-full min-w-[160px] bg-transparent px-2 py-2 text-[14px] outline-none placeholder:text-muted/60 focus:bg-navy/5"
                  />
                </td>
                {showDate ? (
                  <td className="border border-ink/25 p-0">
                    <input
                      type="date"
                      value={r.metOn}
                      onChange={(e) => onCell(r.id, "metOn", e.target.value)}
                      className="w-full min-w-[130px] bg-transparent px-2 py-2 font-mono text-[13px] outline-none focus:bg-navy/5"
                    />
                  </td>
                ) : null}
                {showMobile ? (
                  <td className="border border-ink/25 p-0">
                    <input
                      value={r.mobile}
                      inputMode="tel"
                      onChange={(e) => onCell(r.id, "mobile", e.target.value)}
                      placeholder="९८२२०१४५६७"
                      className="w-full min-w-[120px] bg-transparent px-2 py-2 font-mono text-[13.5px] outline-none placeholder:text-muted/60 focus:bg-navy/5"
                    />
                  </td>
                ) : null}
                <td className="border border-ink/25 text-center">
                  <button
                    type="button"
                    onClick={() => onRemove(r.id)}
                    disabled={rows.length === 1}
                    aria-label="पंक्ती हटवा"
                    className="px-2 py-2 text-[15px] leading-none text-muted transition-colors hover:text-stamp disabled:opacity-30"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="mt-2 border border-dashed border-rule px-3 py-1.5 text-[12.5px] text-muted transition-colors hover:border-navy hover:text-navy"
      >
        + पंक्ती जोडा
      </button>
    </div>
  );
}
