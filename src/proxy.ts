import { NextResponse, type NextRequest } from "next/server";

/**
 * Alamat deploy sementara Vercel (kelola-xxxx-....vercel.app) tidak terdaftar di Google,
 * sehingga login Google gagal dengan redirect_uri_mismatch. Alihkan ke alamat utama (APP_URL).
 */
export function proxy(req: NextRequest) {
  const app = process.env.APP_URL;
  if (!app || process.env.ENABLE_DEV_LOGIN) return NextResponse.next();
  let main: URL;
  try { main = new URL(app); } catch { return NextResponse.next(); }
  const host = req.headers.get("host") || "";
  if (host === main.host || !host.endsWith(".vercel.app") || req.nextUrl.pathname.startsWith("/api/midtrans") || req.nextUrl.pathname.startsWith("/api/cron")) return NextResponse.next();
  const to = new URL(req.nextUrl.pathname + req.nextUrl.search, main);
  return NextResponse.redirect(to, 308);
}

export const config = { matcher: ["/((?!_next/|favicon|.*\\.(?:png|svg|ico|webp|jpg)$).*)"] };
