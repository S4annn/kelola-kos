"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/lib/lang-action";

export function LangToggle({ lang }: { lang: "id" | "en" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: "id" | "en") => {
    start(async () => { await setLang(l); router.refresh(); });
  };
  return (
    <div role="group" aria-label={lang === "en" ? "Language" : "Bahasa"} className={`flex rounded-xl bg-sunk p-0.5 text-[13px] font-bold ${pending ? "opacity-60" : ""}`}>
      {(["id", "en"] as const).map((l) => (
        <button key={l} type="button" onClick={() => set(l)} aria-pressed={lang === l}
          className={`min-h-9 min-w-9 rounded-[10px] px-2 uppercase transition ${lang === l ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{l}</button>
      ))}
    </div>
  );
}
