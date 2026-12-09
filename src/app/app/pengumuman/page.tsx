import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { fmtDate } from "@/lib/billing";
import { Empty, PageHead } from "@/components/ui";
import { Submit } from "@/components/client";
import { createNotice } from "../actions";

export const metadata = { title: "Pengumuman" };

export default async function Pengumuman() {
  const ctx = await getPageWith("notices");
  const list = [...ctx.notices].sort((a, b) => (a.date > b.date ? -1 : 1));
  return (
    <>
      <PageHead title="Pengumuman" sub="Tulis sekali, lalu kirim ke tiap penghuni atau ke grup WhatsApp kos." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <form action={createNotice} className="card card-pad grid content-start gap-4">
          <h2>Pengumuman baru</h2>
          <label className="label">Judul<input name="title" required maxLength={120} placeholder="Misal: Pemadaman air hari Minggu" /></label>
          <label className="label">Isi<textarea name="body" required rows={5} maxLength={3000} /></label>
          <div><Submit>Simpan</Submit></div>
        </form>
        <div>
          {list.length ? (
            <div className="card divide overflow-hidden">
              {list.map((n) => (
                <Link key={n.id} href={`/app/pengumuman/${n.id}`} className="block px-4 py-3.5 transition hover:bg-sunk/70 sm:px-5">
                  <b>{n.title}</b> <span className="text-[13px] text-muted">{fmtDate(n.date)}</span>
                  <p className="mt-1 line-clamp-2 text-[15px] text-muted">{n.body}</p>
                </Link>
              ))}
            </div>
          ) : <Empty>Belum ada pengumuman.</Empty>}
        </div>
      </div>
    </>
  );
}
