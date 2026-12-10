import Link from "next/link";
import type { CSSProperties } from "react";
import { auth } from "@/auth";
import { Icon } from "@/components/ui";
import { InstallButton } from "@/components/pwa";
import { KosBuilding, type BRoom } from "@/components/building";
import { rp } from "@/lib/billing";
import { PLANS, TRIAL_DAYS, yearlyPrice, type Tier } from "@/lib/plans";
import { getLang } from "@/lib/i18n";
import { COPY } from "@/lib/copy";
import { CONTACT, waHref } from "@/lib/contact";

const demoRooms: BRoom[] = [
  ["101", 1, "isi"], ["102", 1, "kosong"], ["103", 1, "telat"], ["104", 1, "isi"], ["105", 1, "isi"], ["106", 1, "isi"],
  ["201", 2, "isi"], ["202", 2, "servis"], ["203", 2, "isi"], ["204", 2, "kosong"], ["205", 2, "isi"], ["206", 2, "isi"],
  ["301", 3, "isi"], ["302", 3, "isi"], ["303", 3, "kosong"], ["304", 3, "isi"], ["305", 3, "isi"], ["306", 3, "isi"],
].map(([number, floor, state]) => ({ number, floor, state } as BRoom));

export default async function Landing() {
  const lang = await getLang();
  const c = COPY[lang];
  const session = await auth();
  const cta = session?.user ? { href: "/app", label: c.nav.openApp } : { href: "/masuk", label: c.login.google };
  const tiers = Object.keys(PLANS) as Tier[];
  const money = (n: number) => (lang === "en" ? rp(n).replace(/\./g, ",") : rp(n));
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-6 px-5 pt-10 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:pt-16">
        <div>
          <p className="inline-flex items-center gap-2 text-[15px] font-semibold text-brand"><span className="size-2 rounded-full bg-lamp shadow-[0_0_10px_var(--color-lamp)]" />{c.hero.eyebrow}</p>
          <h1 className="mt-3 text-[36px] sm:text-[52px]">{c.hero.title}</h1>
          <p className="mt-4 max-w-xl text-lg text-muted">{c.hero.body}</p>
          <ul className="mt-5 flex max-w-xl flex-wrap gap-2 text-[14px] font-semibold">
            {c.hero.tags.map((x) => <li key={x} className="rounded-full bg-surface/80 px-3 py-1.5 ring-1 ring-line">{x}</li>)}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={cta.href} className="btn btn-primary min-h-12 px-6 text-base">{cta.label}</Link>
            <a href="#harga" className="btn min-h-12 px-6 text-base">{c.hero.seePrice}</a>
          </div>
          <p className="mt-4 text-[15px] text-muted">{c.hero.trial(TRIAL_DAYS)}</p>
          <div className="mt-3"><InstallButton className="btn btn-sm" /></div>
        </div>
        <div className="relative">
          <KosBuilding rooms={demoRooms} demoRoom="103" className="mx-auto max-w-[600px]" overlays={[
            { room: "103", side: "left", className: "demo-late-chip", node: <span className="chip"><span className="size-2.5 rounded-full bg-late" /><span><b>{c.hero.chipLate[0]}</b><span className="block text-muted">{c.hero.chipLate[1]}</span></span></span> },
            { room: "103", side: "left", className: "demo-chip", node: <span className="chip"><span className="grid size-7 place-items-center rounded-full bg-ok-50 text-ok"><Icon name="check" className="size-4" /></span><span><b>{c.hero.chipPaid[0]}</b><span className="block text-muted">{c.hero.chipPaid[1]}</span></span></span> },
            { room: "204", side: "right", className: "hidden sm:block", node: <span className="chip bob-2"><span className="size-2.5 rounded-full bg-glass" /><span><b>{c.hero.chipEmpty[0]}</b><span className="block text-muted">{c.hero.chipEmpty[1]}</span></span></span> },
          ]} />
          <p className="mt-1 text-center text-[12px] text-muted">{c.hero.sample}</p>
        </div>
      </section>

      <section id="fitur" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">{c.featuresTitle}</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">{c.featuresBody}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.features.map(([icon, title, items]) => (
            <div key={title} className="card reveal p-5">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand ring-1 ring-brand-100"><Icon name={icon} /></span>
              <h3 className="mt-4 text-[19px] font-bold">{title}</h3>
              <ul className="mt-3 grid gap-2 text-[15px] text-muted">
                {items.map((x) => <li key={x} className="flex gap-2"><Icon name="check" className="mt-0.5 size-4 shrink-0 text-ok" />{x}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h2 className="text-[28px] sm:text-[36px]">{c.steps.title}</h2>
            <p className="mt-2 text-[17px] text-muted">{c.steps.body}</p>
          </div>
          <ol className="relative grid gap-3 before:absolute before:top-6 before:bottom-6 before:left-[23px] before:w-0.5 before:bg-brand-100">
            {c.steps.list.map(([title, body], i) => (
              <li key={title} className="reveal relative flex gap-4">
                <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl bg-brand font-display text-lg font-bold text-white shadow-[0_8px_18px_-10px_rgb(14_107_87/.9)]">{i + 1}</span>
                <div className="card flex-1 p-4"><p className="font-display text-[17px] font-bold">{title}</p><p className="mt-1 text-[15px] text-muted">{body}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-2 sm:px-4">
        <div className="relative mx-auto max-w-[1200px] overflow-hidden rounded-[32px] px-5 py-14 text-white sm:px-10" style={{ background: "radial-gradient(600px 400px at 85% 0%, rgb(245 185 65 / .22), transparent 70%), linear-gradient(160deg, #0e6b57, #083f35)" }}>
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div className="reveal">
              <p className="text-sm font-bold text-lamp">{c.guard.eyebrow}</p>
              <h2 className="mt-2 text-[30px] leading-tight text-white sm:text-[40px]">{c.guard.title}</h2>
              <p className="mt-4 text-[17px] text-white/75">{c.guard.body}</p>
              <ul className="mt-6 grid gap-2.5 text-[15px] text-white/90">
                {c.guard.points.map(([icon, t]) => <li key={t} className="flex gap-2.5"><Icon name={icon} className="mt-0.5 size-5 shrink-0 text-lamp" />{t}</li>)}
              </ul>
            </div>
            <div className="rounded-3xl bg-surface/95 p-4 text-ink shadow-[0_30px_60px_-30px_rgb(0_0_0/.6)] sm:p-5" aria-label={c.guard.cardTitle}>
              <p className="mb-3 flex items-center gap-2 font-display font-bold"><Icon name="shield" className="size-5 text-brand" /> {c.guard.cardTitle}</p>
              <div className="grid gap-2">
                {c.guard.alerts.map(([sev, title, detail], i) => (
                  <div key={title} className="reveal flex items-start gap-3 rounded-2xl bg-bg p-3 ring-1 ring-line" style={{ animationRangeStart: `entry ${i * 8}%` } as CSSProperties}>
                    <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${sev === "high" ? "bg-late shadow-[0_0_8px_var(--color-late)]" : sev === "medium" ? "bg-lamp" : "bg-muted/60"}`} />
                    <span className="min-w-0"><b className="text-[15px]">{title}</b><span className="block text-[13px] text-muted">{detail}</span></span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[12px] text-muted">{c.guard.sample}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-5 px-5 py-16 md:grid-cols-2">
        <div className="card reveal relative overflow-hidden p-6 sm:p-8">
          <h2 className="text-[26px] sm:text-[30px]">{c.portal.title}</h2>
          <p className="mt-2 text-[16px] text-muted">{c.portal.body}</p>
          <div aria-hidden="true" className="relative mx-auto mt-8 h-[300px] max-w-[260px]">
            <div className="absolute inset-x-6 top-0 bottom-[-40px] rounded-[30px] border-[7px] border-ink bg-bg p-4 shadow-[var(--shadow-lift)]">
              <p className="text-[11px] font-semibold text-brand">Kos Melati</p>
              <p className="font-display text-[18px] font-bold">{c.portal.phone.hi}</p>
              <div className="mt-3 rounded-2xl bg-surface p-3 ring-1 ring-line"><p className="text-[10px] text-muted">{c.portal.phone.due}</p><p className="money text-[20px] font-bold">{money(1100000)}</p><span className="btn btn-primary pointer-events-none mt-2 !min-h-8 w-full text-[12px]">{c.portal.phone.pay}</span></div>
              <div className="mt-2 grid gap-1.5 text-[11px]"><span className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">{c.portal.phone.r1}</span><span className="rounded-xl bg-surface px-3 py-2 ring-1 ring-line">{c.portal.phone.r2}</span></div>
            </div>
            <span className="chip bob absolute top-16 -left-4"><span className="grid size-6 place-items-center rounded-full bg-ok-50 text-ok"><Icon name="check" className="size-3.5" /></span>{c.portal.chip1}</span>
            <span className="chip bob-2 absolute top-44 -right-6"><Icon name="wrench" className="size-4 text-warn" />{c.portal.chip2}</span>
          </div>
        </div>
        <div className="card reveal relative overflow-hidden p-6 sm:p-8">
          <h2 className="text-[26px] sm:text-[30px]">{c.booking.title}</h2>
          <p className="mt-2 text-[16px] text-muted">{c.booking.body}</p>
          <div aria-hidden="true" className="relative mt-8 rounded-3xl bg-bg p-4 ring-1 ring-line">
            <div className="flex items-start justify-between gap-3"><div><p className="font-display text-lg font-bold">Kos Melati</p><p className="text-[13px] text-muted">Jl. Kaliurang km 7</p></div><span className="badge badge-ok">{c.booking.free}</span></div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-2xl bg-surface p-3 ring-1 ring-line"><b>{c.booking.t1[0]}</b><p className="money font-bold">{money(900000)}</p><p className="text-muted">{c.booking.t1[1]}</p></div>
              <div className="rounded-2xl bg-surface p-3 ring-1 ring-line"><b>{c.booking.t2[0]}</b><p className="money font-bold">{money(1250000)}</p><p className="text-muted">{c.booking.t2[1]}</p></div>
            </div>
            <span className="btn btn-primary pointer-events-none mt-3 w-full">{c.booking.cta}</span>
            <span className="chip bob absolute -top-5 right-4"><span className="grid size-6 place-items-center rounded-full bg-lamp-soft text-warn"><Icon name="calendar" className="size-3.5" /></span>{c.booking.chip}</span>
          </div>
          <p className="mt-4 text-[15px] text-muted">{c.booking.after}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">{c.compare.title}</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">{c.compare.body}</p>
        <div className="card reveal mt-8 overflow-hidden">
          <div className="hidden grid-cols-[1fr_1.2fr_1.4fr] gap-4 border-b border-line bg-sunk/60 px-5 py-3 text-[13px] font-bold text-muted sm:grid">
            {c.compare.head.map((h, i) => <span key={h} className={i === 2 ? "text-brand" : ""}>{h}</span>)}
          </div>
          <div className="divide">
            {c.compare.rows.map(([task, old, now]) => (
              <div key={task} className="grid gap-1 px-5 py-4 sm:grid-cols-[1fr_1.2fr_1.4fr] sm:gap-4">
                <b className="text-[15px]">{task}</b>
                <span className="flex gap-2 text-[15px] text-muted"><span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-muted/50" /><span><span className="sr-only">{c.compare.head[1]}: </span>{old}</span></span>
                <span className="flex gap-2 text-[15px]"><Icon name="check" className="mt-0.5 size-4 shrink-0 text-ok" /><span><span className="sr-only">{c.compare.head[2]}: </span>{now}</span></span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">{c.month.title}</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">{c.month.body}</p>
        <ol className="relative mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.month.list.map(([when, day, title, body]) => (
            <li key={title} className="card reveal relative p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-12 min-w-12 place-items-center rounded-2xl bg-brand px-2 font-display text-[18px] font-bold text-white shadow-[0_8px_18px_-10px_rgb(14_107_87/.9)]">{day}</span>
                <span className="text-[13px] font-semibold text-muted">{when}</span>
              </div>
              <p className="mt-4 font-display text-[19px] font-bold">{title}</p>
              <p className="mt-1 text-[15px] text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="hero">
          <div className="relative z-10 grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
            <div>
              <span className="grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-[0_10px_24px_-10px_rgb(14_107_87/.9)]"><Icon name="shield" className="size-7" /></span>
              <h2 className="mt-5 text-[28px] leading-tight sm:text-[34px]">{c.security.title}</h2>
            </div>
            <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {c.security.list.map(([icon, title, body]) => (
                <li key={title} className="reveal flex gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface/80 text-brand ring-1 ring-edge"><Icon name={icon} className="size-5" /></span>
                  <span><b className="text-[15px]">{title}</b><span className="mt-0.5 block text-[14px] text-muted">{body}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="harga" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">{c.pricing.title}</h2>
        <p className="mt-2 max-w-2xl text-[17px] text-muted">{c.pricing.body}</p>
        <div className="card mt-8 overflow-x-auto p-2 sm:p-4">
          <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[15px]">
            <thead>
              <tr>
                <th className="w-[34%] p-3" />
                {tiers.map((k) => (
                  <th key={k} className="p-3 align-bottom">
                    <span className="block font-display text-lg font-bold">{PLANS[k].name}</span>
                    <span className="money block text-[28px] font-bold">{PLANS[k].monthly ? money(PLANS[k].monthly) : "Rp 0"}</span>
                    <span className="block text-[13px] font-normal text-muted">{PLANS[k].monthly ? c.pricing.orYear(money(yearlyPrice(k))) : c.pricing.forever}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="[&_td]:border-t [&_td]:border-line [&_td]:p-3 [&_th]:border-t [&_th]:border-line [&_th]:p-3 [&_th]:font-semibold">
              <tr><th>{c.pricing.rows.fit}</th>{tiers.map((k) => <td key={k}>{c.pricing.blurb[k]}</td>)}</tr>
              <tr><th>{c.pricing.rows.rooms}</th>{tiers.map((k) => <td key={k}>{c.pricing.upTo(PLANS[k].maxRooms)}</td>)}</tr>
              <tr><th>{c.pricing.rows.staff}</th>{tiers.map((k) => <td key={k}>{PLANS[k].maxStaff || "-"}</td>)}</tr>
              <tr><th>{c.pricing.rows.core}</th>{tiers.map((k) => <td key={k}><Icon name="check" className="size-5 text-ok" /></td>)}</tr>
              <tr><th>{c.pricing.rows.waAuto}</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.waAuto ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
              <tr><th>{c.pricing.rows.detector}</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.detector ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
              <tr><th>{c.pricing.rows.booking}</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.booking ? <Icon name="check" className="size-5 text-ok" /> : "-"}</td>)}</tr>
              <tr><th>{c.pricing.rows.report}</th>{tiers.map((k) => <td key={k}>{PLANS[k].features.excel ? c.pricing.excel : c.pricing.csv}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-16">
        <h2 className="text-[28px] sm:text-[36px]">{c.faqTitle}</h2>
        <div className="mt-6 grid gap-3">
          {c.faq.map(([q, a]) => (
            <details key={q} className="card group p-4 sm:p-5">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 font-semibold">{q}<span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand transition group-open:rotate-45">+</span></summary>
              <p className="mt-2 text-[15px] text-muted">{a}</p>
            </details>
          ))}
        </div>
        <a href={waHref(CONTACT.wa, c.footer.waText)} target="_blank" rel="noopener" className="btn btn-wa mt-5"><Icon name="wa" className="size-4" />{c.faqMore}</a>
      </section>

      <section className="px-2 pb-10 sm:px-4">
        <div className="hero mx-auto grid max-w-[1200px] items-center gap-6 sm:p-10 md:grid-cols-[1.2fr_1fr]">
          <div className="relative z-10">
            <h2 className="text-[28px] leading-tight sm:text-[38px]">{c.final.title}</h2>
            <p className="mt-3 text-[17px] text-muted">{c.final.body}</p>
            <Link href={cta.href} className="btn btn-primary mt-6 min-h-12 px-6 text-base">{session?.user ? c.nav.openApp : c.final.cta(TRIAL_DAYS)}</Link>
          </div>
          <KosBuilding rooms={demoRooms.slice(0, 8).map((r) => ({ ...r, state: r.state === "telat" ? "isi" : r.state }))} className="mx-auto w-full max-w-[340px]" />
        </div>
      </section>
    </>
  );
}
