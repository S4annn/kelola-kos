import { describe, it, expect } from "vitest";
import {
  mk, addDays, diffDays, firstInvoicePlan, prorata, lateFeeFor, planEngine, allocate, paidMap, remainOf,
  checkoutSummary, invoiceStatus, terbilang, waLink, todayIn, periodEnd,
  type ContractLike, type InvoiceLike, type PaymentLike, type PropRules,
} from "./billing";

const rules: PropRules = { id: "p", dueMode: "move_in", dueDay: 5, graceDays: 3, lateType: "per_day", lateValue: 10000, lateCap: 100000 };
const contract = (o: Partial<ContractLike> = {}): ContractLike => ({
  id: "c1", propertyId: "p", tenantId: "t1", roomId: "r1", start: "2026-10-12", period: "monthly", price: 900000, deposit: 500000,
  dueDay: 12, status: "active", depositHeld: 0, endDate: null, ...o,
});
let n = 0;
const nextNo = () => `INV-${++n}`;

describe("tanggal", () => {
  it("memotong tanggal ke akhir bulan", () => {
    expect(mk(2026, 2, 31)).toBe("2026-02-28");
    expect(mk(2028, 2, 30)).toBe("2028-02-29");
    expect(mk(2026, 13, 5)).toBe("2027-01-05");
    expect(mk(2026, 0, 5)).toBe("2025-12-05");
  });
  it("menambah hari dan menghitung selisih", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-01", "2026-12-09")).toBe(8);
  });
  it("periode tanggal 31 tetap menempel ke akhir bulan", () => {
    const c = contract({ dueDay: 31, start: "2026-01-31" });
    expect(periodEnd(c, "2026-01-31")).toBe("2026-02-27");
    expect(periodEnd(c, "2026-02-28")).toBe("2026-03-30");
  });
  it("todayIn memakai WIB", () => {
    expect(todayIn("Asia/Jakarta", new Date("2026-12-09T18:30:00Z"))).toBe("2026-12-10");
  });
});

describe("tagihan pertama", () => {
  it("prorata untuk tanggal jatuh tempo tetap", () => {
    const c = contract({ start: "2026-12-20", dueDay: 1, price: 900000 });
    const p = firstInvoicePlan(c, { existingTenant: false, today: "2026-12-20", roomNo: "101" });
    expect(p.end).toBe("2026-12-31");
    expect(p.items[0].amount).toBe(349000);
    expect(prorata(900000, "2026-12-20", 12)).toBe(349000);
    expect(p.items[1]).toMatchObject({ kind: "deposit", amount: 500000 });
  });
  it("penghuni lama: periode berjalan belum dibayar jatuh tempo hari ini, tanpa deposit", () => {
    const c = contract({ start: "2025-03-12" });
    const p = firstInvoicePlan(c, { existingTenant: true, today: "2026-12-09", roomNo: "101" });
    expect(p.start).toBe("2026-11-12");
    expect(p.due).toBe("2026-12-09");
    expect(p.items).toHaveLength(1);
  });
  it("penghuni lama: periode berjalan sudah dibayar, tagihan mulai periode berikutnya", () => {
    const c = contract({ start: "2025-03-12" });
    const p = firstInvoicePlan(c, { existingTenant: true, currentPaid: true, today: "2026-12-09", roomNo: "101" });
    expect(p.start).toBe("2026-12-12");
    expect(p.due).toBe("2026-12-12");
  });
});

describe("denda", () => {
  it("dihitung setelah hari tenggang dan dibatasi", () => {
    expect(lateFeeFor(rules, { due: "2026-12-01" }, "2026-12-04").fee).toBe(0);
    expect(lateFeeFor(rules, { due: "2026-12-01" }, "2026-12-06").fee).toBe(20000);
    expect(lateFeeFor(rules, { due: "2026-10-01" }, "2026-12-06").fee).toBe(100000);
    expect(lateFeeFor({ ...rules, lateType: "flat", lateValue: 50000 }, { due: "2026-10-01" }, "2026-12-06").fee).toBe(50000);
    expect(lateFeeFor({ ...rules, lateType: "none" }, { due: "2026-10-01" }, "2026-12-06").fee).toBe(0);
  });
});

const inv = (o: Partial<InvoiceLike>): InvoiceLike => ({
  id: "i1", propertyId: "p", contractId: "c1", tenantId: "t1", roomId: "r1", no: "INV-0", type: "rent",
  periodStart: "2026-10-12", periodEnd: "2026-11-11", due: "2026-10-12", items: [{ kind: "rent", desc: "Sewa", amount: 900000 }],
  status: "open", waived: false, ...o,
});
const pay = (o: Partial<PaymentLike>): PaymentLike => ({ id: "pay", tenantId: "t1", amount: 0, alloc: [], status: "ok", method: "tunai", date: "2026-10-12", ...o });

describe("mesin harian", () => {
  it("membuat tagihan sampai H-7 dan tidak dobel", () => {
    const c = contract();
    const first = inv({ id: "r-c1-2026-10-12" });
    const plan = planEngine({ rules: { ...rules, lateType: "none" }, contracts: [c], invoices: [first], payments: [], roomNo: () => "101", nextNo, today: "2026-12-09" });
    expect(plan.created.map((x) => x.periodStart)).toEqual(["2026-11-12", "2026-12-12"]);
    const again = planEngine({ rules: { ...rules, lateType: "none" }, contracts: [c], invoices: [first, ...plan.created], payments: [], roomNo: () => "101", nextNo, today: "2026-12-09" });
    expect(again.created).toHaveLength(0);
  });
  it("berhenti di tanggal keluar", () => {
    const c = contract({ endDate: "2026-11-10" });
    const plan = planEngine({ rules, contracts: [c], invoices: [inv({ id: "r-c1-2026-10-12" })], payments: [pay({ amount: 900000, alloc: [{ inv: "r-c1-2026-10-12", amt: 900000 }] })], roomNo: () => "101", nextNo, today: "2026-12-09" });
    expect(plan.created).toHaveLength(0);
  });
  it("menambah denda sekali lalu menaikkannya, dan tidak untuk tagihan lunas", () => {
    const c = contract({ status: "ended" });
    const a = inv({ id: "a", due: "2026-11-20" });
    const b = inv({ id: "b", due: "2026-11-20" });
    const p1 = planEngine({ rules, contracts: [c], invoices: [a, b], payments: [pay({ amount: 900000, alloc: [{ inv: "b", amt: 900000 }] })], roomNo: () => "101", nextNo, today: "2026-11-25" });
    expect(p1.updatedInvoices.map((x) => x.id)).toEqual(["a"]);
    expect(p1.updatedInvoices[0].items.at(-1)).toMatchObject({ kind: "late_fee", amount: 20000 });
    const paidB = [pay({ amount: 900000, alloc: [{ inv: "b", amt: 900000 }] })];
    const p2 = planEngine({ rules, contracts: [c], invoices: [p1.updatedInvoices[0], b], payments: paidB, roomNo: () => "101", nextNo, today: "2026-11-25" });
    expect(p2.updatedInvoices).toHaveLength(0);
    const p3 = planEngine({ rules, contracts: [c], invoices: [p1.updatedInvoices[0], b], payments: paidB, roomNo: () => "101", nextNo, today: "2026-11-27" });
    expect(p3.updatedInvoices[0].items.filter((x) => x.kind === "late_fee")).toHaveLength(1);
    expect(p3.updatedInvoices[0].items.at(-1)!.amount).toBe(40000);
  });
  it("tagihan yang dihapus dendanya tidak didenda lagi", () => {
    const c = contract({ status: "ended" });
    const p = planEngine({ rules, contracts: [c], invoices: [inv({ id: "a", due: "2026-11-01", waived: true })], payments: [], roomNo: () => "101", nextNo, today: "2026-12-01" });
    expect(p.updatedInvoices).toHaveLength(0);
  });
  it("saldo lebih bayar dipakai untuk tagihan baru", () => {
    const c = contract();
    const first = inv({ id: "r-c1-2026-10-12" });
    const over = pay({ amount: 1800000, alloc: [{ inv: first.id, amt: 900000 }] });
    const plan = planEngine({ rules, contracts: [c], invoices: [first], payments: [over], roomNo: () => "101", nextNo, today: "2026-11-08" });
    expect(plan.created).toHaveLength(1);
    expect(plan.updatedPayments[0].alloc).toEqual([{ inv: first.id, amt: 900000 }, { inv: "r-c1-2026-11-12", amt: 900000 }]);
  });
});

describe("alokasi", () => {
  it("melunasi tagihan paling lama dulu, atau yang dipilih", () => {
    const a = inv({ id: "a", due: "2026-10-12" }), b = inv({ id: "b", due: "2026-11-12" });
    const p = pay({ amount: 1000000 });
    const m = paidMap([]);
    allocate(p, [b, a], m);
    expect(p.alloc).toEqual([{ inv: "a", amt: 900000 }, { inv: "b", amt: 100000 }]);
    const q = pay({ amount: 900000 });
    allocate(q, [a, b], paidMap([]), "b");
    expect(q.alloc).toEqual([{ inv: "b", amt: 900000 }]);
  });
  it("pembayaran yang dibatalkan tidak dihitung", () => {
    const a = inv({ id: "a" });
    const m = paidMap([pay({ amount: 900000, alloc: [{ inv: "a", amt: 900000 }], status: "reversed" })]);
    expect(remainOf(a, m)).toBe(900000);
  });
});

describe("keluar kos", () => {
  it("memakai deposit untuk tunggakan dan potongan, tanpa deposit yang belum dibayar", () => {
    const c = contract();
    const first = inv({ id: "f", items: [{ kind: "rent", desc: "Sewa", amount: 900000 }, { kind: "deposit", desc: "Dep", amount: 500000 }] });
    const late = inv({ id: "l", due: "2026-11-12", periodStart: "2026-11-12" });
    const future = inv({ id: "x", due: "2026-12-12", periodStart: "2026-12-12" });
    const m = paidMap([pay({ amount: 1400000, alloc: [{ inv: "f", amt: 1400000 }] })]);
    const s = checkoutSummary(c, [first, late, future], m, "2026-12-01", 100000);
    expect(s).toMatchObject({ dep: 500000, owe: 900000, used: 500000, refund: 0, still: 500000 });
    const unpaidDep = paidMap([pay({ amount: 900000, alloc: [{ inv: "f", amt: 900000 }] })]);
    const s2 = checkoutSummary(c, [first], unpaidDep, "2026-12-01", 0);
    expect(s2).toMatchObject({ dep: 0, owe: 0, refund: 0, still: 0 });
  });
  it("penghuni lama memakai deposit yang dipegang", () => {
    const c = contract({ depositHeld: 750000 });
    const s = checkoutSummary(c, [], paidMap([]), "2026-12-01", 250000);
    expect(s).toMatchObject({ dep: 750000, used: 250000, refund: 500000 });
  });
});

describe("tampilan", () => {
  it("status tagihan", () => {
    const m = paidMap([]);
    expect(invoiceStatus(inv({ due: "2026-12-01" }), m, "2026-12-09").label).toBe("Telat 8 hari");
    expect(invoiceStatus(inv({ due: "2026-12-09" }), m, "2026-12-09").key).toBe("due");
    expect(invoiceStatus(inv({ status: "void" }), m, "2026-12-09").key).toBe("void");
  });
  it("terbilang", () => {
    expect(terbilang(1350000)).toBe("Satu juta tiga ratus lima puluh ribu rupiah");
    expect(terbilang(1011)).toBe("Seribu sebelas rupiah");
    expect(terbilang(0)).toBe("Nol rupiah");
  });
  it("nomor WA dinormalkan", () => {
    expect(waLink("0812-3456", "hai")).toBe("https://wa.me/628123456?text=hai");
    expect(waLink("", "a b")).toBe("https://wa.me/?text=a%20b");
  });
});

describe("keluar kos dengan saldo", () => {
  it("saldo lebih bayar dipakai dulu lalu ikut dikembalikan", () => {
    const c = contract({ depositHeld: 500000 });
    const s = checkoutSummary(c, [], paidMap([]), "2026-12-01", 100000, 125000);
    expect(s).toMatchObject({ fromCredit: 100000, used: 0, refund: 525000, still: 0 });
    const s2 = checkoutSummary(c, [], paidMap([]), "2026-12-01", 0, 125000);
    expect(s2.refund).toBe(625000);
  });
});
