import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { runEngine } from "@/lib/server";

/** Dijalankan Vercel Cron setiap hari: buat tagihan baru dan hitung denda untuk semua kos. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Unauthorized", { status: 401 });
  const all = await db.select().from(properties);
  let created = 0, failed = 0;
  for (const p of all) {
    try { created += await runEngine(p); } catch (e) { failed++; console.error("cron", p.id, e); }
  }
  return NextResponse.json({ properties: all.length, created, failed });
}
