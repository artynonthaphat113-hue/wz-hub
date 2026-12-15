import type { NextConfig } from "next";

// เส้นทางลับเข้าหน้าแอดมิน — ตั้งค่าผ่าน env ADMIN_PATH (เช่น "wz-panel-8492x")
// อนุญาตเฉพาะตัวอักษร/ตัวเลข/_/- เพื่อกัน path injection
const ADMIN_PATH_RAW = process.env.ADMIN_PATH?.trim() ?? "";
const RESERVED_PATHS = new Set([
  "admin",
  "api",
  "server",
  "_next",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);
const ADMIN_PATH_VALID =
  /^[a-zA-Z0-9_-]{3,64}$/.test(ADMIN_PATH_RAW) &&
  !RESERVED_PATHS.has(ADMIN_PATH_RAW.toLowerCase());
const ADMIN_PATH = ADMIN_PATH_VALID ? ADMIN_PATH_RAW : "wz-secure-panel-fallback";
if (!ADMIN_PATH_VALID) {
  console.warn(
    "[wz-hub] ADMIN_PATH ไม่ได้ตั้งค่าหรือตั้งค่าไม่ถูกต้อง — ใช้ fallback path ลับชั่วคราว กรุณาตั้ง ADMIN_PATH ใน env"
  );
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    // เข้าหน้าแอดมินผ่าน /<ADMIN_PATH> เท่านั้น — /admin ตรงๆ ถูก proxy.ts ตอบ 404
    return [
      { source: `/${ADMIN_PATH}`, destination: "/admin" },
      { source: `/${ADMIN_PATH}/:path*`, destination: "/admin/:path*" },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
