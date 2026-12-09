import { NextResponse, type NextRequest } from "next/server";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * Cek konfigurasi untuk membantu deploy. Hanya menampilkan ADA/TIDAK ADA,
 * tidak pernah menampilkan isi rahasia.
 */
export async function GET(req: NextRequest) {
  const has = (k: string) => Boolean(process.env[k]?.trim());
  const env = Object.fromEntries(["AUTH_SECRET", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN", "CRON_SECRET", "APP_URL", "PLATFORM_MIDTRANS_SERVER_KEY", "RESEND_API_KEY"].map((k) => [k, has(k) ? "ada" : "TIDAK ADA"]));
  const problems: string[] = [];
  for (const k of ["AUTH_SECRET", "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN"]) if (!has(k)) problems.push(`${k} belum diisi di Vercel (Settings > Environment Variables), lalu Redeploy.`);
  if (has("AUTH_GOOGLE_ID") && !process.env.AUTH_GOOGLE_ID!.trim().endsWith(".apps.googleusercontent.com")) problems.push("AUTH_GOOGLE_ID tidak berakhiran .apps.googleusercontent.com. Pastikan yang diisi Client ID, bukan Project ID.");
  if (has("TURSO_DATABASE_URL") && !/^(libsql|https):\/\//.test(process.env.TURSO_DATABASE_URL!.trim())) problems.push("TURSO_DATABASE_URL harus diawali libsql://");
  if (process.env.ENABLE_DEV_LOGIN) problems.push("ENABLE_DEV_LOGIN terisi. Hapus dari Vercel, ini hanya untuk tes lokal.");
  let database = "belum dicek";
  if (has("TURSO_DATABASE_URL")) {
    try {
      const { db } = await import("@/db");
      await db.run(sql`select 1 from user limit 1`);
      await db.run(sql`select 1 from booking limit 1`);
      database = "ok, tabel sudah ada";
    } catch (e) {
      const m = `${String((e as Error)?.message || e)} ${String((e as { cause?: Error })?.cause?.message || "")}`;
      database = /no such table/i.test(m) ? "terhubung, tapi TABEL BELUM DIBUAT" : /401|unauthor|token/i.test(m) ? "GAGAL: token Turso salah atau kedaluwarsa" : `GAGAL terhubung ke Turso (kode: ${String((e as { code?: string; cause?: { code?: string } })?.code || (e as { cause?: { code?: string } })?.cause?.code || "tidak diketahui")})`;
      problems.push(/no such table/i.test(m) ? "Jalankan dari laptop: TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... npx drizzle-kit push" : `Database: ${database}`);
    }
  }
  const origin = (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, "");
  return NextResponse.json({
    status: problems.length ? "ADA MASALAH" : "siap",
    masalah: problems,
    env,
    database,
    google: {
      "Authorized JavaScript origins": origin,
      "Authorized redirect URIs": `${origin}/api/auth/callback/google`,
      catatan: "Isi dua nilai ini persis sama di Google Cloud Console > APIs & Services > Credentials > OAuth client. Jika OAuth consent screen masih Testing, tambahkan emailmu di Test users.",
    },
  }, { headers: { "Cache-Control": "no-store" } });
}
