"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Emblem, SmallCaps } from "@/components/ui";
import { toDev, firebaseHint } from "@/lib/client-helpers";

type Officer = { code: string; name: string; role: string; designation: string; station: string };
type Role = "court" | "police";

const ROLE_COPY: Record<
  Role,
  { mr: string; en: string; note: string; hover: string; active: string }
> = {
  court: {
    mr: "न्यायालय अधिकारी",
    en: "COURT OFFICER",
    note: "८ न्यायालय अधिकारी · परिशिष्ट “अ” भरून निवेदन पाठवा",
    hover: "hover:border-navy hover:bg-navy/5",
    active: "bg-navy text-paper border-navy",
  },
  police: {
    mr: "पोलीस अधिकारी (एसडीपीओ)",
    en: "POLICE OFFICER",
    note: "एकच नियंत्रक अधिकारी · सर्व निवेदनांवर लक्ष ठेवा",
    hover: "hover:border-khaki hover:bg-khaki/5",
    active: "bg-khaki text-paper border-khaki",
  },
};

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("court");
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    setCode("");
    fetch(`/api/auth/officers?role=${role}`)
      .then((r) => r.json())
      .then((d) => {
        if (alive && Array.isArray(d.officers)) setOfficers(d.officers);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [role]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, pin, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "प्रवेश अयशस्वी.");
        return;
      }
      router.push(data.redirectTo);
    } catch {
      setError("सर्व्हरशी जोडणी झाली नाही.");
    } finally {
      setBusy(false);
    }
  }

  function autofill() {
    const first = officers[0];
    if (first) setCode(first.code);
    setPin("1234");
  }

  const selected = officers.find((o) => o.code === code);

  return (
    <div className="relative min-h-screen overflow-hidden bg-inkhead">
      {/* Registry desk photograph, scrimmed so type stays readable */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url(images/court-desk.jpg)" }}
        aria-hidden="true"
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(105deg, rgba(12,22,38,.94) 0%, rgba(14,26,44,.86) 42%, rgba(20,34,54,.55) 72%, rgba(20,34,54,.35) 100%)",
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto grid min-h-screen max-w-[1240px] grid-cols-1 items-center gap-10 px-5 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:px-8">
        {/* ── Masthead ─────────────────────────────────────────────── */}
        <header className="settle text-paper">
          <div className="flex items-center gap-3 text-khakiband">
            <Emblem className="h-11 w-11" />
            <div className="leading-tight">
              <SmallCaps className="text-khakiband/90">Maharashtra · Justice & Home Dept.</SmallCaps>
              <span className="block font-display text-[15px] text-paper/80">
                खामगाव एसडीपीओ कार्यालय व जिल्हा न्यायालय
              </span>
            </div>
          </div>

          <div className="mt-7 h-px w-full max-w-lg origin-left bg-khakiband/50 rule-draw" />

          <h1 className="mt-6 text-[clamp(2.1rem,5.4vw,3.6rem)] leading-[1.12] text-paper">
            गवाह उपस्थिती
            <br />
            <span className="italic text-khakiband">निवेदन प्रणाली</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-paper/70">
            Witness Requisition System — न्यायालयातील साक्षीदार उपस्थितीची विनंती एका फॉर्मात भरा,
            ती थेट एसडीपीओ, खामगाव यांच्या डॅशबोर्डवर पोहोचेल.
          </p>

          <ol className="mt-8 max-w-xl space-y-3">
            {[
              ["१", "न्यायालय अधिकारी", "परिशिष्ट “अ” नुसार तपशील व संपूर्ण क्वेरी भरून निवेदन जतन करतात."],
              ["२", "एसडीपीओ, खामगाव", "निवेदन डॅशबोर्डवर पॉप-अप म्हणून उडते — कोणते प्रकरण, कोणता साक्षीदार."],
              ["३", "स्मरणपत्रे", "१५ · ७ · २ · १ दिवस आणि आज — या तारखेंनुसार आलर्ट दिसतात."],
            ].map(([n, t, d], i) => (
              <li
                key={n}
                className="settle flex gap-4 border-b border-dashed border-paper/20 pb-3"
                style={{ animationDelay: `${140 + i * 90}ms` }}
              >
                <span className="font-mono text-[13px] text-khakiband">{toDev(n)}</span>
                <span className="text-[14px] leading-snug text-paper/85">
                  <strong className="font-semibold text-paper">{t}</strong> — {d}
                </span>
              </li>
            ))}
          </ol>
        </header>

        {/* ── Login sheet ──────────────────────────────────────────── */}
        <div className="land-in sheet-grain border border-rule bg-paper shadow-[0_40px_80px_-50px_rgba(0,0,0,.9)]">
          <div className="border-b border-rule px-7 pt-6 pb-4">
            <SmallCaps className="text-muted">Restricted · विभागीय प्रवेश</SmallCaps>
            <h2 className="mt-1 text-2xl text-inkhead">प्रवेश करा</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 px-7 pt-6">
            {(Object.keys(ROLE_COPY) as Role[]).map((r) => {
              const meta = ROLE_COPY[r];
              const active = role === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  aria-pressed={active}
                  className={`border px-3 py-3 text-left transition-all duration-200 ${
                    active
                      ? `${meta.active} shadow-[0_10px_24px_-16px_rgba(0,0,0,.7)]`
                      : `border-rule bg-paper2/60 text-ink ${meta.hover}`
                  }`}
                >
                  <span className="block text-[15px] font-semibold leading-tight">{meta.mr}</span>
                  <span
                    className={`mt-1 block text-[9px] font-semibold tracking-[0.18em] ${
                      active ? "text-paper/70" : "text-muted"
                    }`}
                  >
                    {meta.en}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="px-7 pt-3 text-[13px] leading-snug text-muted">{ROLE_COPY[role].note}</p>

          <form onSubmit={submit} className="space-y-5 px-7 pt-5 pb-7">
            <label className="block">
              <span className="mb-1 flex items-baseline gap-2">
                <span className="font-display text-[15px] text-inkhead">अधिकारी निवडा</span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-muted">Select officer</span>
              </span>
              <select
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="leader-input cursor-pointer"
              >
                <option value="">— निवडा —</option>
                {officers.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name} — {o.designation} ({o.code})
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 flex items-baseline gap-2">
                <span className="font-display text-[15px] text-inkhead">गुप्त पिन</span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-muted">4-digit PIN</span>
              </span>
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                required
                className="leader-input font-mono tracking-[0.5em]"
              />
            </label>

            {error ? (
              <p className="border-l-2 border-stamp bg-stamp/8 px-3 py-2 text-[13px] text-stamp">{error}</p>
            ) : null}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={busy || !code || !pin}
                className="flex-1 bg-inkhead px-5 py-3 text-[15px] font-semibold text-paper transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? "तपासत आहे…" : "डॅशबोर्ड उघडा"}
              </button>
              <button
                type="button"
                onClick={autofill}
                className="border border-rule px-4 py-3 text-[13px] text-muted transition-colors hover:border-navy hover:text-navy"
              >
                चाचणी भरा
              </button>
            </div>

            <div className="border-t border-dashed border-rule pt-4">
              <SmallCaps className="text-muted">Demo credentials · चाचणी माहिती</SmallCaps>
              <p className="mt-2 font-mono text-[12px] leading-relaxed text-ink/75">
                न्यायालय: CO-KHG-01 … CO-KHG-08
                <br />
                पोलीस: SDPO-KHG
                <br />
                पिन: १२३४
              </p>
              {selected ? (
                <p className="mt-2 text-[12px] text-approved">निवडलेले: {selected.name}</p>
              ) : null}
            </div>
          </form>

          <div className="flex items-center justify-between gap-3 border-t border-rule bg-paper2/70 px-7 py-3">
            <span className="text-[11px] text-muted">{firebaseHint()}</span>
            <span className="font-mono text-[11px] text-muted">v1.0 · {toDev("2026")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
