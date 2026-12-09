import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { runEngine, getSettings, today } from "@/lib/server";
import { runDetector, sendDigests } from "@/lib/detector";
import { effectivePlan } from "@/lib/plans";

/** Dijalankan Vercel Cron setiap hari: buat tagihan baru dan hitung denda untuk semua kos. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Unauthorized", { status: 401 });
  const all = await db.select().from(properties);
  let created = 0, failed = 0, alerts = 0, emailed = 0;
  const t = today();
  for (const p of all) {
    try { created += await runEngine(p); } catch (e) { failed++; console.error("cron", p.id, e); }
    try {
      if (effectivePlan(await getSettings(p.ownerId), t).def.features.detector) alerts += await runDetector(p);
    } catch (e) { console.error("detector", p.id, e); }
  }
  try { emailed = await sendDigests(process.env.APP_URL || req.nextUrl.origin); } catch (e) { console.error("digest", e); }
  return NextResponse.json({ properties: all.length, created, failed, alerts, emailed });
}
