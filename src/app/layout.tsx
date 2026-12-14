import type { Metadata } from "next";
import { Toaster } from "sonner";
import { DialogFocusManager } from "@/components/ui/dialog-focus-manager";
import "./globals.css";
import "./professional.css";
import "./workspace-mobile.css";
import "./zawada-theme.css";

export const metadata: Metadata = {
  title: { default: "زوّادة | Zawada", template: "%s | زوّادة" },
  description: "زوّادة، منصة التوريد والتوزيع وإدارة التجارة اليومية",
  applicationName: "زوّادة",
  formatDetection: { telephone: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="zawada-theme">
        <DialogFocusManager />
        <Toaster richColors closeButton position="top-center" toastOptions={{ duration: 5000 }} />
        {children}
      </body>
    </html>
  );
}
