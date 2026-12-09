import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { BackLink, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { updateTenant } from "../../../actions";

export default async function Ubah({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPageWith("checkin");
  const { id } = await params;
  const t = own(ctx.tenants.find((x) => x.id === id), ctx.prop);
  return (
    <div className="max-w-2xl">
      <BackLink href={`/app/penghuni/${t.id}`}>{t.name}</BackLink>
      <PageHead title="Ubah data penghuni" />
      <form action={updateTenant} className="card card-pad grid gap-4">
        <input type="hidden" name="id" value={t.id} />
        <label className="label">Nama lengkap<input name="name" required maxLength={80} defaultValue={t.name} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">No. WhatsApp<input name="phone" type="tel" defaultValue={t.phone} /></label>
          <label className="label">Email<input name="email" type="email" defaultValue={t.email} /></label>
          <label className="label">Pekerjaan atau kampus<input name="job" defaultValue={t.job} /></label>
          <label className="label">Kota asal<input name="origin" defaultValue={t.origin} /></label>
          <label className="label">Kontak darurat<input name="emName" defaultValue={t.emName} /></label>
          <label className="label">No. kontak darurat<input name="emPhone" type="tel" defaultValue={t.emPhone} /></label>
          <label className="label">Plat kendaraan<input name="plate" defaultValue={t.plate} /></label>
        </div>
        <label className="label">Catatan<textarea name="notes" rows={3} defaultValue={t.notes} /></label>
        <div><Submit>Simpan</Submit></div>
      </form>
    </div>
  );
}
