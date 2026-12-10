import { redirect } from "next/navigation";
import Link from "next/link";
import { auth, signIn } from "@/auth";
import { Submit } from "@/components/client";
import { Icon } from "@/components/ui";
import { getLang } from "@/lib/i18n";
import { COPY } from "@/lib/copy";
import { CONTACT, waHref } from "@/lib/contact";

export const metadata = { title: "Masuk" };

export default async function Masuk({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (session?.user) redirect("/app");
  const { error } = await searchParams;
  const devLogin = process.env.ENABLE_DEV_LOGIN === "1";
  const c = COPY[await getLang()].login;
  return (
    <div className="mx-auto max-w-md px-5 py-12">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl">{c.title}</h1>
        <p className="mt-2 text-muted">{c.body}</p>
        {error ? <p role="alert" className="mt-4 rounded-xl bg-late-50 p-3 text-sm font-semibold text-late">{c.error}</p> : null}
        <form className="mt-6" action={async () => { "use server"; await signIn("google", { redirectTo: "/app" }); }}>
          <Submit className="btn w-full min-h-12 text-base" pendingText={c.pending}>
            <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5"/></svg>
            {c.google}
          </Submit>
        </form>
        {devLogin ? (
          <form className="mt-3" action="/api/dev-login" method="post">
            <button className="btn w-full">Masuk akun uji (hanya lokal)</button>
          </form>
        ) : null}
        <p className="mt-6 text-[13px] text-muted">{c.agree[0]}<Link className="link" href="/ketentuan">{c.agree[1]}</Link>{c.agree[2]}<Link className="link" href="/privasi">{c.agree[3]}</Link>{c.agree[4]}</p>
        <a className="mt-4 inline-flex items-center gap-2 text-[14px] font-semibold text-ok" target="_blank" rel="noopener" href={waHref(CONTACT.wa, "Halo, saya butuh bantuan masuk ke Juragan Kos.")}><Icon name="wa" className="size-4" />{c.help}</a>
      </div>
    </div>
  );
}
