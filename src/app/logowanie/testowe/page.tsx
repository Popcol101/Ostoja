import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flash, type SearchParams } from "@/components/flash";
import { Logo } from "@/components/site";
import { Notice } from "@/components/ui";
import { asServer } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/labels";
import { demoModeEnabled } from "@/lib/session";
import { loginDemo } from "../actions";

export const metadata: Metadata = { title: "Konta testowe", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Account = { user_id: string; email: string; display_name: string; role: string; home_name: string };

/** Konta testowe jednym kliknięciem – tylko w trybie demo (DEMO_MODE=true) i tylko pod tym adresem, bez linku ze strony logowania. */
export default async function DemoAccounts({ searchParams }: { searchParams: SearchParams }) {
  if (!demoModeEnabled()) notFound();
  const accounts = await asServer((tx) => tx<Account[]>`select * from demo_accounts()`);

  return (
    <main className="min-h-dvh bg-ground px-4 py-10">
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <div>
          <Logo />
          <h1 className="mt-6 font-serif text-[32px] leading-tight">Konta testowe</h1>
        </div>
        <Flash searchParams={searchParams} />
        <Notice tone="warn" title="Wersja testowa">
          Wszystkie zakłady, osoby i numery w tej wersji są fikcyjne. Ta strona działa tylko w trybie demo.
        </Notice>
        <ul className="flex flex-col gap-2">
          {accounts.map((a) => (
            <li key={a.user_id}>
              <form action={loginDemo}>
                <input type="hidden" name="userId" value={a.user_id} />
                <button
                  type="submit"
                  className="flex min-h-14 w-full flex-col items-start rounded-[14px] border border-line bg-card px-4 py-3 text-left hover:border-brand"
                >
                  <span className="font-semibold">{a.display_name}</span>
                  <span className="text-[14px] text-muted">
                    {a.home_name} · {ROLE_LABEL[a.role] ?? a.role}
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
