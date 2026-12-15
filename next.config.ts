import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  devIndicators: false,
  async rewrites() {
    const origin = process.env.DAHAM_API_ORIGIN?.replace(/\/$/, "");
    return origin
      ? [{ source: "/api/v1/:path*", destination: `${origin}/api/v1/:path*` }]
      : [];
  },
};

export default config;
