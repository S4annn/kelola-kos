import { getPageWith } from "@/lib/page";
import { addDays } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { MoneyInput, Submit } from "@/components/client";
import { createOtherInvoice } from "../../actions";

export const metadata = { title: "Tagihan lain" };

export default async function Baru({ searchParams }: { searchParams: Promise<{ tenant?: string }> }) {
  const ctx = await getPageWith("billing");
  const { tenant } = await searchParams;
  const list = ctx.tenants.filter((t) => ctx.activeContractOfTenant(t.id)).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="max-w-xl">
      <BackLink href="/app/tagihan">Tagihan</BackLink>
      <PageHead title="Tagihan lain" sub="Untuk biaya satu kali, misalnya ganti kunci hilang atau sewa parkir tambahan." />
      {list.length ? (
        <form action={createOtherInvoice} className="card card-pad grid gap-4">
          <label className="label">Penghuni<select name="tenantId" defaultValue={tenant}>{list.map((t) => <option key={t.id} value={t.id}>{t.name}, kamar {ctx.room(ctx.activeContractOfTenant(t.id)!.roomId)?.number}</option>)}</select></label>
          <label className="label">Untuk<input name="desc" required maxLength={120} placeholder="Misal: Ganti kunci hilang" /></label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Jumlah<MoneyInput name="amount" required /></label>
            <label className="label">Jatuh tempo<input type="date" name="due" required defaultValue={addDays(ctx.today, 7)} /></label>
          </div>
          <div><Submit>Buat tagihan</Submit></div>
        </form>
      ) : <Empty>Belum ada penghuni aktif.</Empty>}
    </div>
  );
}
