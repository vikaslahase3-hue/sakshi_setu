# गवाह उपस्थिती निवेदन प्रणाली — Witness Requisition System

**न्यायालय (Court) ⇄ एसडीपीओ, खामगाव (Police)** — a two-login coordination system.
A court officer fills परिशिष्ट “अ” (including one large Marathi query textarea); the saved
requisition lands on the SDPO's dashboard as a popup with 15 / 7 / 2 / 1 day + today reminders.

---

## 1. The two logins

| Login | Who | Route | Credentials (seeded) |
| --- | --- | --- | --- |
| **न्यायालय अधिकारी** (Court officer) | 8 court officers, one per seat | `/court` | `CO-KHG-01` … `CO-KHG-08`, PIN `1234` |
| **पोलीस अधिकारी** (Police officer) | the single supervising officer, **एसडीपीओ, खामगाव** | `/police` | `SDPO-KHG`, PIN `1234` |

- Court screen = the printed **परिशिष्ट “अ”** form: C.R./C.C. no., कलम, फिरारदार, आरोपी,
  court + hearing date, **one full-width textarea for the whole query (type it in Marathi in one go)**,
  and the three ruled witness tables (एकूण साक्षीदार/पंच · न्यायालयात उपस्थित व्हावे · पुरावा वाटत नाही).
  Save → rubber-stamp confirmation with `निवेदन क्र. ००१/२०२६`.
- Police screen = SDPO control desk: on login an **urgent popup** lists every requisition due
  within 2 days (which case, which of the 8 officers filed it, which witnesses to assemble),
  a bell with the live count, reminder chips **आज · १ · २ · ७ · १५ दिवस**, search, per-officer
  supervision counts, and the **police entry panel** (स्थिती, जवाबदार अधिकारी, वाहन क्रमांक,
  रवानगीची वेळ, टीप) plus per-witness attendance ticks (नेमणूक / उपस्थित / अनुपस्थित) and an activity log.
- The police feed re-polls every 20 s, so a requisition saved in the court login pops up live.

## 2. Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · PostgreSQL + Drizzle ORM ·
Firebase Firestore mirror (optional) · signed httpOnly cookie sessions (HMAC-SHA256).

Data is written to the departmental Postgres through `/api/*` routes (works immediately, no
third-party account needed) and, when `NEXT_PUBLIC_FIREBASE_*` is configured, each save is
**also mirrored to the Firestore collection `witnessRequests`** — the ☁ chip in the UI tells you
which mode is active.

```bash
npm install
cp .env.example .env        # set DATABASE_URL + SESSION_SECRET (+ Firebase keys, optional)
npx drizzle-kit push        # create tables
npm run dev                 # http://localhost:3000
```

Seeding is automatic and idempotent: the first API call creates the 8 court officers, the SDPO
and 8 sample requisitions spread across today / +1 / +2 / +3 / +7 / +10 / +15 / −2 days.

## 3. Firebase setup (cloud copy of the requisitions)

1. <https://console.firebase.google.com> → **Add project** (Blaze is *not* required to start).
2. Build → **Firestore Database** → Create database → *Production mode* → region `asia-south1`.
3. Project settings → **Your apps** → Web app (`</>`) → copy the SDK config into `.env.example`
   as `NEXT_PUBLIC_FIREBASE_*`, restart the app.
4. Rules → publish `firestore.rules` from this repo (start with test-mode, then lock to your domain).

**Free (Spark) quota you asked about**

| Resource | Free tier |
| --- | --- |
| Storage | **1 GiB** (≈ your 1 GB/person rule: ~1000 requisitions, or ~1,000,000 at 1 MB each) |
| Egress | **10 GiB / month** (the "10 GB" figure) |
| Reads / writes | 50,000 / 20,000 per day |
| Document size | **1 MiB max per document** (your "1 MB per person") |

A requisition with 5 witness rows + query text is ~4–8 KB, so the free tier carries roughly
100,000+ requisitions before you pay anything.

## 4. Create the repository & push

```bash
git init
git add . && git commit -m "Court ⇄ Police witness requisition system"
gh repo create khamgaon-witness-system --public --source=. --push
# or: create the repo on github.com/new, then
git remote add origin https://github.com/<you>/khamgaon-witness-system.git
git branch -M main && git push -u origin main
```

**Verifying the account (GitHub):** Settings → *Emails* → confirm the address (or click the
link GitHub mails you), then enable **Two-factor authentication** (Settings → Password and
authentication) so the `gh` CLI and deploy tokens work. Verify now — GitHub blocks pushing
with unverified e-mail on some plans.

> If by “Haiku account” you meant an **Anthropic (Claude Haiku)** account for an AI summary of
> the query text: console.anthropic.com → Settings → **API keys** → Create key → put it in
> `.env` as `ANTHROPIC_API_KEY` and call it from a route handler (never from the browser).

## 5. Hosting

**Vercel (easiest)** — vercel.com → *Add New Project* → import the GitHub repo → Framework
preset: **Next.js** → add `DATABASE_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_FIREBASE_*` as
Environment Variables → Deploy. Postgres: use Neon / Supabase / Vercel Postgres and paste its
connection string as `DATABASE_URL`. After the first deploy run `npx drizzle-kit push` once
against that database (or from your machine pointed at it).

**Firebase Hosting** — `npm i -g firebase-tools && firebase login && firebase init hosting`
(public dir: `.next/static` + rewrite all routes to Next) — only for the static/export path;
for the full server app prefer Vercel or a VM.

**Any VPS** — `npm ci && npm run build && npm start` behind nginx/Caddy with TLS, PostgreSQL on
the same host, `SESSION_SECRET` set in the systemd unit.

**Smoke test after deploy:** `/api/health` must return `{"ok":true}`.

## 6. Screenshots

Captured with `node screenshot.mjs` (Playwright) into `screenshots/`:

| File | What it shows |
| --- | --- |
| `01-login.png` | the two logins side by side (न्यायालय अधिकारी / पोलीस अधिकारी) |
| `02-court-console.png` · `02b-…-full.png` | परिशिष्ट “अ” form + the filed-requisitions rail |
| `03-police-urgent-popup.png` | SDPO login popup — today / tomorrow / 2-day appearances |
| `04-police-dashboard.png` · `04b-…-full.png` | reminder chips, supervision of all 8 officers, witness ticks, police entry panel |
| `05-court-mobile.png` | the court form at phone width |

## 7. Repository layout

```
src/app/page.tsx              login (two roles)
src/app/court/                court officer console (परिशिष्ट “अ”)
src/app/police/               SDPO control desk
src/app/api/auth/*            officers, login, logout, me
src/app/api/requests/*        list / create / update requisitions
src/db/schema.ts              users + requests tables
src/lib/seed.ts               idempotent demo data
src/lib/format.ts             Devanagari numerals, dates, reminder buckets
src/lib/auth.ts               signed cookie sessions
src/lib/firebase.ts           Firestore mirror
firestore.rules               security rules
```
