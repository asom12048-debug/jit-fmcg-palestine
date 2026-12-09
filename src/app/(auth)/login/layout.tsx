import Link from "next/link";
import "./recovery-link.css";

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}<div className="hasad-recovery-link" dir="rtl"><Link href="/forgot-password">نسيت كلمة المرور؟</Link></div></>;
}
