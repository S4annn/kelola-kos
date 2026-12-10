"use client";
import { useEffect, useState } from "react";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();

/** Mendaftarkan service worker dan menyimpan event pemasangan dari Chrome/Android. */
export function PwaRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator && location.hostname !== "localhost") navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    const onPrompt = (e: Event) => { e.preventDefault(); deferred = e as InstallEvent; listeners.forEach((f) => f()); };
    const onInstalled = () => { deferred = null; listeners.forEach((f) => f()); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  return null;
}

/** Tombol "Pasang aplikasi". Android/Chrome: dialog pasang langsung. iPhone: petunjuk lewat tombol Bagikan. */
export function InstallButton({ className = "btn btn-sm" }: { className?: string }) {
  const [, tick] = useState(0);
  const [mode, setMode] = useState<"none" | "prompt" | "ios">("none");
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const update = () => {
      const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      setMode(standalone ? "none" : deferred ? "prompt" : ios ? "ios" : "none");
      tick((n) => n + 1);
    };
    update();
    listeners.add(update);
    return () => { listeners.delete(update); };
  }, []);
  if (mode === "none") return null;
  return (
    <>
      <button type="button" className={className} onClick={async () => {
        if (mode === "prompt" && deferred) { await deferred.prompt(); await deferred.userChoice; deferred = null; setMode("none"); }
        else setHelp((v) => !v);
      }}>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
        Pasang aplikasi
      </button>
      {help ? (
        <div role="dialog" aria-label="Cara memasang di iPhone" className="card fixed inset-x-3 bottom-24 z-50 mx-auto max-w-sm p-4 text-[15px] md:bottom-6">
          <p className="font-bold">Pasang di iPhone</p>
          <ol className="mt-2 grid list-decimal gap-1 pl-5 text-muted">
            <li>Buka halaman ini di Safari.</li>
            <li>Ketuk tombol Bagikan (kotak dengan panah ke atas).</li>
            <li>Pilih <b className="text-ink">Tambah ke Layar Utama</b>, lalu <b className="text-ink">Tambah</b>.</li>
          </ol>
          <button type="button" className="btn btn-sm mt-3" onClick={() => setHelp(false)}>Tutup</button>
        </div>
      ) : null}
    </>
  );
}
