import Link from "next/link";
import type { CSSProperties } from "react";
import "./recovery-link.css";
import "./warehouse-background.css";

const artwork = { "--hasad-warehouse-art": "url('/hasad/warehouse-login.webp')" } as CSSProperties;

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <div className="hasad-login-artwork" style={artwork}>{children}<div className="hasad-recovery-link" dir="rtl"><Link href="/forgot-password">نسيت كلمة المرور؟</Link></div></div>;
}
