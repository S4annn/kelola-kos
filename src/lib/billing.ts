/**
 * Logika tagihan murni (tanpa database) supaya bisa diuji.
 * Semua tanggal berupa string "YYYY-MM-DD" dalam zona waktu kos (WIB).
 * Semua uang berupa bilangan bulat rupiah.
 */

export type ItemKind = "rent" | "deposit" | "late_fee" | "charge" | "discount" | "electricity" | "water";
export type Item = { kind: ItemKind; desc: string; amount: number };
export type Alloc = { inv: string; amt: number };
export type TicketLog = { d: string; s: string; n?: string };
export type CheckoutInfo = { dep: number; used: number; refund: number; owe: number; date: string; credit?: number };

export type PropRules = {
  id: string;
  dueMode: "move_in" | "fixed";
  dueDay: number;
  graceDays: number;
  lateType: "none" | "flat" | "per_day";
  lateValue: number;
  lateCap: number;
};
export type ContractLike = {
  id: string;
  propertyId: string;
  tenantId: string;
  roomId: string;
  start: string;
  months: number;
  price: number;
  deposit: number;
  dueDay: number;
  status: "active" | "ended";
  depositHeld: number;
  endDate: string | null;
};
export type InvoiceLike = {
  id: string;
  propertyId: string;
  contractId: string;
  tenantId: string;
  roomId: string;
  no: string;
  type: "rent" | "other" | "checkout";
  periodStart: string;
  periodEnd: string;
  due: string;
  items: Item[];
  status: "open" | "void";
  waived: boolean;
};
export type PaymentLike = {
  id: string;
  tenantId: string;
  amount: number;
  alloc: Alloc[];
  status: "ok" | "reversed";
  method: string;
  date: string;
};

/* ---------- tanggal ---------- */
export const periodLabel = (months: number) => (months === 1 ? "Bulanan" : months === 12 ? "Tahunan" : `${months} bulan`);
export const MONTH_OPTIONS = Array.from({ length: 12 }, (_, k) => k + 1);
const pad = (n: number) => String(n).padStart(2, "0");
export const parts = (s: string) => s.split("-").map(Number) as [number, number, number];
export function todayIn(tz = "Asia/Jakarta", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
/** Tanggal di bulan (y, m) dengan hari d, dipotong ke akhir bulan bila bulan itu lebih pendek. m boleh di luar 1..12. */
export function mk(y: number, m: number, d: number): string {
  const t = new Date(Date.UTC(y, m - 1, 1));
  const yy = t.getUTCFullYear(), mm = t.getUTCMonth() + 1;
  const dm = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return `${yy}-${pad(mm)}-${pad(Math.min(d, dm))}`;
}
export function addDays(s: string, n: number): string {
  const [y, m, d] = parts(s);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
const dayNo = (s: string) => { const [y, m, d] = parts(s); return Date.UTC(y, m - 1, d) / 864e5; };
/** b - a dalam hari */
export const diffDays = (a: string, b: string) => dayNo(b) - dayNo(a);
export const daysInMonth = (s: string) => { const [y, m] = parts(s); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
export const ym = (s: string) => s.slice(0, 7);

export const firstAnchor = (c: Pick<ContractLike, "dueDay">, s: string) => {
  const [y, m] = parts(s);
  let a = mk(y, m, c.dueDay);
  if (a < s) a = mk(y, m + 1, c.dueDay);
  return a;
};
export const nextAnchor = (c: Pick<ContractLike, "dueDay" | "months">, s: string) => {
  const [y, m] = parts(s);
  return mk(y, m + Math.min(12, Math.max(1, c.months || 1)), c.dueDay);
};
export const periodEnd = (c: Pick<ContractLike, "dueDay" | "months">, s: string) => addDays(nextAnchor(c, s), -1);

/* ---------- uang ---------- */
export const total = (i: Pick<InvoiceLike, "items">) => i.items.reduce((s, x) => s + (x.amount || 0), 0);
export function paidMap(payments: PaymentLike[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const p of payments) if (p.status !== "reversed") for (const a of p.alloc) m.set(a.inv, (m.get(a.inv) || 0) + a.amt);
  return m;
}
export const remainOf = (i: Pick<InvoiceLike, "id" | "items" | "status">, paid: Map<string, number>) =>
  i.status === "void" ? 0 : Math.max(0, total(i) - (paid.get(i.id) || 0));
export const leftOf = (p: Pick<PaymentLike, "amount" | "alloc">) => p.amount - p.alloc.reduce((s, a) => s + a.amt, 0);

export function prorata(price: number, start: string, days: number) {
  return Math.ceil(((price / daysInMonth(start)) * days) / 1000) * 1000;
}

export function lateFeeFor(rules: PropRules, inv: Pick<InvoiceLike, "due">, today: string): { fee: number; days: number } {
  if (rules.lateType === "none" || !rules.lateValue) return { fee: 0, days: 0 };
  const d = diffDays(addDays(inv.due, rules.graceDays || 0), today);
  if (d <= 0) return { fee: 0, days: 0 };
  let f = rules.lateType === "flat" ? rules.lateValue : rules.lateValue * d;
  if (rules.lateCap) f = Math.min(f, rules.lateCap);
  return { fee: f, days: d };
}

/**
 * Kontrak baru: hitung periode dan rincian tagihan pertama.
 * Penghuni lama: bila periode berjalan sudah dibayar, tagihan pertama adalah periode berikutnya;
 * bila belum, tagihan periode berjalan jatuh tempo hari ini (tanpa denda mundur).
 */
export function firstInvoicePlan(
  c: Pick<ContractLike, "start" | "dueDay" | "months" | "price" | "deposit">,
  opts: { existingTenant: boolean; currentPaid?: boolean; today: string; roomNo: string },
): { start: string; end: string; due: string; items: Item[] } {
  const desc = rentDesc(opts.roomNo, c.months);
  if (opts.existingTenant) {
    let s = firstAnchor(c, c.start);
    while (nextAnchor(c, s) <= opts.today) s = nextAnchor(c, s);
    if (opts.currentPaid && s <= opts.today) s = nextAnchor(c, s);
    return { start: s, end: periodEnd(c, s), due: s < opts.today ? opts.today : s, items: [{ kind: "rent", desc, amount: c.price }] };
  }
  const items: Item[] = [];
  const a = firstAnchor(c, c.start);
  let end: string;
  if (a !== c.start) {
    const days = diffDays(c.start, a);
    end = addDays(a, -1);
    items.push({ kind: "rent", desc: `${desc}, prorata ${days} hari`, amount: prorata(c.price, c.start, days) });
  } else {
    end = periodEnd(c, c.start);
    items.push({ kind: "rent", desc, amount: c.price });
  }
  if (c.deposit > 0) items.push({ kind: "deposit", desc: "Deposit, dikembalikan saat keluar", amount: c.deposit });
  return { start: c.start, end, due: c.start, items };
}
export const rentDesc = (roomNo: string, months: number) => `Sewa kamar ${roomNo}${months === 1 ? "" : ` (${periodLabel(months).toLowerCase()})`}`;
/** Harga sewa untuk n bulan: pakai harga paket 3/6/12 bulan bila diisi, selain itu harga bulanan x n. */
export function priceFor(monthly: number, months: number, pkg: { p3?: number; p6?: number; p12?: number } = {}) {
  const k = months === 3 ? pkg.p3 : months === 6 ? pkg.p6 : months === 12 ? pkg.p12 : 0;
  return k || monthly * months;
}
export const rentInvoiceId = (contractId: string, start: string) => `r-${contractId}-${start}`;

/** Bagikan sisa uang sebuah pembayaran ke tagihan terbuka, yang paling lama dulu. Mengubah p.alloc. */
export function allocate(p: PaymentLike, open: InvoiceLike[], paid: Map<string, number>, first?: string) {
  let rest = leftOf(p);
  const list = [...open].filter((i) => i.tenantId === p.tenantId && remainOf(i, paid) > 0).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.no < b.no ? -1 : 1));
  if (first) { const k = list.findIndex((x) => x.id === first); if (k > 0) list.unshift(list.splice(k, 1)[0]); }
  let changed = false;
  for (const inv of list) {
    if (rest <= 0) break;
    const a = Math.min(remainOf(inv, paid), rest);
    if (a > 0) {
      p.alloc.push({ inv: inv.id, amt: a });
      paid.set(inv.id, (paid.get(inv.id) || 0) + a);
      rest -= a;
      changed = true;
    }
  }
  return changed;
}

export type EnginePlan = { created: InvoiceLike[]; updatedInvoices: InvoiceLike[]; updatedPayments: PaymentLike[] };

/**
 * Jalankan aturan harian untuk satu kos: buat tagihan periode berikutnya (H-7),
 * hitung denda, dan pakai saldo lebih bayar. Tidak mengubah argumen; mengembalikan perubahan.
 */
export function planEngine(args: {
  rules: PropRules;
  contracts: ContractLike[];
  invoices: InvoiceLike[];
  payments: PaymentLike[];
  roomNo: (roomId: string) => string;
  nextNo: () => string;
  today: string;
}): EnginePlan {
  const { rules, today } = args;
  const invs = args.invoices.map((i) => ({ ...i, items: i.items.map((x) => ({ ...x })) }));
  const pays = args.payments.map((p) => ({ ...p, alloc: p.alloc.map((a) => ({ ...a })) }));
  const byId = new Map(invs.map((i) => [i.id, i]));
  const created: InvoiceLike[] = [];
  const touched = new Set<string>();

  for (const c of args.contracts) {
    if (c.status !== "active") continue;
    const own = invs.filter((i) => i.contractId === c.id && i.type === "rent");
    let last = own.reduce((m, i) => (i.periodEnd > m ? i.periodEnd : m), "");
    if (!last) continue;
    for (let k = 0; k < 120; k++) {
      const s = addDays(last, 1);
      if (c.endDate && s > c.endDate) break;
      if (diffDays(today, s) > 7) break;
      const e = periodEnd(c, s);
      const id = rentInvoiceId(c.id, s);
      if (!byId.has(id)) {
        const inv: InvoiceLike = {
          id, propertyId: c.propertyId, contractId: c.id, tenantId: c.tenantId, roomId: c.roomId, no: args.nextNo(),
          type: "rent", periodStart: s, periodEnd: e, due: s, status: "open", waived: false,
          items: [{ kind: "rent", desc: rentDesc(args.roomNo(c.roomId), c.months), amount: c.price }],
        };
        invs.push(inv); byId.set(id, inv); created.push(inv);
      }
      last = e;
    }
  }

  const paid = paidMap(pays);
  for (const inv of invs) {
    if (inv.type !== "rent" || inv.status === "void" || inv.waived) continue;
    const it = inv.items.find((x) => x.kind === "late_fee");
    const base = total(inv) - (it ? it.amount : 0) - (paid.get(inv.id) || 0);
    if (base <= 0) continue;
    const { fee, days } = lateFeeFor(rules, inv, today);
    if (fee <= 0) continue;
    const desc = rules.lateType === "flat" ? "Denda keterlambatan" : `Denda keterlambatan ${days} hari`;
    if (it) { if (fee > it.amount) { it.amount = fee; it.desc = desc; touched.add(inv.id); } }
    else { inv.items.push({ kind: "late_fee", desc, amount: fee }); touched.add(inv.id); }
  }

  const updatedPayments: PaymentLike[] = [];
  const open = invs.filter((i) => i.status !== "void");
  for (const p of pays) {
    if (p.status === "reversed" || leftOf(p) <= 0) continue;
    if (allocate(p, open, paid)) updatedPayments.push(p);
  }

  const createdIds = new Set(created.map((c) => c.id));
  return {
    created,
    updatedInvoices: invs.filter((i) => touched.has(i.id) && !createdIds.has(i.id)),
    updatedPayments,
  };
}

/* ---------- keluar kos ---------- */
export const depositItem = (i: Pick<InvoiceLike, "items">) => i.items.find((x) => x.kind === "deposit");
export function depositPaidOn(i: InvoiceLike, paid: Map<string, number>) {
  const d = depositItem(i);
  if (!d || i.status === "void") return 0;
  return Math.max(0, Math.min(d.amount, (paid.get(i.id) || 0) - (total(i) - d.amount)));
}
export function depositPaid(c: ContractLike, invs: InvoiceLike[], paid: Map<string, number>) {
  if (c.depositHeld) return c.depositHeld;
  return invs.filter((i) => i.contractId === c.id).reduce((s, i) => s + depositPaidOn(i, paid), 0);
}
export const unpaidDeposit = (i: InvoiceLike, paid: Map<string, number>) => {
  const d = depositItem(i);
  return d && i.status !== "void" ? d.amount - depositPaidOn(i, paid) : 0;
};
/**
 * Ringkasan keluar kos: tunggakan (tanpa deposit yang belum dibayar dan tanpa periode setelah tanggal keluar)
 * dilunasi dari saldo lebih bayar dulu, lalu dari deposit. Sisa deposit dan sisa saldo dikembalikan.
 */
export function checkoutSummary(c: ContractLike, invs: InvoiceLike[], paid: Map<string, number>, date: string, deductions: number, credit = 0) {
  const dep = depositPaid(c, invs, paid);
  const owe = invs
    .filter((i) => i.contractId === c.id && i.status !== "void" && !(i.type === "rent" && i.periodStart > date && !(paid.get(i.id) || 0)))
    .reduce((s, i) => s + Math.max(0, remainOf(i, paid) - unpaidDeposit(i, paid)), 0);
  const need = owe + deductions;
  const fromCredit = Math.min(credit, need);
  const used = Math.min(dep, need - fromCredit);
  return { dep, owe, deductions, credit, fromCredit, used, refund: dep - used + credit - fromCredit, still: need - fromCredit - used };
}

/* ---------- tampilan ---------- */
export type InvStatus = { label: string; tone: "ok" | "late" | "warn" | "mute"; key: "void" | "paid" | "late" | "partial" | "due" | "upcoming" };
export function invoiceStatus(i: InvoiceLike, paid: Map<string, number>, today: string): InvStatus {
  if (i.status === "void") return { label: "Dibatalkan", tone: "mute", key: "void" };
  const r = remainOf(i, paid);
  if (r <= 0) return { label: "Lunas", tone: "ok", key: "paid" };
  const d = diffDays(i.due, today);
  if (d > 0) return { label: `Telat ${d} hari`, tone: "late", key: "late" };
  if ((paid.get(i.id) || 0) > 0) return { label: "Dibayar sebagian", tone: "warn", key: "partial" };
  if (d === 0) return { label: "Jatuh tempo hari ini", tone: "warn", key: "due" };
  return { label: `Jatuh tempo ${fmtDate(i.due)}`, tone: "mute", key: "upcoming" };
}
export const BLN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const BLNF = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const fmtDate = (s?: string | null) => { if (!s) return "-"; const [y, m, d] = parts(s); return `${d} ${BLN[m - 1]} ${y}`; };
export const fmtMonth = (s: string) => { const [y, m] = parts(s.length === 7 ? s + "-01" : s); return `${BLNF[m - 1]} ${y}`; };
export const rp = (n: number) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n || 0)).toLocaleString("id-ID");
export const toInt = (v: unknown) => { const n = parseInt(String(v ?? "").replace(/[^\d]/g, ""), 10); return isNaN(n) ? 0 : n; };

export function terbilang(n: number): string {
  const a = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
  const f = (x: number): string =>
    x < 12 ? a[x] : x < 20 ? f(x - 10) + " belas" : x < 100 ? f(Math.floor(x / 10)) + " puluh " + f(x % 10)
    : x < 200 ? "seratus " + f(x - 100) : x < 1000 ? f(Math.floor(x / 100)) + " ratus " + f(x % 100)
    : x < 2000 ? "seribu " + f(x - 1000) : x < 1e6 ? f(Math.floor(x / 1000)) + " ribu " + f(x % 1000)
    : x < 1e9 ? f(Math.floor(x / 1e6)) + " juta " + f(x % 1e6) : f(Math.floor(x / 1e9)) + " miliar " + f(x % 1e9);
  n = Math.floor(Math.abs(n));
  const s = n ? f(n).replace(/\s+/g, " ").trim() : "nol";
  return s.charAt(0).toUpperCase() + s.slice(1) + " rupiah";
}

export function waLink(phone: string | null | undefined, text: string) {
  let p = String(phone || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "62" + p.slice(1);
  else if (p.startsWith("8")) p = "62" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}
export const fillTemplate = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
export const DEFAULT_TEMPLATES = {
  tagihan:
    "Halo {nama}, tagihan kamar {kamar} di {kos} untuk {periode} sebesar {total} jatuh tempo {jatuh_tempo}. Sisa yang perlu dibayar: {sisa}.\n\nRincian dan cara bayar: {link_bayar}\nBisa juga transfer ke {rekening} lalu kirim bukti di chat ini. Terima kasih.",
  telat:
    "Halo {nama}, tagihan kamar {kamar} sebesar {sisa} sudah lewat {hari} hari dari jatuh tempo {jatuh_tempo}. {denda}Rincian dan cara bayar: {link_bayar} (atau transfer ke {rekening}). Kalau sudah bayar, abaikan pesan ini.",
  lunas: "Pembayaran {jumlah} dari {nama} untuk kamar {kamar} sudah kami terima pada {tanggal}. Kuitansi: {link_kuitansi}. Terima kasih.",
  pengingat:
    "Halo {nama}, mengingatkan tagihan kamar {kamar} di {kos} sebesar {sisa} jatuh tempo {kapan} ({jatuh_tempo}).\n\nBayar lewat: {link_bayar}\natau transfer ke {rekening}. Kalau sudah bayar, abaikan pesan ini. Terima kasih.",
};
