import { notFound } from "next/navigation";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { invoices, payments, properties, rooms, tenants } from "@/db/schema";
import { fmtDate, leftOf, rp, terbilang } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";
import { PrintButton } from "@/components/client";

export const metadata = { title: "Kuitansi", robots: { index: false } };
const METHOD: Record<string, string> = { tunai: "Tunai", transfer: "Transfer bank", qris: "QRIS", online: "Online (Midtrans)", deposit: "Potong deposit" };

export default async function Kuitansi({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const [p] = await db.select().from(payments).where(eq(payments.receiptCode, code));
  if (!p) notFound();
  const [prop] = await db.select().from(properties).where(eq(properties.id, p.propertyId));
  const [tn] = await db.select().from(tenants).where(eq(tenants.id, p.tenantId));
  const invs = p.alloc.length ? await db.select().from(invoices).where(inArray(invoices.id, p.alloc.map((a) => a.inv))) : [];
  const roomIds = [...new Set(invs.map((i) => i.roomId))];
  const rms = roomIds.length ? await db.select().from(rooms).where(inArray(rooms.id, roomIds)) : [];
  return (
    <div className="mx-auto max-w-xl px-4 py-8">
      <div className="card relative overflow-hidden">
        <div className="flex items-baseline justify-between gap-3 border-b border-line px-6 pt-6 pb-4">
          <div className="pr-24"><p className="font-display text-[28px] font-bold">Kuitansi</p><p className="text-sm font-semibold">{p.no}</p><p className="text-sm text-muted">{prop.name}{prop.address ? `, ${prop.address}` : ""}</p></div>
        </div>
        <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-4 gap-y-2.5 px-6 py-5 text-[15px]">
          <dt className="text-muted">Telah terima dari</dt><dd className="font-semibold">{tn?.name}</dd>
          <dt className="text-muted">Uang sejumlah</dt><dd><span className="money text-xl font-extrabold">{rp(p.amount)}</span><span className="block text-muted italic">{terbilang(p.amount)}</span></dd>
          <dt className="text-muted">Untuk pembayaran</dt>
          <dd className="grid gap-1">
            {p.alloc.map((a) => { const i = invs.find((x) => x.id === a.inv); return i ? <span key={a.inv}>{i.no}, kamar {rms.find((r) => r.id === i.roomId)?.number}, {invoiceLabel(i)}: {rp(a.amt)}</span> : null; })}
            {leftOf(p) > 0 ? <span>Saldo untuk tagihan berikutnya: {rp(leftOf(p))}</span> : null}
          </dd>
          <dt className="text-muted">Cara bayar</dt><dd>{METHOD[p.method]}</dd>
          <dt className="text-muted">Tanggal</dt><dd>{fmtDate(p.date)}</dd>
        </dl>
        {p.status === "reversed" ? <p className="mx-6 mb-5 rounded-xl bg-late-50 p-3 font-bold text-late">Pembayaran ini sudah dibatalkan.</p> : null}
{p.status === "reversed" ? <span aria-hidden="true" className="stamp right-4 top-4 text-[13px] text-late">Batal</span> : <span aria-hidden="true" className="stamp right-4 top-4 text-[13px] text-ok">Diterima<small>{fmtDate(p.date)}</small></span>}
        <p className="border-t border-line px-6 py-4 text-[13px] text-muted">Kuitansi elektronik ini sah tanpa tanda tangan. Keaslian bisa dicek di alamat halaman ini.</p>
      </div>
      <div className="mt-4 flex justify-center"><PrintButton /></div>
    </div>
  );
}
