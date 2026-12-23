import { redirect } from "next/navigation";
import { getSession, homePath } from "@/lib/guards";

/** Also the installed app's start page and where sign-in lands: sends each role to its own home. */
export default async function Home() {
  const session = await getSession();
  redirect(session ? homePath(session.user.role) : "/login");
}
