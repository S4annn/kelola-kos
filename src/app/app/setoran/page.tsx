import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { fmtDate, rp, todayIn } from "@/lib/billing";
import { Empty, PageHead, Section } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { receiveHandover } from "../actions";
import { db } from "@/db";
import { handovers } from "@/db/schema";
import { eq } from "drizzle-orm";

export const metadata = { title: "Setoran tunai" };

export default async function Setoran() {
  const ctx = await getPageWith("payment");
  const owner = ctx.role === "owner";
  const held = ctx.payments.filter((p) => p.method === "tunai" && p.status === "ok" && !p.handoverId && p.recordedBy && p.recordedBy !== ctx.prop.ownerId && (owner || p.recordedBy === ctx.user.id));
  const staffIds = [...new Set(held.map((p) => p.recordedBy!))];
  const name = (uid: string) => { const m = ctx.members.find((x) => x.userId === uid); return m ? m.name || m.email : "Penjaga"; };
  const history = (await db.select().from(handovers).where(eq(handovers.propertyId, ctx.prop.id))).filter((h) => owner || h.staffUserId === ctx.user.id).sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1)).slice(0, 20);
  return (
    <>
      <PageHead title="Setoran tunai" sub={owner ? "Uang tunai yang diterima penjaga dari penghuni tercatat di sini sampai disetor kepadamu." : "Uang tunai yang kamu terima dari penghuni. Serahkan ke pemilik kos, lalu pemilik menandainya sudah diterima."} />
      {staffIds.length ? staffIds.map((uid) => {
        const list = held.filter((p) => p.recordedBy === uid).sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
        const sum = list.reduce((s, p) => s + p.amount, 0);
        return (
          <div key={uid} className="card mb-4 overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-gradient-to-r from-brand-50 to-white px-5 py-4">
              <div><p className="text-sm font-semibold text-brand-600">{name(uid)}</p><p className="money text-3xl font-extrabold">{rp(sum)}</p><p className="text-[15px] text-muted">{list.length} pembayaran tunai belum disetor, paling lama sejak {fmtDate(todayIn("Asia/Jakarta", new Date(list[0].createdAt)))}</p></div>
            </div>
            <div className="divide">
              {list.map((p) => (
                <Link key={p.id} href={`/app/pembayaran/${p.id}`} className="row-link"><span className="flex-1"><b>{ctx.tenant(p.tenantId)?.name}</b><span className="block text-[13px] text-muted">{p.no}, {fmtDate(p.date)}</span></span><span className="money font-semibold">{rp(p.amount)}</span></Link>
              ))}
            </div>
            {owner ? (
              <form action={receiveHandover} className="grid gap-3 border-t border-line bg-sunk/40 p-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                <input type="hidden" name="staff" value={uid} />
                <label className="label">Uang yang kamu terima<MoneyInput name="received" defaultValue={sum} /></label>
                <label className="label">Catatan<input name="note" maxLength={200} /></label>
                <Submit>Terima setoran</Submit>
              </form>
            ) : null}
          </div>
        );
      }) : <Empty>Tidak ada uang tunai yang menunggu disetor.</Empty>}
      <Section title="Riwayat setoran">
        {history.length ? (
          <div className="card divide overflow-hidden">
            {history.map((h) => (
              <div key={h.id} className="flex items-center gap-3 px-4 py-3 sm:px-5"><span className="flex-1"><b>{name(h.staffUserId)}</b><span className="block text-[13px] text-muted">{fmtDate(todayIn("Asia/Jakarta", new Date(h.createdAt)))}, {h.paymentIds.length} pembayaran{h.note ? `, ${h.note}` : ""}</span></span><span className="money font-semibold">{rp(h.amount)}</span></div>
            ))}
          </div>
        ) : <Empty>Belum ada setoran.</Empty>}
      </Section>
    </>
  );
}
