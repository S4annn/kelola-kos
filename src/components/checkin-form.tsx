"use client";
import { useState } from "react";
import { MoneyInput, Submit } from "@/components/client";

type RoomOpt = { id: string; label: string; prices: Record<number, number>; deposit: number };
const MONTHS = Array.from({ length: 12 }, (_, k) => k + 1);

type Prefill = { bookingId: string; name: string; phone: string; email: string; start: string; months: number; dp: number };
export function CheckinForm({ rooms, initial, today, fixedDay, action, prefill }: { rooms: RoomOpt[]; initial: string; today: string; fixedDay: number | null; action: (fd: FormData) => void; prefill?: Prefill }) {
  const [roomId, setRoomId] = useState(initial);
  const [months, setMonths] = useState(prefill?.months || 1);
  const [existing, setExisting] = useState(false);
  const room = rooms.find((r) => r.id === roomId) || rooms[0];
  return (
    <form action={action} className="grid gap-5">
      {prefill ? <><input type="hidden" name="bookingId" value={prefill.bookingId} /><p className="rounded-xl bg-ok-50 p-3 text-[15px] text-ok">Data diisi dari booking {prefill.name}.{prefill.dp ? ` DP Rp ${prefill.dp.toLocaleString("id-ID")} otomatis dipotong dari tagihan pertama.` : ""}</p></> : null}
      <div className="card card-pad grid gap-4">
        <h2>Kamar dan sewa</h2>
        <label className="label">Kamar
          <select name="roomId" value={roomId} onChange={(e) => setRoomId(e.target.value)} required>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Tanggal masuk<input type="date" name="start" required defaultValue={prefill?.start && prefill.start > "2000" ? prefill.start : today} /></label>
          <label className="label">Bayar setiap
            <select name="months" value={months} onChange={(e) => setMonths(Number(e.target.value))}>{MONTHS.map((m) => <option key={m} value={m}>{m === 1 ? "1 bulan (bulanan)" : m === 12 ? "12 bulan (tahunan)" : `${m} bulan`}</option>)}</select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Harga per periode<MoneyInput name="price" required defaultValue={room.prices[months]} /></label>
          <label className="label">Deposit<MoneyInput name="deposit" defaultValue={room.deposit} /></label>
        </div>
        {fixedDay && months === 1 ? <p className="hint -mt-1">Jatuh tempo kos ini setiap tanggal {fixedDay}. Bulan pertama dihitung prorata.</p> : <p className="hint -mt-1">Jatuh tempo setiap periode mengikuti tanggal masuk.</p>}
        <label className="flex items-start gap-3 rounded-xl bg-sunk p-3 text-[15px]">
          <input type="checkbox" name="existing" checked={existing} onChange={(e) => setExisting(e.target.checked)} />
          <span><b>Penghuni lama</b> yang sudah tinggal sebelum memakai aplikasi ini<span className="hint block">Deposit dianggap sudah dipegang. Tagihan tidak dibuat mundur dari tanggal masuk.</span></span>
        </label>
        {existing ? (
          <label className="-mt-2 ml-9 flex items-start gap-3 text-[15px]">
            <input type="checkbox" name="currentPaid" defaultChecked />
            <span>Sewa periode yang sedang berjalan sudah dibayar<span className="hint block">Tagihan pertama untuk periode berikutnya. Bila tidak dicentang, tagihan periode berjalan dibuat dengan jatuh tempo hari ini.</span></span>
          </label>
        ) : null}
      </div>
      <div className="card card-pad grid gap-4">
        <h2>Data penghuni</h2>
        <label className="label">Nama lengkap<input name="name" required maxLength={80} autoComplete="off" defaultValue={prefill?.name} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">No. WhatsApp<input name="phone" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" defaultValue={prefill?.phone} /></label>
          <label className="label">Email<input name="email" type="email" placeholder="untuk tanda terima pembayaran online" defaultValue={prefill?.email} /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Pekerjaan atau kampus<input name="job" /></label>
          <label className="label">Kota asal<input name="origin" /></label>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="label">Kontak darurat<input name="emName" placeholder="Nama dan hubungan" /></label>
          <label className="label">No. kontak darurat<input name="emPhone" type="tel" inputMode="tel" /></label>
          <label className="label">Plat kendaraan<input name="plate" /></label>
        </div>
        <label className="label">Catatan<textarea name="notes" rows={2} /></label>
      </div>
      <div className="flex flex-wrap gap-2"><Submit pendingText="Menyimpan check-in">Simpan dan buat tagihan</Submit></div>
    </form>
  );
}
