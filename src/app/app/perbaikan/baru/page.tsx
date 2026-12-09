import { getPageWith } from "@/lib/page";
import { BackLink, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { createTicket } from "../../actions";

export const metadata = { title: "Laporkan kerusakan" };

export default async function Baru() {
  const ctx = await getPageWith("tickets");
  const rooms = [...ctx.rooms].sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true }));
  return (
    <div className="max-w-xl">
      <BackLink href="/app/perbaikan">Perbaikan</BackLink>
      <PageHead title="Laporkan kerusakan" />
      <form action={createTicket} className="card card-pad grid gap-4">
        <label className="label">Masalah<input name="title" required maxLength={120} placeholder="Misal: Keran kamar mandi bocor" /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="label">Lokasi<select name="roomId"><option value="">Area umum</option>{rooms.map((r) => <option key={r.id} value={r.id}>Kamar {r.number}</option>)}</select></label>
          <label className="label">Urgensi<select name="urgency" defaultValue="normal"><option value="normal">Biasa</option><option value="high">Mendesak</option><option value="low">Bisa menunggu</option></select></label>
        </div>
        <label className="label">Detail<textarea name="description" rows={3} maxLength={1000} /></label>
        <div><Submit>Simpan laporan</Submit></div>
      </form>
    </div>
  );
}
