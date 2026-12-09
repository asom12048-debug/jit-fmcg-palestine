import type { NextConfig } from "next";
import { contentSecurityPolicy, securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [...securityHeaders, { key: "Content-Security-Policy", value: contentSecurityPolicy }] },
      { source: "/driver", headers: [{ key: "Content-Security-Policy", value: contentSecurityPolicy + "; frame-src https://<scrubbed-url-domain>" }] },
      ...["/register", "/driver/shops"].map(source => ({ source, headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" }] })),
    ];
  },
};
export default nextConfig;
