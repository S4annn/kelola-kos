import "server-only";
import { db } from "@/db";
import { properties, roomTypes, rooms, tenants, contracts, invoices, payments, expenses, tickets, notices } from "@/db/schema";
import {
  addDays, allocate, firstInvoicePlan, mk, paidMap, parts, planEngine, remainOf, rentInvoiceId,
  type ContractLike, type InvoiceLike, type PaymentLike,
} from "@/lib/billing";
import { today } from "@/lib/server";
import { token } from "@/lib/crypto";

/** Membuat satu kos contoh lengkap. Semua nama dan angka fiktif. */
export async function seedDemo(ownerId: string) {
  const t = today();
  const [Y, M] = parts(t);
  const [prop] = await db.insert(properties).values({
    ownerId, name: "Kos Contoh Melati", address: "Jl. Contoh No. 12, Yogyakarta", gender: "campur", dueMode: "move_in", dueDay: 5,
    graceDays: 3, lateType: "per_day", lateValue: 10000, lateCap: 100000, bank: "Bank Contoh 0000000000 a.n. Pemilik Kos", elecRate: 1500, demo: true,
  }).returning();
  const [A, B] = await db.insert(roomTypes).values([
    { propertyId: prop.id, name: "Standar", price: 850000, deposit: 500000, facilities: "Kasur, lemari, meja, kipas angin, kamar mandi luar" },
    { propertyId: prop.id, name: "AC kamar mandi dalam", price: 1250000, deposit: 750000, p6: 7200000, p12: 14000000, facilities: "AC, kamar mandi dalam, kasur, lemari, meja, WiFi" },
  ]).returning();
  const roomRows = await db.insert(rooms).values([
    ...[101, 102, 103, 104, 105, 106].map((n) => ({ propertyId: prop.id, typeId: A.id, number: String(n), floor: 1 })),
    ...[201, 202, 203, 204, 205, 206].map((n) => ({
      propertyId: prop.id, typeId: B.id, number: String(n), floor: 2,
      status: (n === 206 ? "maintenance" : "vacant") as "maintenance" | "vacant", priceOverride: n === 201 ? 1350000 : 0,
    })),
  ]).returning();
  const room = (n: number) => roomRows.find((r) => r.number === String(n))!;

  const ppl: [string, number, number, number, string, string][] = [
    ["Rina Wulandari", 101, 9, 3, "Mahasiswa", "Klaten"], ["Fajar Nugroho", 102, 5, 14, "Karyawan swasta", "Magelang"],
    ["Siti Aminah", 104, 7, 1, "Perawat", "Purworejo"], ["Bagas Saputra", 105, 2, 20, "Mahasiswa", "Cilacap"],
    ["Nadia Putri", 201, 11, 8, "Mahasiswa", "Pekalongan"], ["Yoga Prasetyo", 202, 4, 25, "Desainer lepas", "Solo"],
    ["Intan Permata", 203, 6, 10, "Guru les", "Wonosobo"], ["Dimas Ardiansyah", 204, 1, 2, "Karyawan bank", "Semarang"],
  ];
  const tRows = await db.insert(tenants).values(ppl.map(([name, , , , job, origin]) => ({ propertyId: prop.id, name, job, origin }))).returning();

  const cs: ContractLike[] = [];
  const invs: InvoiceLike[] = [];
  let no = 0;
  const nextNo = () => `INV-${t.slice(0, 4)}${t.slice(5, 7)}-${String(++no).padStart(3, "0")}`;
  ppl.forEach(([, rn, mo, day], k) => {
    const r = room(rn);
    const type = r.typeId === A.id ? A : B;
    let start = mk(Y, M - mo, day);
    if (start > t) start = addDays(t, -3);
    const c: ContractLike = {
      id: crypto.randomUUID(), propertyId: prop.id, tenantId: tRows[k].id, roomId: r.id, start, period: "monthly",
      price: r.priceOverride || type.price, deposit: type.deposit, dueDay: Number(start.slice(8)), status: "active", depositHeld: 0,
      endDate: k === 6 ? addDays(t, 18) : null,
    };
    cs.push(c);
    const plan = firstInvoicePlan(c, { existingTenant: false, today: t, roomNo: r.number });
    invs.push({ id: rentInvoiceId(c.id, plan.start), propertyId: prop.id, contractId: c.id, tenantId: c.tenantId, roomId: r.id, no: nextNo(), type: "rent", periodStart: plan.start, periodEnd: plan.end, due: plan.due, items: plan.items, status: "open", waived: false });
  });
  const noLate = { ...prop, lateType: "none" as const };
  const gen = planEngine({ rules: noLate, contracts: cs, invoices: invs, payments: [], roomNo: (id) => roomRows.find((r) => r.id === id)!.number, nextNo, today: t });
  invs.push(...gen.created);

  // pembayaran: sebagian besar tepat waktu; dua penghuni telat, satu bayar setengah
  const pays: PaymentLike[] = [];
  const methods = ["transfer", "tunai", "qris", "transfer"] as const;
  const paid = paidMap([]);
  tRows.forEach((tn, k) => {
    const own = invs.filter((i) => i.tenantId === tn.id && i.due <= t).sort((a, b) => (a.due < b.due ? -1 : 1));
    own.forEach((i, idx) => {
      const last = idx === own.length - 1;
      if (last && (k === 1 || k === 5)) return;
      let amt = remainOf(i, paid);
      if (last && k === 3) amt = Math.round(amt / 2 / 1000) * 1000;
      let date = addDays(i.due, k % 4);
      if (date > t) date = t;
      const p: PaymentLike = { id: crypto.randomUUID(), tenantId: tn.id, amount: amt, alloc: [], status: "ok", method: methods[k % 4], date };
      allocate(p, [i], paid);
      pays.push(p);
    });
  });
  const late = planEngine({ rules: prop, contracts: cs, invoices: invs, payments: pays, roomNo: () => "", nextNo, today: t });
  for (const u of late.updatedInvoices) { const i = invs.findIndex((x) => x.id === u.id); invs[i] = u; }

  await db.insert(contracts).values(cs.map((c) => ({ ...c, noticeDate: c.endDate ? addDays(t, -12) : null })));
  for (let i = 0; i < invs.length; i += 50) await db.insert(invoices).values(invs.slice(i, i + 50).map((x) => ({ ...x, payToken: token() })));
  let kw = 0;
  const sorted = [...pays].sort((a, b) => (a.date < b.date ? -1 : 1));
  for (let i = 0; i < sorted.length; i += 50) {
    await db.insert(payments).values(sorted.slice(i, i + 50).map((p) => ({
      id: p.id, propertyId: prop.id, tenantId: p.tenantId, no: `KW-${p.date.slice(0, 4)}${p.date.slice(5, 7)}-${String(++kw).padStart(3, "0")}`,
      amount: p.amount, date: p.date, method: p.method as "tunai", alloc: p.alloc, receiptCode: token(9),
    })));
  }
  const exp: (typeof expenses.$inferInsert)[] = [];
  for (let k = 0; k < 3; k++) {
    for (const [category, day, amount, description] of [["Gaji penjaga", 1, 1500000, "Gaji bulanan penjaga"], ["Internet", 5, 450000, "Langganan WiFi 50 Mbps"], ["Listrik PLN", 10, 1350000, "Tagihan PLN area umum"], ["Kebersihan", 15, 300000, "Iuran sampah dan alat kebersihan"]] as const) {
      const date = mk(Y, M - k, day);
      if (date <= t) exp.push({ propertyId: prop.id, date, category, amount, description });
    }
  }
  if (exp.length) await db.insert(expenses).values(exp);
  await db.insert(tickets).values([
    { propertyId: prop.id, roomId: room(104).id, title: "Keran kamar mandi bocor", description: "Air menetes terus dari keran wastafel.", urgency: "normal", status: "work", createdAt: addDays(t, -4), log: [{ d: addDays(t, -4), s: "new" }, { d: addDays(t, -2), s: "work", n: "Tukang dijadwalkan datang" }] },
    { propertyId: prop.id, roomId: room(206).id, title: "AC tidak dingin", description: "Perlu isi freon dan cuci unit.", urgency: "high", status: "wait", createdAt: addDays(t, -6), log: [{ d: addDays(t, -6), s: "new" }, { d: addDays(t, -5), s: "wait", n: "Menunggu teknisi AC" }] },
    { propertyId: prop.id, roomId: null, title: "Lampu tangga lantai 2 mati", urgency: "normal", status: "new", createdAt: addDays(t, -1), log: [{ d: addDays(t, -1), s: "new" }] },
  ]);
  await db.insert(notices).values({ propertyId: prop.id, title: "Kerja bakti hari Minggu", body: "Kerja bakti membersihkan dapur bersama dan halaman parkir hari Minggu pukul 07.00. Mohon motor dipindahkan ke depan sebelum jam 7.", date: addDays(t, -3) });
  return prop.id;
}
