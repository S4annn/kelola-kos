import type { Metadata, Viewport } from "next";
import { PwaRegister } from "@/components/pwa";
import { THEME_SCRIPT } from "@/components/theme";
import { getLang } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Juragan Kos: Aplikasi Manajemen Kos-kosan", template: "%s | Juragan Kos" },
  description: "Aplikasi manajemen kos-kosan untuk pemilik kos: denah kamar, data penghuni, tagihan sewa otomatis, pembayaran online, pengingat WhatsApp, laporan keuangan, dan akun penjaga kos.",
  keywords: ["aplikasi kos", "aplikasi manajemen kos", "aplikasi kos-kosan", "software kos", "tagihan kos", "pembukuan kos"],
  applicationName: "Juragan Kos",
  appleWebApp: { capable: true, title: "Juragan Kos", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#faf5ea" }, { media: "(prefers-color-scheme: dark)", color: "#0c1613" }],
  width: "device-width", initialScale: 1, viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-dvh">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
