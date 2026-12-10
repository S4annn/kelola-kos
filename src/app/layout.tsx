import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Juragan Kos: Aplikasi Manajemen Kos-kosan", template: "%s | Juragan Kos" },
  description: "Aplikasi manajemen kos-kosan untuk pemilik kos: denah kamar, data penghuni, tagihan sewa otomatis, pembayaran online, pengingat WhatsApp, laporan keuangan, dan akun penjaga kos.",
  keywords: ["aplikasi kos", "aplikasi manajemen kos", "aplikasi kos-kosan", "software kos", "tagihan kos", "pembukuan kos"],
  applicationName: "Juragan Kos",
  appleWebApp: { capable: true, title: "Juragan Kos", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = { themeColor: "#faf5ea", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
