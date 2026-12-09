"use client";
import { useMemo, useState } from "react";
import { MoneyInput, Submit } from "@/components/client";

type Row = { type: string; periodStart: string; owe: number; paidZero: boolean };
const rp = (n: number) => "Rp " + Math.round(n).toLocaleString("id-ID");

export function CheckoutForm({ id, dep, credit, rows, defaultDate, noticeRule, suggestPenalty, action }: {
  id: string; dep: number; credit: number; rows: Row[]; defaultDate: string; noticeRule: boolean; suggestPenalty: boolean; action: (fd: FormData) => void;
}) {
  const [date, setDate] = useState(defaultDate);
  const [dmg, setDmg] = useState(0), [clean, setClean] = useState(0), [etc, setEtc] = useState(0);
  const [penalty, setPenalty] = useState(suggestPenalty && noticeRule);
  const s = useMemo(() => {
    const owe = rows.filter((r) => !(r.type === "rent" && r.periodStart > date && r.paidZero)).reduce((x, r) => x + r.owe, 0);
    const ded = dmg + clean + etc + (penalty ? Math.round(dep * 0.5) : 0);
    const need = owe + ded, fromCredit = Math.min(credit, need), used = Math.min(dep, need - fromCredit);
    return { owe, ded, used, back: dep - used + credit - fromCredit, still: need - fromCredit - used };
  }, [rows, date, dmg, clean, etc, penalty, dep, credit]);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="id" value={id} />
      <div className="card card-pad grid gap-4">
        <label className="label">Tanggal keluar<input type="date" name="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <fieldset className="fieldset">
          <legend className="legend">Potongan deposit</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Biaya kerusakan<MoneyInput name="dmg" onValue={setDmg} /></label>
            <label className="label">Keterangan kerusakan<input name="dmgNote" maxLength={120} /></label>
            <label className="label">Biaya kebersihan<MoneyInput name="clean" onValue={setClean} /></label>
            <label className="label">Potongan lain<MoneyInput name="etc" onValue={setEtc} /></label>
          </div>
          <label className="label">Keterangan potongan lain<input name="etcNote" maxLength={120} /></label>
          {noticeRule ? (
            <label className="flex items-start gap-3 text-[15px]"><input type="checkbox" name="penalty" checked={penalty} onChange={(e) => setPenalty(e.target.checked)} /><span>Keluar tanpa pemberitahuan 30 hari (potong 50% deposit)</span></label>
          ) : null}
        </fieldset>
      </div>
      <div className="card card-pad" aria-live="polite">
        <h2 className="mb-3">Perhitungan</h2>
        <dl className="grid gap-2 text-[15px]">
          {[["Deposit yang sudah dibayar", dep], ...(credit ? [["Saldo lebih bayar", credit]] : []), ["Tunggakan sampai tanggal keluar", s.owe], ["Potongan", s.ded]].map(([k, v]) => (
            <div key={String(k)} className="flex justify-between gap-3"><dt className="text-muted">{k}</dt><dd className="money font-semibold">{rp(Number(v))}</dd></div>
          ))}
          <div className="mt-1 flex justify-between gap-3 border-t border-line pt-3 text-lg font-bold">
            <dt>{s.still > 0 ? "Penghuni masih harus bayar" : "Kembalikan ke penghuni"}</dt>
            <dd className={`money ${s.still > 0 ? "text-late" : "text-ok"}`}>{rp(s.still > 0 ? s.still : s.back)}</dd>
          </div>
        </dl>
        <p className="hint mt-3">Tagihan sewa setelah tanggal keluar yang belum dibayar akan dibatalkan. Saldo lebih bayar lalu deposit dipakai untuk melunasi tunggakan dan potongan. Sisanya dikembalikan ke penghuni.</p>
      </div>
      <div><Submit pendingText="Memproses">Selesaikan keluar</Submit></div>
    </form>
  );
}
