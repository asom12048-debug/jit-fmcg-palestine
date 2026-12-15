import { getServerSession } from "next-auth";
import { authOptions } from "@/auth";
import { redirect } from "next/navigation";

export default async function Home() {
 const session = await getServerSession(authOptions);
 if (!session?.user) redirect("/login");
 const { role } = session.user;
 redirect(role === "DRIVER" ? "/driver" : role === "RETAILER" ? "/retailer" : role === "ACCOUNTANT" ? "/accounting" : "/admin");
}
