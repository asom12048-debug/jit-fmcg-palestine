import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await auth();

  if (!session?.user) {
    return redirect("/login");
  }

  const { role } = session.user;
  redirect(role === "DRIVER" ? "/driver" : role === "RETAILER" ? "/retailer" : "/admin");
}
