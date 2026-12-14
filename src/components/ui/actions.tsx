import Link from "next/link";
import type { ComponentProps, ComponentPropsWithoutRef } from "react";
import "./actions.css";

type Variant = "primary" | "secondary";
function actionClass(variant: Variant, extra?: string) { return ["btn", `btn-${variant}`, "zw-action", extra].filter(Boolean).join(" "); }
export function Button({ variant = "primary", className, type = "button", ...props }: ComponentPropsWithoutRef<"button"> & { variant?: Variant }) {
 return <button {...props} type={type} className={actionClass(variant, className)}/>;
}
export function ActionLink({ variant = "primary", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
 return <Link {...props} className={actionClass(variant, className)}/>;
}
export function Card({ className, ...props }: ComponentPropsWithoutRef<"article">) {
 return <article {...props} className={["card", "zw-card", className].filter(Boolean).join(" ")}/>;
}
