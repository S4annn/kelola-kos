"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export function Submit({ children, className = "btn btn-primary", pendingText = "Menyimpan" }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending} aria-busy={pending}>
      {pending ? pendingText : children}
    </button>
  );
}

/** Tombol hapus/batal dua langkah: klik pertama meminta konfirmasi, klik kedua mengirim formulir. */
export function ConfirmSubmit({ children, confirm = "Tekan lagi untuk yakin", className = "btn btn-danger" }: { children: ReactNode; confirm?: string; className?: string }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  useEffect(() => { if (!armed) return; const t = setTimeout(() => setArmed(false), 4000); return () => clearTimeout(t); }, [armed]);
  return (
    <button
      type={armed ? "submit" : "button"}
      className={className}
      disabled={pending}
      onClick={(e) => { if (!armed) { e.preventDefault(); setArmed(true); } }}
      aria-live="polite"
    >
      {pending ? "Memproses" : armed ? confirm : children}
    </button>
  );
}

const fmt = (v: string) => { const n = parseInt(v.replace(/[^\d]/g, ""), 10); return isNaN(n) ? "" : n.toLocaleString("id-ID"); };
export function MoneyInput({ name, defaultValue, required, id, onValue }: { name: string; defaultValue?: number; required?: boolean; id?: string; onValue?: (n: number) => void }) {
  const [v, setV] = useState(defaultValue ? defaultValue.toLocaleString("id-ID") : "");
  const [prev, setPrev] = useState(defaultValue);
  if (prev !== defaultValue) { setPrev(defaultValue); setV(defaultValue ? defaultValue.toLocaleString("id-ID") : ""); }
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">Rp</span>
      <input
        id={id} name={name} inputMode="numeric" autoComplete="off" required={required} value={v} className="pl-10"
        onChange={(e) => { const f = fmt(e.target.value); setV(f); onValue?.(parseInt(f.replace(/\./g, "") || "0", 10)); }}
      />
    </div>
  );
}

export function CopyButton({ text, label = "Salin", className = "btn" }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); } catch { window.prompt("Salin teks ini:", text); } }}>
      {done ? "Tersalin" : label}
    </button>
  );
}

export function PrintButton({ label = "Cetak atau simpan PDF" }: { label?: string }) {
  return <button type="button" className="btn no-print" onClick={() => window.print()}>{label}</button>;
}

/** Menampilkan pesan yang diset server action (dibaca layout dari cookie "flash"). */
export function Flash({ data }: { data?: string }) {
  const [dismissed, setDismissed] = useState<string | null>(null);
  let msg: { message: string; tone: string } | null = null;
  if (data && dismissed !== data) { try { msg = JSON.parse(data); } catch { msg = null; } }
  useEffect(() => {
    if (!data) return;
    document.cookie = "flash=; Max-Age=0; path=/";
    const t = setTimeout(() => setDismissed(data), 4500);
    return () => clearTimeout(t);
  }, [data]);
  if (!msg) return <div role="status" aria-live="polite" className="sr-only" />;
  return (
    <div role="status" aria-live="polite" className={`toast fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-2xl px-4 py-3 text-[15px] font-semibold shadow-[var(--shadow-lift)] md:bottom-6 ${msg.tone === "error" ? "bg-late text-white" : "bg-ink text-white"}`}>
      {msg.message}
    </div>
  );
}
