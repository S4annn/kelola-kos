import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { invoices, payments, properties, rooms, tenants, ownerSettings } from "@/db/schema";
import { fmtDate, paidMap, remainOf, rp, total, waLink, type PaymentLike } from "@/lib/billing";
import { invoiceLabel } from "@/lib/messages";
import { syncOrder } from "@/lib/gateway";
import { Submit, CopyButton } from "@/components/client";
import { startPayment } from "../actions";

export const metadata = { title: "Bayar tagihan", robots: { index: false } };

export default async function BayarPublik({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ order_id?: string; gagal?: string }> }) {
  const { token } = await params;
  const sp = await searchParams;
  if (sp.order_id) await syncOrder(sp.order_id);
  const [inv] = await db.select().from(invoices).where(eq(invoices.payToken, token));
  if (!inv) notFound();
  const [prop] = await db.select().from(properties).where(eq(properties.id, inv.propertyId));
  const [st] = await db.select().from(ownerSettings).where(eq(ownerSettings.userId, prop.ownerId));
  const [tn] = await db.select().from(tenants).where(eq(tenants.id, inv.tenantId));
  const [rm] = await db.select().from(rooms).where(eq(rooms.id, inv.roomId));
  const pays = await db.select().from(payments).where(and(eq(payments.propertyId, inv.propertyId), eq(payments.tenantId, inv.tenantId)));
  const paid = paidMap(pays as PaymentLike[]);
  const rem = remainOf(inv, paid);
  const online = Boolean(st?.midtransServerKeyEnc);
  const first = (tn?.name || "").split(" ")[0];
  const receipt = pays.filter((p) => p.status !== "reversed" && p.alloc.some((a) => a.inv === inv.id)).sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1))[0];
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      <div className="card overflow-hidden">
        <div className="hero !rounded-none !border-0 !shadow-none">
          <div className="relative z-10">
            <p className="text-sm font-semibold text-brand-600">{prop.name}</p>
            <h1 className="mt-1 text-2xl">Tagihan kamar {rm?.number}</h1>
            <p className="text-[15px] text-ink/75">Untuk {first}, {invoiceLabel(inv)}</p>
            <p className="mt-4 text-sm font-semibold text-ink/70">{inv.status === "void" ? "Tagihan dibatalkan" : rem > 0 ? "Yang perlu dibayar" : "Status"}</p>
            <p className={`money text-[36px] leading-tight font-extrabold ${rem > 0 && inv.status !== "void" ? "text-ink" : "text-ok"}`}>{inv.status === "void" ? "-" : rem > 0 ? rp(rem) : "Lunas"}</p>
            {rem > 0 && inv.status !== "void" ? <p className="text-[15px] text-ink/75">Jatuh tempo {fmtDate(inv.due)}</p> : null}
          </div>
        </div>
        <div className="p-5">
          {sp.gagal ? <p role="alert" className="mb-4 rounded-xl bg-late-50 p-3 text-[15px] font-semibold text-late">{sp.gagal === "nonaktif" ? "Pembayaran online belum diaktifkan pemilik kos. Silakan transfer manual." : "Halaman pembayaran belum bisa dibuka. Coba lagi beberapa saat lagi."}</p> : null}
          {sp.order_id && rem > 0 ? <p className="mb-4 rounded-xl bg-warn-50 p-3 text-[15px] text-warn">Pembayaran belum kami terima. Bila kamu sudah membayar, status akan berubah dalam beberapa menit. Muat ulang halaman ini nanti.</p> : null}
          {rem > 0 && inv.status !== "void" ? (
            <>
              {online ? (
                <form action={startPayment}>
                  <input type="hidden" name="token" value={token} />
                  <Submit className="btn btn-primary min-h-12 w-full text-base" pendingText="Membuka halaman bayar">Bayar sekarang</Submit>
                  <p className="hint mt-2 text-center">QRIS, transfer bank (virtual account), atau e-wallet lewat Midtrans.</p>
                </form>
              ) : null}
              {prop.bank ? (
                <div className={`rounded-2xl bg-sunk p-4 ${online ? "mt-5" : ""}`}>
                  <p className="text-sm font-semibold">{online ? "Atau transfer manual ke" : "Transfer ke"}</p>
                  <p className="mt-1 font-bold break-words">{prop.bank}</p>
                  <div className="mt-2 flex flex-wrap gap-2"><CopyButton text={prop.bank} label="Salin rekening" className="btn btn-sm" />{prop.phone ? <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={waLink(prop.phone, `Halo, saya ${tn?.name} kamar ${rm?.number}. Saya sudah transfer ${rp(rem)} untuk tagihan ${inv.no}. Berikut buktinya:`)}>Kirim bukti ke pengelola</a> : null}</div>
                </div>
              ) : null}
            </>
          ) : receipt ? <a className="btn w-full" href={`/k/${receipt.receiptCode}`}>Lihat kuitansi</a> : null}
          <table className="mt-5 w-full text-[15px]">
            <tbody className="divide">
              {inv.items.map((x, k) => <tr key={k}><td className="py-2.5">{x.desc}</td><td className="money py-2.5 text-right">{rp(x.amount)}</td></tr>)}
              <tr><td className="py-2.5 font-semibold">Total</td><td className="money py-2.5 text-right font-semibold">{rp(total(inv))}</td></tr>
              {paid.get(inv.id) ? <tr><td className="py-2.5">Sudah dibayar</td><td className="money py-2.5 text-right">{rp(paid.get(inv.id) || 0)}</td></tr> : null}
            </tbody>
          </table>
          <p className="mt-4 text-[13px] text-muted">No. tagihan {inv.no}{prop.address ? `. ${prop.name}, ${prop.address}` : ""}.</p>
        </div>
      </div>
      {prop.rules ? (
        <details className="card mt-4 p-4">
          <summary className="min-h-8 font-semibold">Peraturan kos</summary>
          <p className="mt-2 text-[15px] whitespace-pre-line text-muted">{prop.rules}</p>
        </details>
      ) : null}
    </div>
  );
}
