import { getPageWith } from "@/lib/page";
import { own } from "@/lib/server";
import { depositPaid, diffDays, leftOf, remainOf, unpaidDeposit, type ContractLike, type InvoiceLike } from "@/lib/billing";
import { BackLink, Empty, PageHead } from "@/components/ui";
import { CheckoutForm } from "@/components/checkout-form";
import { checkout } from "../../../actions";

export const metadata = { title: "Proses keluar" };

export default async function Keluar({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getPageWith("checkin");
  const { id } = await params;
  const t = own(ctx.tenants.find((x) => x.id === id), ctx.prop);
  const c = ctx.activeContractOfTenant(t.id);
  if (!c) return (<><BackLink href={`/app/penghuni/${t.id}`}>{t.name}</BackLink><Empty>{t.name} sudah tidak punya kontrak aktif.</Empty></>);
  const invs = ctx.invoices as InvoiceLike[];
  const rows = invs.filter((i) => i.contractId === c.id && i.status !== "void").map((i) => ({
    type: i.type, periodStart: i.periodStart, owe: Math.max(0, remainOf(i, ctx.paid) - unpaidDeposit(i, ctx.paid)), paidZero: !(ctx.paid.get(i.id) || 0),
  }));
  const date = c.endDate || ctx.today;
  const credit = ctx.payments.filter((p) => p.tenantId === t.id && p.status !== "reversed").reduce((x, p) => x + Math.max(0, leftOf(p)), 0);
  const suggest = !c.noticeDate || diffDays(c.noticeDate, date) < 30;
  return (
    <div className="max-w-2xl">
      <BackLink href={`/app/penghuni/${t.id}`}>{t.name}</BackLink>
      <PageHead title={`Proses keluar: ${t.name}`} sub={`Kamar ${ctx.room(c.roomId)?.number}. Setelah selesai, kamar kembali kosong.`} />
      <CheckoutForm id={c.id} dep={depositPaid(c as ContractLike, invs, ctx.paid)} credit={credit} rows={rows} defaultDate={date} noticeRule={ctx.prop.noticeRule} suggestPenalty={suggest} action={checkout} />
    </div>
  );
}
