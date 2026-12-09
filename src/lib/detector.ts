import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { alerts, properties, ownerSettings, users, activity, type Property } from "@/db/schema";
import { diffDays, remainOf, rp, fmtDate, todayIn } from "@/lib/billing";
import { loadAll, today } from "@/lib/server";
import { effectivePlan } from "@/lib/plans";

type Finding = { key: string; kind: string; severity: "high" | "medium" | "low"; title: string; detail: string; href?: string; amount?: number };
const wibDate = (iso: string) => todayIn("Asia/Jakarta", new Date(iso));
const wibHour = (iso: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hour12: false }).format(new Date(iso)));

/** Tindakan penjaga yang selalu dilaporkan ke pemilik. */
const RISKY: Record<string, { severity: Finding["severity"]; label: string }> = {
  reverse_payment: { severity: "high", label: "Pembayaran dibatalkan oleh penjaga" },
  void_invoice: { severity: "high", label: "Tagihan dibatalkan oleh penjaga" },
  waive_fee: { severity: "medium", label: "Denda dihapus oleh penjaga" },
  discount: { severity: "medium", label: "Potongan harga diberikan oleh penjaga" },
  price_below: { severity: "medium", label: "Harga sewa di bawah harga kamar" },
  checkout_refund: { severity: "medium", label: "Pengembalian deposit saat keluar oleh penjaga" },
  delete_expense: { severity: "medium", label: "Pengeluaran dihapus oleh penjaga" },
  room_status: { severity: "low", label: "Status kamar diubah oleh penjaga" },
};

/** Periksa satu kos dan simpan temuan baru. Temuan yang sama tidak dibuat dua kali. */
export async function runDetector(prop: Property) {
  const t = today();
  const d = await loadAll(prop.id);
  const acts = await db.select().from(activity).where(eq(activity.propertyId, prop.id));
  const staffName = (uid: string | null) => {
    const m = d.members.find((x) => x.userId === uid);
    return m ? m.name || m.email : acts.find((a) => a.actorId === uid)?.actorName || "penjaga";
  };
  const isStaff = (uid: string | null) => Boolean(uid && uid !== prop.ownerId);
  const f: Finding[] = [];

  // 1. Uang tunai yang dicatat penjaga tetapi belum disetor ke pemilik
  const held = d.payments.filter((p) => p.method === "tunai" && p.status === "ok" && !p.handoverId && isStaff(p.recordedBy));
  const byStaff = new Map<string, typeof held>();
  for (const p of held) byStaff.set(p.recordedBy!, [...(byStaff.get(p.recordedBy!) || []), p]);
  for (const [uid, list] of byStaff) {
    const oldest = list.reduce((a, b) => (wibDate(a.createdAt) < wibDate(b.createdAt) ? a : b));
    const age = diffDays(wibDate(oldest.createdAt), t);
    if (age < 3) continue;
    const sum = list.reduce((s, p) => s + p.amount, 0);
    f.push({ key: `cash-${uid}-${oldest.id}`, kind: "cash_held", severity: age > 7 ? "high" : "medium", amount: sum,
      title: `Uang tunai ${rp(sum)} dipegang ${staffName(uid)} belum disetor`, detail: `${list.length} pembayaran tunai sejak ${fmtDate(wibDate(oldest.createdAt))} (${age} hari).`, href: "/app/setoran" });
  }

  // 2. Tindakan berisiko oleh penjaga
  for (const a of acts) {
    const r = RISKY[a.action];
    if (!r || a.role !== "staff") continue;
    f.push({ key: `act-${a.id}`, kind: a.action, severity: r.severity, title: r.label, detail: `${a.actorName}: ${a.summary}`, amount: a.amount ?? undefined,
        href: a.entity === "invoice" ? `/app/tagihan/${a.entityId}` : a.entity === "payment" ? `/app/pembayaran/${a.entityId}` : a.entity === "tenant" ? `/app/penghuni/${a.entityId}` : a.entity === "room" ? `/app/kamar/${a.entityId}` : "/app/aktivitas" });
  }
  // 3. Pengeluaran besar oleh penjaga
  for (const a of acts) if (a.role === "staff" && a.action === "add_expense" && (a.amount || 0) >= 1_000_000)
    f.push({ key: `exp-${a.id}`, kind: "big_expense", severity: "medium", amount: a.amount!, title: `Pengeluaran besar dicatat penjaga`, detail: `${a.actorName}: ${a.summary}`, href: "/app/keuangan" });

  // 4. Pembayaran bertanggal mundur atau dicatat larut malam oleh penjaga
  for (const p of d.payments) {
    if (!isStaff(p.recordedBy) || p.status !== "ok") continue;
    const tn = d.tenants.find((x) => x.id === p.tenantId)?.name || "";
    const back = diffDays(p.date, wibDate(p.createdAt));
    if (back > 3) f.push({ key: `back-${p.id}`, kind: "backdated", severity: "medium", amount: p.amount, title: `Pembayaran dicatat dengan tanggal mundur ${back} hari`, detail: `${tn}, ${p.no}, tanggal ${fmtDate(p.date)} dicatat ${fmtDate(wibDate(p.createdAt))} oleh ${staffName(p.recordedBy)}.`, href: `/app/pembayaran/${p.id}` });
    const h = wibHour(p.createdAt);
    if (h >= 22 || h < 5) f.push({ key: `night-${p.id}`, kind: "night", severity: "low", amount: p.amount, title: `Pembayaran dicatat pukul ${String(h).padStart(2, "0")}.xx`, detail: `${tn}, ${p.no}, oleh ${staffName(p.recordedBy)}.`, href: `/app/pembayaran/${p.id}` });
  }

  // 5. Kamar terlalu lama berstatus perbaikan (bisa jadi disewakan tanpa dicatat)
  for (const r of d.rooms) {
    if (r.status !== "maintenance" || !r.statusSince) continue;
    const age = diffDays(r.statusSince, t);
    if (age > 14) f.push({ key: `mt-${r.id}-${r.statusSince}`, kind: "long_maintenance", severity: "medium", title: `Kamar ${r.number} sudah ${age} hari berstatus perbaikan`, detail: "Pastikan kamar memang sedang diperbaiki dan tidak dihuni tanpa dicatat.", href: `/app/kamar/${r.id}` });
  }

  // 6. Tunggakan lebih dari 30 hari
  for (const i of d.invoices) {
    const r = remainOf(i, d.paid);
    if (r <= 0 || diffDays(i.due, t) <= 30) continue;
    const tn = d.tenants.find((x) => x.id === i.tenantId)?.name || "";
    f.push({ key: `od-${i.id}`, kind: "overdue", severity: "medium", amount: r, title: `Tunggakan ${tn} lewat ${diffDays(i.due, t)} hari`, detail: `${i.no}, sisa ${rp(r)}.`, href: `/app/tagihan/${i.id}` });
  }

  // 7. Pengajuan keluar dari portal penghuni
  for (const c of d.contracts) if (c.status === "active" && c.noticeRequest && !c.endDate) {
    const tn = d.tenants.find((x) => x.id === c.tenantId)?.name || "";
    f.push({ key: `nr-${c.id}-${c.noticeRequest.at}`, kind: "notice_request", severity: "low", title: `${tn} mengajukan keluar ${fmtDate(c.noticeRequest.date)}`, detail: c.noticeRequest.note || "Diajukan lewat portal penghuni.", href: `/app/penghuni/${c.tenantId}` });
  }

  if (f.length) {
    for (let i = 0; i < f.length; i += 40) await db.insert(alerts).values(f.slice(i, i + 40).map((x) => ({ ...x, propertyId: prop.id }))).onConflictDoNothing();
  }
  return f.length;
}

/** Kirim ringkasan temuan baru ke email pemilik (butuh RESEND_API_KEY). */
export async function sendDigests(baseUrl: string) {
  const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
  if (!key || !from) return 0;
  const owners = await db.select({ u: users, s: ownerSettings }).from(ownerSettings).innerJoin(users, eq(users.id, ownerSettings.userId)).where(eq(ownerSettings.digestEmail, true));
  let sent = 0;
  for (const { u, s } of owners) {
    if (!u.email || !effectivePlan(s, today()).def.features.detector) continue;
    const props = await db.select().from(properties).where(eq(properties.ownerId, u.id));
    if (!props.length) continue;
    const fresh = await db.select().from(alerts).where(and(inArray(alerts.propertyId, props.map((p) => p.id)), isNull(alerts.emailedAt), isNull(alerts.reviewedAt)));
    if (!fresh.length) continue;
    const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const rows = fresh.sort((a, b) => (a.severity === "high" ? -1 : b.severity === "high" ? 1 : 0)).slice(0, 30).map((a) =>
      `<li style="margin:0 0 10px"><b>${esc(props.find((p) => p.id === a.propertyId)?.name || "")}: ${esc(a.title)}</b><br><span style="color:#625a51">${esc(a.detail)}</span></li>`).join("");
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: u.email, subject: `Juragan Kos: ${fresh.length} hal perlu dicek`, html: `<p>Pemeriksaan pagi menemukan ${fresh.length} hal yang perlu kamu cek:</p><ul>${rows}</ul><p><a href="${baseUrl}/app/periksa">Buka halaman pemeriksaan</a></p>` }),
    });
    if (res.ok) {
      await db.update(alerts).set({ emailedAt: new Date().toISOString() }).where(inArray(alerts.id, fresh.map((a) => a.id)));
      sent++;
    }
  }
  return sent;
}
