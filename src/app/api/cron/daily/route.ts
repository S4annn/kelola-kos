import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { runEngine, getSettings, today } from "@/lib/server";
import { runDetector, sendDigests } from "@/lib/detector";
import { effectivePlan } from "@/lib/plans";
import { runReminders } from "@/lib/reminders";

export const maxDuration = 300;

/** Dijalankan Vercel Cron setiap pagi 08.00 WIB: tagihan baru, denda, pemeriksaan, pengingat WhatsApp, email ringkasan. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new NextResponse("Unauthorized", { status: 401 });
  const all = await db.select().from(properties);
  let created = 0, failed = 0, alerts = 0, emailed = 0;
  const wa = { sent: 0, failed: 0, skipped: 0 };
  const budget = { left: 120 };
  const base = (process.env.APP_URL || req.nextUrl.origin).replace(/\/$/, "");
  const t = today();
  for (const p of all) {
    try { created += await runEngine(p); } catch (e) { failed++; console.error("cron", p.id, e); }
    const st = await getSettings(p.ownerId);
    const feat = effectivePlan(st, t).def.features;
    try { if (feat.detector) alerts += await runDetector(p); } catch (e) { console.error("detector", p.id, e); }
    try {
      if (feat.waAuto && st.waAuto) { const r = await runReminders(p, st, base, budget); wa.sent += r.sent; wa.failed += r.failed; wa.skipped += r.skipped; }
    } catch (e) { console.error("wa", p.id, e); }
  }
  try { emailed = await sendDigests(process.env.APP_URL || req.nextUrl.origin); } catch (e) { console.error("digest", e); }
  return NextResponse.json({ properties: all.length, created, failed, alerts, emailed, wa });
}
