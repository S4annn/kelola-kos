import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { waLogs, type OwnerSettings, type Property } from "@/db/schema";
import { DEFAULT_TEMPLATES, diffDays, remainOf } from "@/lib/billing";
import { loadAll, today } from "@/lib/server";
import { invoiceMessage, type MsgCtx } from "@/lib/messages";
import { DEFAULT_STAGES, gowaConf, gowaSend, normalizePhone } from "@/lib/whatsapp";

export type ReminderResult = { sent: number; failed: number; skipped: number; error?: string };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Kirim pengingat WhatsApp otomatis untuk satu kos sesuai tahap yang dipilih pemilik
 * (misalnya H-1 dan H+3). Setiap tagihan hanya dikirimi satu pesan per tahap; yang gagal dicoba lagi saat dijalankan ulang.
 * budget.left membatasi jumlah pesan per sekali jalan supaya tidak terlihat seperti spam.
 */
export async function runReminders(prop: Property, s: OwnerSettings, base: string, budget: { left: number }): Promise<ReminderResult> {
  const out: ReminderResult = { sent: 0, failed: 0, skipped: 0 };
  const conf = gowaConf(s);
  if (!s.waAuto || !conf) return out;
  const stages = new Set(s.waStages?.length ? s.waStages : DEFAULT_STAGES);
  const t = today();
  const d = await loadAll(prop.id);
  const ctx: MsgCtx = {
    today: t, prop, paid: d.paid,
    templates: { ...DEFAULT_TEMPLATES, ...(s.templates || {}) },
    tenant: (id) => d.tenants.find((x) => x.id === id),
    room: (id) => d.rooms.find((r) => r.id === id),
  } as MsgCtx;
  const active = new Set(d.contracts.filter((c) => c.status === "active").map((c) => c.tenantId));
  const due = d.invoices
    .filter((i) => i.status !== "void" && remainOf(i, d.paid) > 0 && active.has(i.tenantId) && stages.has(diffDays(i.due, t)))
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  if (!due.length) return out;
  const done = new Set((await db.select({ k: waLogs.invoiceId, s: waLogs.stage }).from(waLogs).where(and(eq(waLogs.propertyId, prop.id), eq(waLogs.status, "sent"), inArray(waLogs.invoiceId, due.map((i) => i.id))))).map((r) => `${r.k}:${r.s}`));
  const fast = process.env.ENABLE_DEV_LOGIN === "1";
  for (const i of due) {
    const stage = diffDays(i.due, t);
    if (done.has(`${i.id}:${stage}`)) continue;
    const tn = d.tenants.find((x) => x.id === i.tenantId);
    const phone = normalizePhone(tn?.phone || "");
    const log = (status: "sent" | "failed" | "skipped", error = "") =>
      db.insert(waLogs).values({ propertyId: prop.id, invoiceId: i.id, tenantId: i.tenantId, stage, phone, status, error })
        .onConflictDoUpdate({ target: [waLogs.invoiceId, waLogs.stage], set: { status, error, phone, at: new Date().toISOString() } });
    if (!phone) { await log("skipped", "Penghuni belum punya nomor WhatsApp"); out.skipped++; continue; }
    if (budget.left <= 0) { await log("skipped", "Batas pesan per hari tercapai"); out.skipped++; continue; }
    budget.left--;
    if (out.sent + out.failed > 0) await sleep(fast ? 30 : 1500 + Math.random() * 2000);
    const r = await gowaSend(conf, phone, invoiceMessage(ctx, i, base, "pengingat"));
    if (r.ok) { await log("sent"); out.sent++; }
    else {
      await log("failed", r.error); out.failed++;
      if (/tidak bisa dihubungi|tidak menjawab|password/.test(r.error)) { out.error = r.error; break; }
    }
  }
  return out;
}
