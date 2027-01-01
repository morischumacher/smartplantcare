import type { NextConfig } from "next";

// Sicherheits-Header nach Mo’s Standard (Test: tests/server.int.test.mjs). CSP folgt separat.
const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Seit Loop 4 liegen Räume und Archiv unter Zuhause.
  async redirects() {
    return [
      { source: "/settings/rooms", destination: "/rooms", permanent: true },
      { source: "/settings/archive", destination: "/rooms/archive", permanent: true },
    ];
  },
  // Kein Teil-Vorrendern (cacheComponents/PPR): verträgt sich nicht mit der Nonce-CSP (Entscheidung Moritz, 2026-12-10).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
