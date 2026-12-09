import Link from "next/link";
import { getPage } from "@/lib/page";
import { baseUrl, invoiceMessage } from "@/lib/messages";
import { diffDays, invoiceStatus, remainOf, rp, waLink } from "@/lib/billing";
import { Badge, BackLink, Empty, PageHead } from "@/components/ui";

export const metadata = { title: "Kirim pengingat" };

export default async function Pengingat() {
  const ctx = await getPage();
  const base = await baseUrl();
  const list = ctx.invoices.filter((i) => remainOf(i, ctx.paid) > 0 && diffDays(ctx.today, i.due) <= 3).sort((a, b) => (a.due < b.due ? -1 : 1));
  return (
    <div className="max-w-3xl">
      <BackLink href="/app/tagihan">Tagihan</BackLink>
      <PageHead title="Kirim pengingat" sub="Tagihan yang lewat jatuh tempo atau jatuh tempo dalam 3 hari. Tiap tombol membuka WhatsApp dengan pesan dan link bayar yang sudah terisi." />
      {list.length ? (
        <div className="card divide overflow-hidden">
          {list.map((i) => {
            const st = invoiceStatus(i, ctx.paid, ctx.today), tn = ctx.tenant(i.tenantId);
            return (
              <div key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 sm:px-5">
                <span className="min-w-0 flex-1 basis-44"><b>{tn?.name}</b><span className="block text-[13px] text-muted">Kamar {ctx.room(i.roomId)?.number}{tn?.phone ? `, ${tn.phone}` : ", nomor WA belum diisi"}</span></span>
                <span className="text-right"><span className="money block font-bold">{rp(remainOf(i, ctx.paid))}</span><Badge tone={st.tone}>{st.label}</Badge></span>
                <a className="btn btn-wa btn-sm" href={waLink(tn?.phone, invoiceMessage(ctx, i, base))} target="_blank" rel="noopener">Kirim</a>
              </div>
            );
          })}
        </div>
      ) : <Empty action={<Link className="btn" href="/app/tagihan">Lihat semua tagihan</Link>}>Tidak ada tagihan yang perlu diingatkan.</Empty>}
      <p className="hint mt-4">Teks pesan bisa diubah di Pengaturan, bagian template pesan.</p>
    </div>
  );
}
