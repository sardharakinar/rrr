import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

function origins(url: string | undefined): string[] {
  if (!url) {
    return [];
  }
  try {
    const { protocol, host } = new URL(url);
    const ws = protocol === "https:" ? "wss:" : "ws:";
    return [`${protocol}//${host}`, `${ws}//${host}`];
  } catch {
    return [];
  }
}

const apiOrigins = [
  ...new Set([...origins(process.env.NEXT_PUBLIC_API_URL), ...origins(process.env.NEXT_PUBLIC_SOCKET_URL)]),
];
const servesHttps = (process.env.NEXT_PUBLIC_API_URL ?? "").startsWith("https:");

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "media-src 'self' blob:",
  `connect-src 'self' ${apiOrigins.join(" ")}`.trim(),
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(servesHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(servesHttps ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
];

const noIndexHeader = (value: string) => [{ key: "X-Robots-Tag", value }];

const privateRoutes = ["/admin/:path*", "/profile"];
const appRoutes = ["/chat/:path*", "/login", "/register", "/status"];

const nextConfig: NextConfig = {
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...privateRoutes.map((source) => ({ source, headers: noIndexHeader("noindex, nofollow") })),
      ...appRoutes.map((source) => ({ source, headers: noIndexHeader("noindex") })),
    ];
  },
  async redirects() {
    return [{ source: "/privacy", destination: "/privacy-policy", permanent: true }];
  },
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
