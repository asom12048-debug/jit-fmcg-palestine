import { notFound } from "next/navigation";
import { DialogFocusBridge } from "@/components/dialog-focus-bridge";
import { ResilientRetailerStore } from "@/components/resilient-retailer-store";

export default function CatalogE2EPage() {
  if (process.env.NODE_ENV === "production" && process.env.PLAYWRIGHT_E2E !== "1") notFound();
  return <main className="container page-shell"><DialogFocusBridge/><ResilientRetailerStore/></main>;
}
