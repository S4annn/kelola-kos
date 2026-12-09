import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { fmtDate } from "@/lib/billing";
import { BackLink, KV, PageHead } from "@/components/ui";
import { ConfirmSubmit, MoneyInput, Submit } from "@/components/client";
import { updateTicket } from "../../actions";

const ST: Record<string, string> = { new: "Baru", work: "Dikerjakan", wait: "Menunggu barang", done: "Selesai", rejected: "Ditolak" };

export default async function Tiket({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPageWith("tickets");
  const { id } = await params;
  const t = own(ctx.tickets.find((x) => x.id === id), ctx.prop);
  return (
    <div className="max-w-3xl">
      <BackLink href="/app/perbaikan">Perbaikan</BackLink>
      <PageHead title={t.title} sub={`${t.roomId ? `Kamar ${ctx.room(t.roomId)?.number}` : "Area umum"}, dilaporkan ${fmtDate(t.createdAt)}`} />
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-4">
          <div className="card card-pad"><KV rows={[["Status", ST[t.status]], ["Urgensi", t.urgency === "high" ? "Mendesak" : t.urgency === "low" ? "Bisa menunggu" : "Biasa"], ["Detail", t.description || "-"]]} /></div>
          <div className="card card-pad">
            <h2 className="mb-3">Riwayat</h2>
            <ol className="grid gap-3 border-l-2 border-brand-100 pl-4">
              {[...t.log].reverse().map((l, k) => <li key={k}><b>{ST[l.s] || l.s}</b> <span className="text-[13px] text-muted">{fmtDate(l.d)}</span>{l.n ? <p className="text-[15px]">{l.n}</p> : null}</li>)}
            </ol>
          </div>
        </div>
        <div className="grid content-start gap-4">
          <form action={updateTicket} className="card card-pad grid gap-4">
            <h2>Perbarui</h2>
            <input type="hidden" name="id" value={t.id} />
            <label className="label">Status<select name="status" defaultValue={t.status}>{Object.entries(ST).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label className="label">Biaya perbaikan<MoneyInput name="cost" defaultValue={t.cost || undefined} /></label>
            {t.expenseId ? <p className="hint">Biaya sudah tercatat di pengeluaran.</p> : <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="toExpense" defaultChecked /><span>Catat biaya ke pengeluaran saat selesai</span></label>}
            <label className="label">Catatan baru<input name="note" maxLength={200} placeholder="Misal: tukang datang besok pagi" /></label>
            <div><Submit>Simpan</Submit></div>
          </form>
          <form action={updateTicket} className="flex justify-end"><input type="hidden" name="id" value={t.id} /><input type="hidden" name="delete" value="1" /><ConfirmSubmit confirm="Tekan lagi untuk menghapus">Hapus laporan</ConfirmSubmit></form>
        </div>
      </div>
    </div>
  );
}
