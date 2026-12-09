import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { fmtDate, waLink } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { ConfirmSubmit, CopyButton } from "@/components/client";
import { deleteNotice } from "../../actions";

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPageWith("notices");
  const { id } = await params;
  const n = own(ctx.notices.find((x) => x.id === id), ctx.prop);
  const text = `*${n.title}*\n\n${n.body}\n\n${ctx.prop.name}`;
  const list = ctx.tenants.filter((t) => ctx.activeContractOfTenant(t.id)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="max-w-3xl">
      <BackLink href="/app/pengumuman">Pengumuman</BackLink>
      <PageHead title={n.title} sub={fmtDate(n.date)} actions={<><a className="btn btn-wa" target="_blank" rel="noopener" href={waLink("", text)}>Kirim ke grup WA</a><CopyButton text={text} label="Salin teks" /></>} />
      <div className="card card-pad whitespace-pre-line">{n.body}</div>
      <h2 className="mt-8 mb-3">Kirim ke tiap penghuni</h2>
      {list.length ? (
        <div className="card divide overflow-hidden">
          {list.map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span className="min-w-0 flex-1"><b>{t.name}</b><span className="block text-[13px] text-muted">Kamar {ctx.room(ctx.activeContractOfTenant(t.id)!.roomId)?.number}{t.phone ? "" : ", nomor WA belum diisi"}</span></span>
              <a className="btn btn-wa btn-sm" target="_blank" rel="noopener" href={waLink(t.phone, text)}>Kirim</a>
            </div>
          ))}
        </div>
      ) : <Empty>Belum ada penghuni aktif.</Empty>}
      <form action={deleteNotice} className="mt-6 flex justify-end"><input type="hidden" name="id" value={n.id} /><ConfirmSubmit confirm="Tekan lagi untuk menghapus">Hapus pengumuman</ConfirmSubmit></form>
    </div>
  );
}
