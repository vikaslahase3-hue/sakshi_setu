"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DocketRail,
  Emblem,
  Sheet,
  SmallCaps,
  StatusStamp,
  UrgencyChip,
} from "@/components/ui";
import {
  REMINDER_BUCKETS,
  WITNESS_GROUPS,
  daysUntil,
  fmtDate,
  fmtDateNum,
  statusOf,
  toDev,
  urgency,
  type Requisition,
  type SessionUser,
  type Witness,
  type WitnessGroup,
} from "@/lib/format";
import { mirrorRequisition, firebaseEnabled } from "@/lib/firebase";
import { firebaseHint } from "@/lib/client-helpers";

const STATUS_OPTIONS = [
  { key: "pending", mr: "प्राप्त" },
  { key: "acknowledged", mr: "स्वीकृत" },
  { key: "assigned", mr: "नेमणूक झाली" },
  { key: "completed", mr: "पूर्ण" },
  { key: "postponed", mr: "स्थगित" },
];

const isUrgent = (r: Requisition) =>
  daysUntil(r.hearingDate) <= 2 && r.status !== "completed";

export default function PoliceConsole({ user }: { user: SessionUser }) {
  const router = useRouter();
  const [items, setItems] = useState<Requisition[]>([]);
  const [loading, setLoading] = useState(true);
  const [bucket, setBucket] = useState("all");
  const [officerFilter, setOfficerFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [showUrgent, setShowUrgent] = useState(false);
  const [toast, setToast] = useState("");
  const seenRef = useRef(false);

  async function load() {
    try {
      const res = await fetch("/api/requests", { cache: "no-store" });
      if (res.status === 401) return router.replace("/");
      const data = await res.json();
      const list = (data.items ?? []) as Requisition[];
      setItems(list);
      if (!seenRef.current && list.length) {
        seenRef.current = true;
        if (list.some(isUrgent)) setShowUrgent(true);
      }
    } catch {
      /* transient network issue — retry on next poll */
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function flash(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3200);
  }

  async function patch(id: number, payload: Record<string, unknown>, silent = false) {
    try {
      const res = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) flash(data.error || "बदल जतन करता आले नाहीत.");
        return null;
      }
      // PATCH returns the raw row — keep the joined court-officer fields from state.
      const item = data.item as Requisition;
      setItems((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                ...item,
                officerName: item.officerName ?? r.officerName,
                officerCode: item.officerCode ?? r.officerCode,
                officerDesignation: item.officerDesignation ?? r.officerDesignation,
              }
            : r,
        ),
      );
      void mirrorRequisition({ ...payload, id, mirroredBy: user.code, source: "police" });
      if (!silent) flash(`निवेदन क्र. ${toDev(item.refNo)} — तपशील जतन झाले.`);
      return item;
    } catch {
      if (!silent) flash("सर्व्हरशी जोडणी झाली नाही.");
      return null;
    }
  }

  async function setWitnessStatus(r: Requisition, wid: string, st: Witness["status"]) {
    const next = r.witnesses.map((w) => (w.id === wid ? { ...w, status: st } : w));
    await patch(r.id, { witnesses: next }, true);
  }

  const urgent = useMemo(() => items.filter(isUrgent), [items]);

  const officers = useMemo(() => {
    const map = new Map<string, { name: string; designation: string; total: number; urgent: number }>();
    for (const r of items) {
      const key = r.officerCode ?? "?";
      const entry = map.get(key) ?? {
        name: r.officerName ?? "—",
        designation: r.officerDesignation ?? "",
        total: 0,
        urgent: 0,
      };
      entry.total += 1;
      if (isUrgent(r)) entry.urgent += 1;
      map.set(key, entry);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filtered = useMemo(() => {
    const limit = REMINDER_BUCKETS.find((b) => b.key === bucket)?.days ?? 9999;
    const needle = query.trim().toLowerCase();
    return items
      .filter((r) => {
        if (daysUntil(r.hearingDate) > limit) return false;
        if (officerFilter !== "all" && r.officerCode !== officerFilter) return false;
        if (!needle) return true;
        const hay = [
          r.refNo,
          r.crNo,
          r.ccNo,
          r.sections,
          r.courtName,
          r.caseType,
          r.complainant,
          r.accused,
          r.officerName ?? "",
          r.query,
          ...r.witnesses.map((w) => `${w.name} ${w.mobile}`),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      })
      .sort((a, b) => {
        const done = Number(a.status === "completed") - Number(b.status === "completed");
        if (done !== 0) return done;
        return daysUntil(a.hearingDate) - daysUntil(b.hearingDate);
      });
  }, [items, bucket, officerFilter, query]);

  const stats = {
    total: items.length,
    today: items.filter((r) => daysUntil(r.hearingDate) === 0 && r.status !== "completed").length,
    week: items.filter((r) => {
      const d = daysUntil(r.hearingDate);
      return d >= 0 && d <= 7 && r.status !== "completed";
    }).length,
    done: items.filter((r) => r.status === "completed").length,
  };

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  return (
    <div className="min-h-screen bg-paper2 lg:pl-11">
      <DocketRail label={`एसडीपीओ नियंत्रण · ${user.code}`} accent="khaki" />

      {/* ── Police band ──────────────────────────────────────────── */}
      <header className="relative overflow-hidden bg-[#2C2514] text-paper">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: "url(images/register-band.jpg)" }}
          aria-hidden="true"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(100deg, rgba(30,25,12,.95) 0%, rgba(34,28,14,.86) 45%, rgba(44,37,20,.55) 100%)",
          }}
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-4">
            <Emblem className="h-10 w-10 text-khakiband" />
            <div>
              <SmallCaps className="text-khakiband">SDPO control desk · पोलीस विभाग</SmallCaps>
              <p className="font-display text-lg leading-tight">{user.name}</p>
              <p className="text-[12px] text-paper/65">
                {user.designation} · {user.station} · {user.code}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowUrgent(true)}
              className="relative flex items-center gap-2 border border-khakiband/60 bg-black/25 px-4 py-2 text-[13px] transition-colors hover:bg-khakiband hover:text-[#2C2514]"
            >
              <span aria-hidden="true">◉</span> ताबडतोब निवेदने
              <span className="font-mono tabnum">{toDev(urgent.length)}</span>
            </button>
            <button
              onClick={logout}
              className="border border-paper/30 px-4 py-2 text-[13px] text-paper/85 transition-colors hover:border-khakiband hover:text-khakiband"
            >
              बाहेर पडा
            </button>
          </div>
        </div>

        {/* reminder ticker */}
        <div className="relative border-t border-paper/15 bg-black/25">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-6 gap-y-1 px-5 py-2 text-[12px] lg:px-8">
            <span className="text-khakiband">स्मरणपत्रे:</span>
            {REMINDER_BUCKETS.filter((b) => b.key !== "all").map((b) => {
              const n = items.filter(
                (r) => daysUntil(r.hearingDate) <= b.days && daysUntil(r.hearingDate) >= 0 && r.status !== "completed",
              ).length;
              return (
                <span key={b.key} className="text-paper/75">
                  <strong className="font-mono text-paper tabnum">{toDev(n)}</strong> · {b.mr}
                </span>
              );
            })}
            <span className="text-paper/50">
              (आज / १ / २ / ७ / १५ दिवसांतील उपस्थिती)
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1240px] grid-cols-1 gap-8 px-5 py-8 lg:grid-cols-12 lg:px-8">
        {/* ── Requisition feed (8 cols) ──────────────────────────── */}
        <section className="lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <SmallCaps className="text-muted">Live feed · निवेदने</SmallCaps>
              <h1 className="text-2xl text-inkhead">साक्षीदार उपस्थितीची निवेदने</h1>
            </div>
            <p className="font-mono text-[12px] text-muted">
              {loading ? "…" : `${toDev(filtered.length)} / ${toDev(items.length)}`}
            </p>
          </div>

          {loading && items.length === 0 ? (
            <div className="border border-dashed border-rule bg-paper px-6 py-16 text-center text-[13px] text-muted">
              निवेदने लोड होत आहेत…
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-dashed border-rule bg-paper px-6 py-16 text-center">
              <p className="font-display text-lg text-ink/70">या गटात निवेदने नाहीत</p>
              <p className="mt-1 text-[13px] text-muted">
                स्मरणपत्र गट बदला किंवा शोध रद्द करा.
              </p>
            </div>
          ) : (
            <ul className="space-y-5">
              {filtered.map((r, i) => (
                <li key={r.id} className="settle" style={{ animationDelay: `${Math.min(i, 6) * 70}ms` }}>
                  <RequisitionCard
                    r={r}
                    onPatch={(payload, silent) => patch(r.id, payload, silent)}
                    onWitness={(wid, st) => setWitnessStatus(r, wid, st)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── Supervisory rail (4 cols) ──────────────────────────── */}
        <aside className="lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-6">
            <div className="grid grid-cols-2 gap-3">
              {[
                { n: stats.total, mr: "एकूण निवेदने", en: "TOTAL", cls: "text-inkhead" },
                { n: stats.today, mr: "आज उपस्थिती", en: "TODAY", cls: "text-stamp" },
                { n: stats.week, mr: "७ दिवसांत", en: "NEXT 7 DAYS", cls: "text-khaki" },
                { n: stats.done, mr: "पूर्ण झाली", en: "COMPLETED", cls: "text-approved" },
              ].map((s) => (
                <div key={s.en} className="border border-rule bg-paper px-3 py-3">
                  <p className={`font-mono text-2xl leading-none tabnum ${s.cls}`}>{toDev(s.n)}</p>
                  <p className="mt-1 text-[12px] leading-tight text-ink/80">{s.mr}</p>
                  <SmallCaps className="mt-0.5 text-muted">{s.en}</SmallCaps>
                </div>
              ))}
            </div>

            <div className="border border-rule bg-paper px-4 py-4">
              <SmallCaps className="text-muted">Reminders · स्मरणपत्र गट</SmallCaps>
              <div className="mt-3 flex flex-wrap gap-2">
                {REMINDER_BUCKETS.map((b) => {
                  const active = bucket === b.key;
                  return (
                    <button
                      key={b.key}
                      onClick={() => setBucket(b.key)}
                      className={`border px-3 py-1.5 text-[13px] transition-colors ${
                        active
                          ? "border-inkhead bg-inkhead text-paper"
                          : "border-rule text-ink/75 hover:border-navy hover:text-navy"
                      }`}
                    >
                      {b.mr}
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <SmallCaps className="text-muted">Search · शोध</SmallCaps>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="C.R. / C.C. क्र., आरोपी, साक्षीदार…"
                  className="leader-input mt-1"
                />
              </div>

              <div className="mt-4">
                <SmallCaps className="text-muted">Court officer · निवेदनकर्ता</SmallCaps>
                <select
                  value={officerFilter}
                  onChange={(e) => setOfficerFilter(e.target.value)}
                  className="leader-input mt-1 cursor-pointer"
                >
                  <option value="all">सर्व ८ न्यायालय अधिकारी</option>
                  {officers.map(([code, o]) => (
                    <option key={code} value={code}>
                      {o.name} ({code})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Supervision: all 8 court officers under the single SDPO */}
            <div className="border border-rule bg-paper px-4 py-4">
              <SmallCaps className="text-muted">Supervision · अधिकारीनिहाय निवेदने</SmallCaps>
              <ul className="mt-3 space-y-2">
                {officers.length === 0 ? (
                  <li className="text-[13px] text-muted">डेटा मिळाला नाही.</li>
                ) : (
                  officers.map(([code, o]) => (
                    <li key={code} className="flex items-center gap-2">
                      <button
                        onClick={() => setOfficerFilter(officerFilter === code ? "all" : code)}
                        className={`flex-1 truncate text-left text-[13px] underline-offset-2 transition-colors ${
                          officerFilter === code
                            ? "text-navy underline"
                            : "text-ink/85 hover:text-navy hover:underline"
                        }`}
                        title={`${o.name} — ${o.designation}`}
                      >
                        {o.name}
                      </button>
                      {o.urgent > 0 ? (
                        <span className="chip-pulse border border-stamp px-1.5 py-px font-mono text-[11px] text-stamp">
                          {toDev(o.urgent)}
                        </span>
                      ) : null}
                      <span className="font-mono text-[12px] text-muted tabnum">{toDev(o.total)}</span>
                    </li>
                  ))
                )}
              </ul>
              <p className="mt-3 border-t border-dashed border-rule pt-2 text-[11.5px] leading-snug text-muted">
                सर्व {toDev(officers.length)} न्यायालय अधिकारींची निवेदने याच एका एसडीपीओ खात्याखाली नियंत्रित.
              </p>
            </div>

            <p className="text-[11.5px] leading-relaxed text-muted">{firebaseHint()}</p>
          </div>
        </aside>
      </main>

      {/* ── Urgent popup on login ────────────────────────────────── */}
      {showUrgent ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1B1408]/70 px-4 py-10">
          <div className="land-in w-full max-w-2xl border border-khakiband bg-paper shadow-[0_40px_90px_-40px_rgba(0,0,0,.9)]">
            <div className="flex items-start justify-between gap-4 border-b-2 border-stamp bg-stamp/8 px-6 py-4">
              <div>
                <SmallCaps className="text-stamp">Act now · ताबडतोब</SmallCaps>
                <h2 className="mt-1 text-2xl text-stamp">लक्षात घ्या — उपस्थिती जवळ आहे</h2>
              </div>
              <span className="-rotate-3 border-2 border-stamp px-3 py-1 font-mono text-[13px] font-bold text-stamp">
                {toDev(urgent.length)}
              </span>
            </div>

            <div className="max-h-[52vh] overflow-y-auto px-6 py-4">
              {urgent.length === 0 ? (
                <p className="py-6 text-center text-[14px] text-muted">
                  आगामी २ दिवसांत कोणतीही उपस्थिती नाही.
                </p>
              ) : (
                <ul className="space-y-4">
                  {urgent
                    .sort((a, b) => daysUntil(a.hearingDate) - daysUntil(b.hearingDate))
                    .map((r) => (
                      <li key={r.id} className="border-b border-dashed border-rule pb-4 last:border-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <UrgencyChip date={r.hearingDate} />
                          <span className="font-mono text-[13px] font-semibold text-inkhead">
                            निवेदन क्र. {toDev(r.refNo)}
                          </span>
                          <StatusStamp status={r.status} />
                        </div>
                        <p className="mt-1.5 text-[14.5px] font-semibold text-inkhead">{r.courtName}</p>
                        <p className="text-[13px] text-ink/85">
                          {r.sections || r.caseType} · {r.crNo} {r.ccNo ? `· ${r.ccNo}` : ""}
                        </p>
                        <p className="mt-1 text-[13px] text-muted">
                          निवेदनकर्ता: {r.officerName} ({r.officerDesignation}) · {fmtDate(r.hearingDate)}
                          {r.hearingTime ? ` रोजी ${r.hearingTime}` : ""}
                        </p>
                        <p className="mt-1 text-[13px] text-ink/85">
                          <span className="text-muted">उपस्थित व्हावे: </span>
                          {r.witnesses
                            .filter((w) => w.group === "court")
                            .map((w) => w.name)
                            .join(", ") || "—"}
                        </p>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-rule bg-paper2/70 px-6 py-4">
              <button
                onClick={() => {
                  setBucket("2");
                  setShowUrgent(false);
                }}
                className="border border-rule px-4 py-2 text-[14px] text-ink/80 transition-colors hover:border-navy hover:text-navy"
              >
                २ दिवसांतील गट पहा
              </button>
              <button
                onClick={() => setShowUrgent(false)}
                className="bg-inkhead px-5 py-2 text-[14px] font-semibold text-paper transition-colors hover:bg-navy"
              >
                ठीक आहे, लक्षात घेतले
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="land-in fixed bottom-5 right-5 z-40 max-w-xs border border-inkhead bg-inkhead px-4 py-3 text-[13.5px] text-paper shadow-xl">
          {toast}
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

/* ── One requisition: case facts, query, witnesses, police details ── */
function RequisitionCard({
  r,
  onPatch,
  onWitness,
}: {
  r: Requisition;
  onPatch: (payload: Record<string, unknown>, silent?: boolean) => Promise<Requisition | null>;
  onWitness: (wid: string, st: Witness["status"]) => void;
}) {
  const u = urgency(r.hearingDate);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(r.status);
  const [escort, setEscort] = useState(r.escortOfficer);
  const [vehicle, setVehicle] = useState(r.vehicleNo);
  const [depart, setDepart] = useState(r.departureTime);
  const [remarks, setRemarks] = useState(r.policeRemarks);
  const [saving, setSaving] = useState(false);

  const mustAppear = r.witnesses.filter((w) => w.group === "court");
  const allWitnesses = r.witnesses.filter((w) => w.group === "all");
  const notUsable = r.witnesses.filter((w) => w.group === "notusable");

  async function save() {
    setSaving(true);
    await onPatch({
      status,
      escortOfficer: escort,
      vehicleNo: vehicle,
      departureTime: depart,
      policeRemarks: remarks,
      note: remarks.trim() && remarks !== r.policeRemarks ? remarks.trim() : undefined,
    });
    setSaving(false);
  }

  return (
    <Sheet className="sheet-grain">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-rule px-5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-[13.5px] font-semibold text-inkhead">
            निवेदन क्र. {toDev(r.refNo)}
          </span>
          <StatusStamp status={r.status} />
        </div>
        <UrgencyChip date={r.hearingDate} />
      </div>

      {/* hearing headline */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-dashed border-rule bg-paper2/50 px-5 py-4">
        <div>
          <SmallCaps className="text-muted">Date of appearance · उपस्थितीची तारखा</SmallCaps>
          <p className="font-display text-[26px] leading-tight text-inkhead">{fmtDate(r.hearingDate)}</p>
          <p className="text-[13px] text-muted">
            {r.hearingTime ? `वेळ ${r.hearingTime} · ` : ""}
            <span className={u.tone === "now" || u.tone === "overdue" ? "font-semibold text-stamp" : "text-ink/80"}>
              {u.sub}
            </span>
          </p>
        </div>
        <div className="text-right">
          <SmallCaps className="text-muted">Court · न्यायालय</SmallCaps>
          <p className="max-w-[280px] text-[14px] leading-snug text-ink">{r.courtName}</p>
        </div>
      </div>

      {/* case facts */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-3 px-5 py-4 sm:grid-cols-2">
        <Fact label="C.R. No." value={r.crNo} />
        <Fact label="C.C. No." value={r.ccNo} />
        <Fact label="कलम" value={r.sections} />
        <Fact label="प्रकरण प्रकार" value={r.caseType} />
        <Fact label="निवेदनकर्ता" value={`${r.officerName ?? "—"} (${r.officerCode ?? "—"})`} />
        <Fact label="आरोपी / फिरारदार" value={r.accused || r.complainant} />
      </div>

      {/* full query */}
      <div className="border-t border-dashed border-rule px-5 py-4">
        <SmallCaps className="text-muted">Court query · न्यायालयाची संपूर्ण विनंती</SmallCaps>
        <p
          className={`mt-2 whitespace-pre-wrap text-[14px] leading-[1.75] text-ink/90 ${
            open ? "" : "line-clamp-3"
          }`}
          style={
            open
              ? undefined
              : {
                  display: "-webkit-box",
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }
          }
        >
          {r.query || "—"}
        </p>
        <button
          onClick={() => setOpen(!open)}
          className="mt-2 text-[12.5px] text-navy underline underline-offset-2 hover:text-stamp"
        >
          {open ? "कमी करा" : "पूर्ण वाचा"}
        </button>
      </div>

      {/* witnesses */}
      <div className="border-t border-dashed border-rule px-5 py-4">
        <SmallCaps className="text-muted">Witnesses · साक्षीदार तपशील</SmallCaps>

        <p className="mt-3 font-display text-[15px] text-inkhead">{WITNESS_GROUPS.court.mr}</p>
        {mustAppear.length === 0 ? (
          <p className="text-[13px] text-muted">नोंदवलेले नाहीत.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {mustAppear.map((w) => (
              <li
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-rule bg-paper px-3 py-2"
              >
                <div>
                  <p className="text-[14px] text-ink">{w.name}</p>
                  <p className="font-mono text-[12.5px] text-muted">{w.mobile || "—"}</p>
                </div>
                <div className="flex gap-1.5">
                  {(
                    [
                      ["notified", "नेमणूक"],
                      ["present", "उपस्थित"],
                      ["absent", "अनुपस्थित"],
                    ] as const
                  ).map(([key, label]) => {
                    const active = (w.status ?? "pending") === key;
                    const tone =
                      key === "present"
                        ? "border-approved text-approved"
                        : key === "absent"
                          ? "border-stamp text-stamp"
                          : "border-navy text-navy";
                    return (
                      <button
                        key={key}
                        onClick={() => onWitness(w.id, key)}
                        className={`border px-2 py-1 text-[12px] transition-colors ${
                          active ? `${tone} font-semibold` : "border-rule text-muted hover:border-ink/40"
                        }`}
                        style={active ? { backgroundColor: "rgba(27,58,92,.06)" } : undefined}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        )}

        {allWitnesses.length > 0 ? (
          <>
            <p className="mt-4 font-display text-[15px] text-inkhead">{WITNESS_GROUPS.all.mr}</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[420px] border-collapse">
                <thead>
                  <tr>
                    {WITNESS_GROUPS.all.cols.map((c) => (
                      <th
                        key={c}
                        className="border border-ink/25 bg-ink/6 px-2 py-1.5 text-left text-[11.5px] font-semibold text-inkhead"
                      >
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {allWitnesses.map((w, i) => (
                    <tr key={w.id}>
                      <td className="border border-ink/25 px-2 py-1.5 text-center font-mono text-[12px] text-muted">
                        {toDev(i + 1)}
                      </td>
                      <td className="border border-ink/25 px-2 py-1.5 text-[13.5px]">{w.name}</td>
                      <td className="border border-ink/25 px-2 py-1.5 font-mono text-[12.5px]">
                        {w.metOn ? fmtDateNum(w.metOn) : "—"}
                      </td>
                      <td className="border border-ink/25 px-2 py-1.5 font-mono text-[12.5px]">
                        {w.mobile || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}

        {notUsable.length > 0 ? (
          <p className="mt-4 text-[13px] leading-relaxed text-muted">
            <span className="font-display text-[14.5px] text-inkhead">{WITNESS_GROUPS.notusable.mr}</span>{" "}
            {notUsable.map((w) => w.name).join(", ")}
          </p>
        ) : null}
      </div>

      {/* police system details */}
      <div className="border-t-2 border-khaki/50 bg-khaki/6 px-5 py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <SmallCaps className="text-khaki">Police entry · पोलीस प्रणालीतील तपशील</SmallCaps>
          <span className="text-[11.5px] text-muted">ये एसडीपीओ भरतात</span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12px] text-muted">स्थिती</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as Requisition["status"])}
              className="leader-input cursor-pointer"
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.mr}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[12px] text-muted">जवाबदार अधिकारी</span>
            <input
              value={escort}
              onChange={(e) => setEscort(e.target.value)}
              placeholder="पोलीस हवालदार …"
              className="leader-input"
            />
          </label>
          <label className="block">
            <span className="text-[12px] text-muted">वाहन क्रमांक</span>
            <input
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              placeholder="म.हा. २७ सी-१४५६"
              className="leader-input"
            />
          </label>
          <label className="block">
            <span className="text-[12px] text-muted">रवानगीची वेळ</span>
            <input
              type="time"
              value={depart}
              onChange={(e) => setDepart(e.target.value)}
              className="leader-input font-mono"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="text-[12px] text-muted">टीप / नोंद</span>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={2}
              placeholder="साक्षीदारांना कळवण्याची स्थिती, वाहन व्यवस्था, अडचणी…"
              className="ruled-area"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            onClick={save}
            disabled={saving}
            className="bg-khaki px-5 py-2.5 text-[14px] font-semibold text-paper transition-colors hover:bg-[#54471f] disabled:opacity-50"
          >
            {saving ? "जतन करत आहे…" : "तपशील जतन करा"}
          </button>
          <span className="text-[11.5px] text-muted">
            स्थिती: {statusOf(r.status).mr} · शेवटची नोंद {r.updates.length ? fmtDate(r.updates[r.updates.length - 1].at.slice(0, 10)) : "नाही"}
          </span>
        </div>
      </div>

      {/* timeline */}
      {r.updates.length > 0 ? (
        <div className="border-t border-dashed border-rule px-5 py-4">
          <SmallCaps className="text-muted">Activity · कृती इतिहास</SmallCaps>
          <ul className="mt-2 space-y-2">
            {[...r.updates].reverse().map((up, i) => (
              <li key={i} className="flex gap-3 border-l-2 border-rule pl-3">
                <span className="font-mono text-[11.5px] text-muted">
                  {fmtDateNum(up.at.slice(0, 10))}
                </span>
                <span className="text-[13px] leading-snug text-ink/85">
                  <strong className="font-semibold text-inkhead">{up.by}</strong> — {up.text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Sheet>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-dotted border-rule pb-1.5">
      <span className="block text-[11px] uppercase tracking-[0.16em] text-muted">{label}</span>
      <span className="text-[14px] text-ink">{value || "—"}</span>
    </div>
  );
}
