"use client";
import { useState } from "react";
import { MoneyInput, Submit } from "@/components/client";

type RoomOpt = { id: string; label: string; prices: Record<string, number>; deposit: number };
const PERIODS: [string, string][] = [["monthly", "Bulanan"], ["3m", "3 bulan"], ["6m", "6 bulan"], ["yearly", "Tahunan"]];

export function CheckinForm({ rooms, initial, today, fixedDay, action }: { rooms: RoomOpt[]; initial: string; today: string; fixedDay: number | null; action: (fd: FormData) => void }) {
  const [roomId, setRoomId] = useState(initial);
  const [period, setPeriod] = useState("monthly");
  const [existing, setExisting] = useState(false);
  const room = rooms.find((r) => r.id === roomId) || rooms[0];
  return (
    <form action={action} className="grid gap-5">
      <div className="card card-pad grid gap-4">
        <h2>Kamar dan sewa</h2>
        <label className="label">Kamar
          <select name="roomId" value={roomId} onChange={(e) => setRoomId(e.target.value)} required>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
          </select>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Tanggal masuk<input type="date" name="start" required defaultValue={today} /></label>
          <label className="label">Periode bayar
            <select name="period" value={period} onChange={(e) => setPeriod(e.target.value)}>{PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Harga per periode<MoneyInput name="price" required defaultValue={room.prices[period]} /></label>
          <label className="label">Deposit<MoneyInput name="deposit" defaultValue={room.deposit} /></label>
        </div>
        {fixedDay && period === "monthly" ? <p className="hint -mt-1">Jatuh tempo kos ini setiap tanggal {fixedDay}. Bulan pertama dihitung prorata.</p> : <p className="hint -mt-1">Jatuh tempo setiap periode mengikuti tanggal masuk.</p>}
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
        <label className="label">Nama lengkap<input name="name" required maxLength={80} autoComplete="off" /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">No. WhatsApp<input name="phone" type="tel" inputMode="tel" placeholder="08xxxxxxxxxx" /></label>
          <label className="label">Email<input name="email" type="email" placeholder="untuk tanda terima pembayaran online" /></label>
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
