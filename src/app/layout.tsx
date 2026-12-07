import type { Metadata } from "next";
import { Toaster } from "sonner";
import { DialogFocusManager } from "@/components/ui/dialog-focus-manager";
import "./globals.css";

export const metadata: Metadata = {
  title: "JIT فلسطين",
  description: "منصة توزيع سلع استهلاكية",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <DialogFocusManager />
        <Toaster richColors position="top-center" />
        {children}
      </body>
    </html>
  );
}
