import Link from "next/link";
import { getPageWith } from "@/lib/page";
import { PERM_LABEL, DEFAULT_STAFF_PERMS } from "@/lib/server";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { ConfirmSubmit, Submit } from "@/components/client";
import { inviteStaff, updateStaff } from "../actions";
import type { StaffPerms } from "@/db/schema";

export const metadata = { title: "Penjaga" };

function PermBoxes({ perms }: { perms: StaffPerms }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {(Object.keys(PERM_LABEL) as (keyof StaffPerms)[]).map((k) => (
        <label key={k} className="flex items-start gap-3 rounded-xl bg-sunk/60 p-2.5 text-[15px]"><input type="checkbox" name={`perm_${k}`} defaultChecked={perms[k]} /><span>{PERM_LABEL[k]}</span></label>
      ))}
    </div>
  );
}

export default async function Penjaga() {
  const ctx = await getPageWith("owner");
  const list = ctx.members.filter((m) => m.active);
  const feat = ctx.plan.def.features.staff;
  return (
    <>
      <PageHead title="Penjaga" sub={`Beri akses ke penjaga atau pengelola ${ctx.prop.name}. Mereka masuk dengan akun Google sendiri dan hanya bisa melakukan yang kamu izinkan.`} />
      {!feat ? (
        <div className="hero mb-6"><div className="relative z-10"><p className="font-bold">Akun penjaga ada di paket Juragan ke atas</p><Link href="/app/langganan" className="btn btn-primary mt-3">Lihat paket</Link></div></div>
      ) : (
        <form action={inviteStaff} className="card card-pad grid gap-4">
          <h2>Tambah penjaga</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="label">Email Google penjaga<input name="email" type="email" required placeholder="nama@gmail.com" /></label>
            <label className="label">Nama<input name="name" maxLength={60} /></label>
          </div>
          <p className="text-sm font-semibold">Izin</p>
          <PermBoxes perms={DEFAULT_STAFF_PERMS} />
          <p className="hint">Semua tindakan penjaga tercatat di log aktivitas. Pembatalan, potongan, dan uang tunai yang belum disetor muncul di halaman Pemeriksaan.</p>
          <div><Submit>Tambah penjaga</Submit></div>
        </form>
      )}
      <Section title={`Penjaga aktif (${list.length} dari ${ctx.plan.def.maxStaff})`}>
        {list.length ? list.map((m) => (
          <details key={m.id} className="card mb-3 overflow-hidden">
            <summary className="row-link min-h-14 list-none"><span className="flex-1"><b>{m.name || m.email}</b><span className="block text-[13px] text-muted">{m.email}</span></span>{m.userId ? <Badge tone="ok">Sudah masuk</Badge> : <Badge tone="mute">Belum pernah masuk</Badge>}</summary>
            <form action={updateStaff} className="grid gap-3 border-t border-line p-4 sm:p-5">
              <input type="hidden" name="id" value={m.id} />
              <label className="label">Nama<input name="name" defaultValue={m.name} maxLength={60} /></label>
              <PermBoxes perms={m.perms} />
              <div className="flex flex-wrap gap-2"><Submit>Simpan izin</Submit></div>
            </form>
            <form action={updateStaff} className="flex justify-end border-t border-line p-4"><input type="hidden" name="id" value={m.id} /><input type="hidden" name="remove" value="1" /><ConfirmSubmit confirm="Tekan lagi untuk mencabut">Cabut akses</ConfirmSubmit></form>
          </details>
        )) : <Empty>Belum ada penjaga.</Empty>}
      </Section>
    </>
  );
}
