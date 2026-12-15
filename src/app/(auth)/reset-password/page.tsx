import type { Metadata } from "next";
import { PasswordRecoveryForm } from "@/components/password-recovery-form";

export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };
export default function ResetPasswordPage() { return <PasswordRecoveryForm reset />; }
