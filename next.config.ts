import type { NextConfig } from "next";

// Aplikasi ini sepenuhnya dinamis per pengguna, jadi Cache Components tidak dipakai.
const nextConfig: NextConfig = {
  poweredByHeader: false,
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
