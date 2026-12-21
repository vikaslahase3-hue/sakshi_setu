import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import CourtConsole from "./console";

export default async function CourtPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "court") redirect("/police");
  const { exp: _exp, ...user } = session;
  return <CourtConsole user={user} />;
}
