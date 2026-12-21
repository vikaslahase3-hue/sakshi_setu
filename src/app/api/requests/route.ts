import { NextResponse } from "next/server";
import { db } from "@/db";
import { requests, users } from "@/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { ensureSeed, nextRefNo } from "@/lib/seed";
import type { Requisition, Witness, UpdateEntry } from "@/lib/format";

// Session + database driven — always render at request time.
export const dynamic = "force-dynamic";

const base = {
  id: requests.id,
  refNo: requests.refNo,
  courtOfficerId: requests.courtOfficerId,
  courtName: requests.courtName,
  caseType: requests.caseType,
  crNo: requests.crNo,
  ccNo: requests.ccNo,
  sections: requests.sections,
  complainant: requests.complainant,
  accused: requests.accused,
  hearingDate: requests.hearingDate,
  hearingTime: requests.hearingTime,
  query: requests.query,
  witnesses: requests.witnesses,
  status: requests.status,
  escortOfficer: requests.escortOfficer,
  vehicleNo: requests.vehicleNo,
  departureTime: requests.departureTime,
  policeRemarks: requests.policeRemarks,
  updates: requests.updates,
  createdAt: requests.createdAt,
  officerName: users.name,
  officerCode: users.code,
  officerDesignation: users.designation,
};

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "सत्र संपले." }, { status: 401 });
  await ensureSeed();

  const where = session.role === "court" ? eq(requests.courtOfficerId, session.id) : undefined;
  const rows = await db
    .select(base)
    .from(requests)
    .leftJoin(users, eq(users.id, requests.courtOfficerId))
    .where(where)
    .orderBy(asc(requests.id));

  return NextResponse.json({
    items: rows as unknown as Requisition[],
    role: session.role,
    user: session,
  });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "सत्र संपले." }, { status: 401 });
  if (session.role !== "court") {
    return NextResponse.json({ error: "निवेदन फक्त न्यायालय अधिकारी भरू शकतात." }, { status: 403 });
  }

  const b = (await req.json().catch(() => ({}))) as Partial<Requisition>;
  if (!b.hearingDate || !b.courtName || !b.query?.trim()) {
    return NextResponse.json(
      { error: "न्यायालय, उपस्थितीची तारखा आणि संपूर्ण विनंती भरणे आवश्यक आहे." },
      { status: 400 },
    );
  }

  await ensureSeed();
  const refNo = await nextRefNo();
  const entry: UpdateEntry = {
    at: new Date().toISOString(),
    by: session.name,
    role: "court",
    text: "निवेदन न्यायालय तर्फे जतन केले.",
  };

  const inserted = await db
    .insert(requests)
    .values({
      refNo,
      courtOfficerId: session.id,
      courtName: String(b.courtName),
      caseType: String(b.caseType ?? ""),
      crNo: String(b.crNo ?? ""),
      ccNo: String(b.ccNo ?? ""),
      sections: String(b.sections ?? ""),
      complainant: String(b.complainant ?? ""),
      accused: String(b.accused ?? ""),
      hearingDate: String(b.hearingDate),
      hearingTime: String(b.hearingTime ?? ""),
      query: String(b.query),
      witnesses: (b.witnesses ?? []) as Witness[],
      status: "pending",
      updates: [entry],
      createdAt: new Date().toISOString(),
    })
    .returning();

  const row = inserted[0];
  return NextResponse.json({
    item: {
      ...(row as unknown as Requisition),
      officerName: session.name,
      officerCode: session.code,
      officerDesignation: session.designation,
    },
  });
}
