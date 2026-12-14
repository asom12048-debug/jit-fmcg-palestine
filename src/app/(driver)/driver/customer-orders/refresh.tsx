"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/actions";
export function CustomerOrdersRefresh() {
 const router = useRouter();
 useEffect(() => {
  const refresh = () => { if (document.visibilityState === "visible") router.refresh(); };
  const timer = window.setInterval(refresh, 15000);
  document.addEventListener("visibilitychange", refresh);
  return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
 }, [router]);
 return <Button variant="secondary" onClick={() => router.refresh()}>تحديث الطلبات</Button>;
}
