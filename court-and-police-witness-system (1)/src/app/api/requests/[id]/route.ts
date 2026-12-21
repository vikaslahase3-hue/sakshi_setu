import { NextResponse } from "next/server";
import { db } from "@/db";
import { requests } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { ensureSeed } from "@/lib/seed";
import type { Requisition, Witness, UpdateEntry } from "@/lib/format";

type Ctx = { params: Promise<{ id: string }> };

const EDITABLE = [
  "status",
  "escortOfficer",
  "vehicleNo",
  "departureTime",
  "policeRemarks",
  "witnesses",
  "query",
  "hearingDate",
  "hearingTime",
  "courtName",
  "caseType",
  "crNo",
  "ccNo",
  "sections",
  "complainant",
  "accused",
] as const;

export async function PATCH(req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "सत्र संपले." }, { status: 401 });
  await ensureSeed();

  const { id } = await ctx.params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) {
    return NextResponse.json({ error: "चुकीचा क्रमांक." }, { status: 400 });
  }

  const existing = await db.select().from(requests).where(eq(requests.id, numericId)).limit(1);
  const row = existing[0];
  if (!row) return NextResponse.json({ error: "निवेदन सापडले नाही." }, { status: 404 });

  const allowed = session.role === "police";
  const courtOwner = session.role === "court" && row.courtOfficerId === session.id;
  if (!allowed && !courtOwner) {
    return NextResponse.json({ error: "आपल्याला हे निवेदन बदलण्याचा अधिकार नाही." }, { status: 403 });
  }

  const b = (await req.json().catch(() => ({}))) as Partial<Requisition> & { note?: string };
  const patch: Record<string, unknown> = {};
  for (const key of EDITABLE) {
    if (b[key] !== undefined) patch[key] = b[key];
  }

  const entries: UpdateEntry[] = [];
  const at = new Date().toISOString();
  if (b.note?.trim()) {
    entries.push({ at, by: session.name, role: session.role, text: b.note.trim() });
  } else if (b.status && b.status !== row.status) {
    entries.push({
      at,
      by: session.name,
      role: session.role,
      text: `स्थिती बदलून "${b.status}" केली.`,
    });
  }

  if (entries.length) {
    patch.updates = [...(row.updates as UpdateEntry[]), ...entries];
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ item: row as unknown as Requisition });
  }

  const updated = await db
    .update(requests)
    .set(patch as never)
    .where(and(eq(requests.id, numericId)))
    .returning();

  return NextResponse.json({ item: updated[0] as unknown as Requisition });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const session = await getSession();
  if (!session || session.role !== "court") {
    return NextResponse.json({ error: "अनधिकृत." }, { status: 403 });
  }
  const { id } = await ctx.params;
  const numericId = Number(id);
  const existing = await db.select().from(requests).where(eq(requests.id, numericId)).limit(1);
  const row = existing[0];
  if (!row) return NextResponse.json({ error: "निवेदन सापडले नाही." }, { status: 404 });
  if (row.courtOfficerId !== session.id) {
    return NextResponse.json({ error: "फक्त स्वतःचे निवेदन रद्द करता येईल." }, { status: 403 });
  }
  if (row.status !== "pending") {
    return NextResponse.json(
      { error: "निवेदन पोलीस विभागाकडून स्वीकृत झाले असल्याने रद्द करता येणार नाही." },
      { status: 409 },
    );
  }
  await db.delete(requests).where(eq(requests.id, numericId));
  return NextResponse.json({ ok: true });
}

export type { Requisition, Witness };
