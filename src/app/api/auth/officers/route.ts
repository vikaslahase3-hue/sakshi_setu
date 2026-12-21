import { NextResponse } from "next/server";
import { ensureSeed } from "@/lib/seed";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq, and } from "drizzle-orm";

// Officer list depends on the seeded database — never statically optimise it.
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const role = new URL(req.url).searchParams.get("role");
  await ensureSeed();
  const rows = await db
    .select({
      code: users.code,
      name: users.name,
      role: users.role,
      designation: users.designation,
      station: users.station,
    })
    .from(users)
    .where(and(eq(users.active, true), role ? eq(users.role, role) : undefined));
  return NextResponse.json({ officers: rows });
}
