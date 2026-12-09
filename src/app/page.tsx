import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function Home() {
 const session = await auth();
 if (!session?.user) redirect("/login");
 const { role } = session.user;
 redirect(role === "DRIVER" ? "/driver" : role === "RETAILER" ? "/retailer" : role === "ACCOUNTANT" ? "/accounting" : "/admin");
}
