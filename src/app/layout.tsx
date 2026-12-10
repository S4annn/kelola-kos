import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Juragan Kos", template: "%s | Juragan Kos" },
  description: "Aplikasi untuk pemilik kos: denah kamar, penghuni, tagihan otomatis, pembayaran online, pengingat WhatsApp, dan laporan keuangan.",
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
