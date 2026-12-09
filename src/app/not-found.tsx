import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 className="text-2xl">Halaman tidak ditemukan</h1>
      <p className="mt-2 text-muted">Link mungkin salah ketik atau tagihannya sudah tidak ada.</p>
      <Link href="/" className="btn mt-6">Ke halaman utama</Link>
    </div>
  );
}
