import type { Metadata } from "next";
import { Toaster } from "sonner";
import { DialogFocusManager } from "@/components/ui/dialog-focus-manager";
import "./globals.css";
import "./professional.css";
import "./workspace-mobile.css";

export const metadata: Metadata = {
  title: { default: "JIT فلسطين", template: "%s | JIT فلسطين" },
  description: "منصة تشغيل وتوزيع موثوقة للتجارة اليومية",
  applicationName: "JIT فلسطين",
  formatDetection: { telephone: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <DialogFocusManager />
        <Toaster richColors closeButton position="top-center" toastOptions={{ duration: 5000 }} />
        {children}
      </body>
    </html>
  );
}
