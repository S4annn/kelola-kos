import { eq } from "drizzle-orm";
import { db } from "@/db";
import { properties } from "@/db/schema";
import { requireUser } from "@/lib/server";
import { Submit } from "@/components/client";
import { createProperty, createDemo } from "../actions";

export const metadata = { title: "Mulai" };

export default async function Mulai() {
  const user = await requireUser();
  const has = (await db.select({ id: properties.id }).from(properties).where(eq(properties.ownerId, user.id))).length > 0;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="hero mb-6">
        <div className="relative z-10">
          <h1>{has ? "Tambah kos" : `Selamat datang${user.name ? `, ${user.name.split(" ")[0]}` : ""}`}</h1>
          <p className="mt-2 max-w-lg text-[17px] text-ink/80">{has ? "Isi data kos yang ingin ditambahkan." : "Isi data kos pertamamu. Setelah itu tinggal tambahkan tipe kamar, nomor kamar, lalu check-in penghuni."}</p>
        </div>
      </div>
      <form action={createProperty} className="card card-pad grid gap-4">
        <label className="label">Nama kos<input name="name" required maxLength={80} placeholder="Misal: Kos Melati Putri" /></label>
        <label className="label">Alamat<input name="address" maxLength={300} /></label>
        <label className="label">Jenis kos
          <select name="gender" defaultValue="campur"><option value="campur">Campur</option><option value="putra">Putra</option><option value="putri">Putri</option><option value="pasutri">Pasutri</option></select>
        </label>
        <div><Submit>Simpan kos</Submit></div>
      </form>
      {!has ? (
        <div className="card card-pad mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold">Mau coba dulu?</p>
            <p className="text-[15px] text-muted">Buat kos contoh berisi 12 kamar, 8 penghuni, dan riwayat tagihan. Bisa dihapus kapan saja.</p>
          </div>
          <form action={createDemo}><Submit className="btn" pendingText="Membuat data contoh">Coba dengan data contoh</Submit></form>
        </div>
      ) : null}
    </div>
  );
}
