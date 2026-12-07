import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;
const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
export function HomeIcon(p: IconProps){return <svg {...base} {...p}><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/></svg>}
export function BoxIcon(p: IconProps){return <svg {...base} {...p}><path d="m21 8-9 5-9-5"/><path d="m3 8 9-5 9 5v8l-9 5-9-5Z"/><path d="M12 13v8"/></svg>}
export function ReceiptIcon(p: IconProps){return <svg {...base} {...p}><path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>}
export function TruckIcon(p: IconProps){return <svg {...base} {...p}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/></svg>}
export function ChartIcon(p: IconProps){return <svg {...base} {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>}
export function ShieldIcon(p: IconProps){return <svg {...base} {...p}><path d="M12 3 4 6v5c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V6Z"/><path d="m9 12 2 2 4-5"/></svg>}
export function SparkIcon(p: IconProps){return <svg {...base} {...p}><path d="m12 3 1.3 4.1L17 9l-3.7 1.9L12 15l-1.3-4.1L7 9l3.7-1.9Z"/><path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7Z"/></svg>}
export function LogOutIcon(p: IconProps){return <svg {...base} {...p}><path d="M10 17l5-5-5-5M15 12H3M14 4h6v16h-6"/></svg>}
