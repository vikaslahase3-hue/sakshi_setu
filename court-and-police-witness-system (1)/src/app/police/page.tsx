import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import PoliceConsole from "./console";

export default async function PolicePage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "police") redirect("/court");
  const { exp: _exp, ...user } = session;
  return <PoliceConsole user={user} />;
}
