"use client";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <h1 className="text-2xl">Ada yang salah</h1>
      <p className="mt-2 text-muted">Halaman ini gagal dimuat. Datamu aman. Coba muat ulang.</p>
      <button className="btn btn-primary mt-6" onClick={() => reset()}>Coba lagi</button>
    </div>
  );
}
