import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { saveMeter } from "../../../actions";

export const metadata = { title: "Catat meteran" };

export default async function Meteran({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPageWith("checkin");
  const { id } = await params;
  const r = own(ctx.rooms.find((x) => x.id === id), ctx.prop);
  const c = ctx.activeContractOfRoom(r.id);
  const last = ctx.meters.filter((m) => m.roomId === r.id && m.kind === "electricity").sort((a, b) => (a.date > b.date ? -1 : 1))[0];
  return (
    <div className="max-w-xl">
      <BackLink href={`/app/kamar/${r.id}`}>Kamar {r.number}</BackLink>
      <PageHead title={`Meteran kamar ${r.number}`} sub="Biaya ditambahkan ke tagihan sewa berikutnya yang belum dibayar, atau dibuat tagihan baru." />
      {!c ? <Empty>Kamar ini kosong.</Empty> : (
        <form action={saveMeter} className="card card-pad grid gap-4">
          <input type="hidden" name="roomId" value={r.id} />
          <label className="label">Jenis<select name="kind"><option value="electricity">Listrik (kWh)</option><option value="water">Air (m³)</option></select></label>
          <div className="grid grid-cols-2 gap-4">
            <label className="label">Angka awal<input name="start" inputMode="decimal" required defaultValue={last ? String(last.end) : ""} /></label>
            <label className="label">Angka akhir<input name="end" inputMode="decimal" required /></label>
          </div>
          <label className="label">Tarif per satuan<MoneyInput name="rate" required defaultValue={ctx.prop.elecRate || undefined} /><span className="hint">Tarif bawaan diatur di Pengaturan.</span></label>
          <div><Submit>Simpan dan tagihkan</Submit></div>
        </form>
      )}
    </div>
  );
}
