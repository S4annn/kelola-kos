import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Juragan Kos", template: "%s | Juragan Kos" },
  description: "Aplikasi untuk pemilik kos: denah kamar, penghuni, tagihan otomatis, pembayaran online, pengingat WhatsApp, dan laporan keuangan.",
};
export const viewport: Viewport = { themeColor: "#f3ecdc", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
