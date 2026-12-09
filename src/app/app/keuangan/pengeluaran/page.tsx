import { getPageWith } from "@/lib/page";
import { BackLink, PageHead } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { addExpense } from "../../actions";

export const metadata = { title: "Catat pengeluaran" };
const CATS = ["Listrik PLN", "Air PDAM", "Internet", "Kebersihan", "Gaji penjaga", "Perbaikan", "Pajak PBB", "Pembelian barang", "Lain-lain"];

export default async function Pengeluaran() {
  const ctx = await getPageWith("expense");
  return (
    <div className="max-w-xl">
      <BackLink href="/app/keuangan">Keuangan</BackLink>
      <PageHead title="Catat pengeluaran" />
      <form action={addExpense} className="card card-pad grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Kategori<select name="category">{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="label">Tanggal<input type="date" name="date" required defaultValue={ctx.today} /></label>
        </div>
        <label className="label">Jumlah<MoneyInput name="amount" required /></label>
        <label className="label">Keterangan<input name="description" maxLength={200} placeholder="Misal: Token listrik lorong" /></label>
        <div><Submit>Simpan pengeluaran</Submit></div>
      </form>
    </div>
  );
}
