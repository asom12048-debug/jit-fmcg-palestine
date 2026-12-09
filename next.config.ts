import type { NextConfig } from "next";
import { contentSecurityPolicy, securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        ...securityHeaders,
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
      ],
    }, {
      source: "/register",
      headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=(), usb=()" }],
    }];
  },
};

export default nextConfig;
