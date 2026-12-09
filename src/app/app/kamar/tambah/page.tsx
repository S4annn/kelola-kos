import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { rp } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { addRooms } from "../../actions";

export const metadata = { title: "Tambah kamar" };

export default async function Tambah() {
  const ctx = await getPageWith("rooms");
  if (!ctx.types.length) return (<><BackLink href="/app/kamar">Kamar</BackLink><Empty action={<Link className="btn btn-primary" href="/app/kamar/tipe">Buat tipe kamar</Link>}>Buat tipe kamar dulu sebelum menambah kamar.</Empty></>);
  return (
    <div className="max-w-2xl">
      <BackLink href="/app/kamar">Kamar</BackLink>
      <PageHead title="Tambah kamar" sub="Tambahkan banyak kamar sekaligus untuk satu lantai dan satu tipe." />
      <form action={addRooms} className="card card-pad grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Tipe kamar<select name="typeId">{ctx.types.map((t) => <option key={t.id} value={t.id}>{t.name}, {rp(t.price)}</option>)}</select></label>
          <label className="label">Lantai<input name="floor" type="number" min={0} max={50} defaultValue={1} required /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Nomor dari<input name="from" inputMode="numeric" placeholder="101" /></label>
          <label className="label">Nomor sampai<input name="to" inputMode="numeric" placeholder="110" /></label>
        </div>
        <label className="label">Atau tulis nomor satu per satu<input name="list" placeholder="A1, A2, A3" /><span className="hint">Pisahkan dengan koma. Bila diisi, rentang nomor di atas diabaikan.</span></label>
        <div><Submit>Tambah kamar</Submit></div>
      </form>
    </div>
  );
}
