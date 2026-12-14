import { BookHeart, CloudCheck, Feather, Flower2, Music, ScrollText, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/client";
import { Flash, type SearchParams } from "@/components/flash";
import { OPIEKUN_PHONE, SiteFooter, SiteHeader } from "@/components/site";
import { Card, Field, Input } from "@/components/ui";
import { createLastWish, renewWishLink } from "./actions";

export const metadata: Metadata = {
  title: "Ostatnia Wola – zaplanuj własne pożegnanie – Ostoja",
  description:
    "Zapisz, jak ma wyglądać Twoje pożegnanie: forma pochówku, muzyka, trumna lub urna, słowa do bliskich. Plan udostępnisz zaufanym osobom. Bez konta i bez opłat.",
};
export const dynamic = "force-dynamic";

const STEPS = [
  { icon: Feather, title: "Załóż plan", text: "Wystarczy imię i e-mail. Nie zakładasz konta ani hasła – dostajesz prywatny link." },
  { icon: CloudCheck, title: "Uzupełniaj w swoim tempie", text: "Plan zapisuje się w chmurze. Wracasz do niego z linku i zmieniasz, kiedy chcesz." },
  { icon: Users, title: "Udostępnij zaufanym osobom", text: "Do 5 osób dostanie link tylko do odczytu. Dostęp odbierzesz w każdej chwili." },
];

const WHAT = [
  { icon: ScrollText, text: "Forma pochówku i rodzaj ceremonii" },
  { icon: BookHeart, text: "Trumna lub urna, miejsce spoczynku, ubiór" },
  { icon: Music, text: "Muzyka – do 3 utworów i moment, w którym mają zabrzmieć" },
  { icon: Flower2, text: "Kwiaty, przemówienia i czytania" },
  { icon: Feather, text: "Pożegnanie – słowa do bliskich" },
  { icon: ShieldCheck, text: "Inne życzenia, np. spotkanie po pogrzebie, kogo zawiadomić" },
];

export default function LastWishPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="flex min-h-dvh flex-col bg-ground-family">
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-sage-soft">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
            <p className="text-[15px] font-semibold uppercase tracking-wide text-brand-dark">Planer Ostatnia Wola</p>
            <h1 className="mt-2 max-w-3xl font-serif text-[34px] leading-tight sm:text-[46px]">Zaplanuj własne pożegnanie</h1>
            <p className="mt-3 max-w-2xl text-[18px] text-muted">
              Zapisz, jak ma wyglądać Twoje pożegnanie: muzyka, trumna lub urna, słowa do bliskich. Plan udostępnisz zaufanym osobom – w
              najtrudniejszych dniach nie będą musieli zgadywać.
            </p>
            <ol className="mt-8 grid gap-4 sm:grid-cols-3">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="rounded-[14px] border border-line bg-card p-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-sage text-ink">
                      <Icon size={20} />
                    </span>
                    <span className="text-[14px] font-semibold text-muted">Krok {i + 1}</span>
                  </div>
                  <h2 className="mt-3 font-serif text-[21px] leading-tight">{title}</h2>
                  <p className="mt-1 text-[15px] text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[1fr_1.1fr]">
          <section aria-labelledby="co-zapiszesz">
            <h2 id="co-zapiszesz" className="font-serif text-[28px] leading-tight">Co możesz zapisać</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {WHAT.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-soft text-brand-dark">
                    <Icon size={18} />
                  </span>
                  <span className="pt-1.5">{text}</span>
                </li>
              ))}
            </ul>
            <h2 className="mt-8 font-serif text-[24px] leading-tight">Dobrze wiedzieć</h2>
            <dl className="mt-3 flex flex-col gap-3 text-[15px]">
              <div>
                <dt className="font-semibold">To nie jest testament</dt>
                <dd className="text-muted">
                  Plan to Twoje życzenia dla bliskich. Nie zastępuje testamentu – o spadku decyduje testament sporządzony zgodnie z prawem.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Kto zobaczy plan</dt>
                <dd className="text-muted">
                  Tylko Ty i osoby, którym go udostępnisz. Zakład pogrzebowy zobaczy go dopiero wtedy, gdy bliscy sami mu go pokażą.
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Zawsze możesz zmienić zdanie</dt>
                <dd className="text-muted">Zmienisz plan, odbierzesz komuś dostęp albo usuniesz plan jednym przyciskiem.</dd>
              </div>
            </dl>
          </section>

          <div id="plan-formularz" className="flex scroll-mt-4 flex-col gap-4">
            <Flash searchParams={searchParams} />
            <Card aria-labelledby="nowy-plan-tytul">
              <h2 id="nowy-plan-tytul" className="font-serif text-[24px] leading-tight">
                Załóż plan
              </h2>
              <p className="mt-1 text-[15px] text-muted">Bezpłatnie. Uzupełnisz go od razu albo później.</p>
              <form action={createLastWish} className="mt-4 flex flex-col gap-4">
                <Field id="author_name" label="Imię i nazwisko">
                  <Input id="author_name" name="author_name" autoComplete="name" required minLength={3} maxLength={120} />
                </Field>
                <Field id="author_email" label="E-mail" hint="Wyślemy na niego prywatny link do planu.">
                  <Input id="author_email" name="author_email" type="email" autoComplete="email" required maxLength={254} aria-describedby="author_email-hint" />
                </Field>
                <label className="flex items-start gap-3 text-[15px]">
                  <input type="checkbox" name="zgoda" required className="mt-1 size-5 shrink-0 accent-brand" />
                  <span>
                    Zgadzam się, żeby Ostoja przechowywała mój plan, dopóki go nie usunę – także informację o wyznaniu, jeśli wybiorę ceremonię
                    religijną. Szczegóły:{" "}
                    <Link href="/prywatnosc" className="font-semibold text-brand">
                      prywatność
                    </Link>
                    .
                  </span>
                </label>
                <SubmitButton full pendingLabel="Zakładam plan…">
                  Załóż plan
                </SubmitButton>
              </form>
            </Card>
            <Card aria-labelledby="zgubiony-link-tytul">
              <h2 id="zgubiony-link-tytul" className="text-[17px] font-semibold">
                Masz już plan i nie możesz znaleźć linku?
              </h2>
              <p className="mt-1 text-[15px] text-muted">Wyślemy nowy link na adres podany przy zakładaniu planu. Poprzedni przestanie działać.</p>
              <form action={renewWishLink} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Field id="renew_email" label="E-mail">
                    <Input id="renew_email" name="email" type="email" autoComplete="email" required maxLength={254} />
                  </Field>
                </div>
                <SubmitButton variant="secondary" pendingLabel="Wysyłam…">
                  Wyślij nowy link
                </SubmitButton>
              </form>
            </Card>
            <p className="text-center text-sm text-muted">
              Wolisz porozmawiać? Opiekun Ostoi:{" "}
              <a href={`tel:${OPIEKUN_PHONE.replace(/\s/g, "")}`} className="font-semibold text-brand">
                {OPIEKUN_PHONE}
              </a>
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
