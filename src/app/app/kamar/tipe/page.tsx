import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { rp } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { ConfirmSubmit, MoneyInput, Submit } from "@/components/client";
import { saveType, deleteType } from "../../actions";

export const metadata = { title: "Tipe kamar" };

export default async function Tipe({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const ctx = await getPageWith("rooms");
  const { edit } = await searchParams;
  const t = ctx.types.find((x) => x.id === edit);
  return (
    <>
      <BackLink href="/app/kamar">Kamar</BackLink>
      <PageHead title="Tipe kamar" sub="Harga dan fasilitas dipakai sebagai bawaan saat check-in." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          {ctx.types.length ? (
            <div className="card divide overflow-hidden">
              {ctx.types.map((x) => (
                <Link key={x.id} href={`/app/kamar/tipe?edit=${x.id}`} className={`row-link ${x.id === edit ? "bg-brand-50" : ""}`}>
                  <span className="min-w-0 flex-1"><b>{x.name}</b><span className="block text-[13px] text-muted">{x.facilities || "Fasilitas belum diisi"}</span></span>
                  <span className="text-right"><span className="money font-bold">{rp(x.price)}</span><span className="block text-[13px] text-muted">per bulan, {ctx.rooms.filter((r) => r.typeId === x.id).length} kamar</span></span>
                </Link>
              ))}
            </div>
          ) : <Empty>Belum ada tipe kamar. Isi formulir di samping.</Empty>}
        </div>
        <form action={saveType} className="card card-pad grid gap-4" key={t?.id || "new"}>
          <h2>{t ? `Ubah ${t.name}` : "Tipe kamar baru"}</h2>
          <input type="hidden" name="id" value={t?.id || ""} />
          <label className="label">Nama tipe<input name="name" required maxLength={60} defaultValue={t?.name} placeholder="Misal: AC kamar mandi dalam" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Harga per bulan<MoneyInput name="price" required defaultValue={t?.price} /></label>
            <label className="label">Deposit<MoneyInput name="deposit" defaultValue={t?.deposit} /><span className="hint">Kosongkan untuk sama dengan harga bulanan.</span></label>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="label">Harga 3 bulan<MoneyInput name="p3" defaultValue={t?.p3 || undefined} /></label>
            <label className="label">Harga 6 bulan<MoneyInput name="p6" defaultValue={t?.p6 || undefined} /></label>
            <label className="label">Harga tahunan<MoneyInput name="p12" defaultValue={t?.p12 || undefined} /></label>
          </div>
          <p className="hint -mt-2">Harga 3, 6, dan 12 bulan boleh dikosongkan. Bila kosong, dihitung dari harga bulanan.</p>
          <label className="label">Fasilitas<input name="facilities" maxLength={300} defaultValue={t?.facilities} placeholder="AC, kamar mandi dalam, kasur, lemari, WiFi" /></label>
          <div className="flex flex-wrap gap-2">
            <Submit>{t ? "Simpan perubahan" : "Simpan tipe"}</Submit>
            {t ? <Link href="/app/kamar/tipe" className="btn">Batal</Link> : null}
          </div>
        </form>
      </div>
      {t ? (
        <form action={deleteType} className="mt-4 flex justify-end">
          <input type="hidden" name="id" value={t.id} />
          <ConfirmSubmit confirm="Tekan lagi untuk menghapus">Hapus tipe {t.name}</ConfirmSubmit>
        </form>
      ) : null}
    </>
  );
}
