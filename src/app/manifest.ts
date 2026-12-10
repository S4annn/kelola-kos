import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Juragan Kos",
    short_name: "Juragan Kos",
    description: "Kelola kos dari HP: kamar, penghuni, tagihan otomatis, pembayaran online, dan pemeriksaan harian.",
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#faf5ea",
    theme_color: "#0e6b57",
    lang: "id",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Catat pembayaran", url: "/app/bayar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Check-in penghuni", url: "/app/checkin", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Denah kamar", url: "/app/kamar", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
