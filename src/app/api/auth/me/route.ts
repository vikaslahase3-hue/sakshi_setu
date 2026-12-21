import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ user: null }, { status: 401 });
  const { exp, ...user } = session;
  return NextResponse.json({ user, expiresInHours: Math.round((exp - Date.now()) / 3600000) });
}
