import { NextResponse } from "next/server";
import { ensureSeed, findUserByCode } from "@/lib/seed";
import { createToken, cookieOptions, SESSION_COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { code?: string; pin?: string; role?: string };
  if (!body.code || !body.pin) {
    return NextResponse.json({ error: "कोड आणि पिन भरा." }, { status: 400 });
  }

  await ensureSeed();
  const user = await findUserByCode(body.code);
  if (!user || user.pin !== String(body.pin).trim()) {
    return NextResponse.json({ error: "चुकीचा कोड किंवा पिन." }, { status: 401 });
  }
  if (body.role && user.role !== body.role) {
    return NextResponse.json({ error: "हा कोड या विभागासाठी नाही." }, { status: 403 });
  }

  const res = NextResponse.json({
    user: {
      id: user.id,
      code: user.code,
      name: user.name,
      role: user.role,
      designation: user.designation,
      station: user.station,
    },
    redirectTo: user.role === "court" ? "/court" : "/police",
  });
  res.cookies.set(SESSION_COOKIE, createToken({
    id: user.id,
    code: user.code,
    name: user.name,
    role: user.role as "court" | "police",
    designation: user.designation,
    station: user.station,
  }), cookieOptions);
  return res;
}
