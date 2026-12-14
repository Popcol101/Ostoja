import { ArrowRight, Check, Clock, FileText, Flower2, HandCoins, Newspaper, Phone, Scale, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { OPIEKUN_PHONE, SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";
import { formatPln } from "@/lib/format";
import { FUNERAL_BENEFIT_PLN } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Ostoja – pomoc w organizacji pogrzebu",
  description:
    "Porównaj ceny zakładów pogrzebowych w swoim mieście i zamów kontakt. Zakład oddzwoni w 15 minut. Bez zakładania konta.",
};

// Układ wzorowany na stronach zakładów pogrzebowych (pasek telefonu, kafelki „W czym możemy pomóc”, pas kontaktu,
// przewodnik krok po kroku, pytania i odpowiedzi) – bez zdjęć, zgodnie z docs/identyfikacja-wizualna.md.

const HELP = [
  {
    icon: Search,
    title: "Organizacja pogrzebu",
    text: "Porównaj pełne ceny zakładów w swoim mieście. Wybrany zakład oddzwoni w 15 minut i zajmie się resztą.",
    href: "/zapytanie",
    cta: "Sprawdź ceny",
  },
  {
    icon: HandCoins,
    title: "Zasiłek pogrzebowy",
    text: `${formatPln(FUNERAL_BENEFIT_PLN)} z ZUS. Przy każdej ofercie widzisz, ile zostanie z zasiłku. Zakład może złożyć wniosek za Ciebie.`,
    href: "/#pytania",
    cta: "Jak to działa",
  },
  {
    icon: Flower2,
    title: "Opieka nad grobem",
    text: "Znicz, kwiaty i sprzątanie grobu – jednorazowo albo regularnie. Każdą wizytę potwierdzamy zdjęciem.",
    href: "/groby",
    cta: "Zamów opiekę",
  },
  {
    icon: Newspaper,
    title: "Klepsydra i pożegnanie online",
    text: "Zakład przygotuje klepsydrę do druku, a za Twoją zgodą także stronę z terminem pogrzebu do udostępnienia.",
    href: "/#krok-po-kroku",
    cta: "Krok po kroku",
  },
];

const GUIDE = [
  {
    title: "Stwierdzenie zgonu i karta zgonu",
    text: "W szpitalu kartę zgonu wystawia lekarz oddziału, w domu – lekarz rodzinny albo wezwany lekarz. Gdy zgon nastąpił w domu w nocy, zadzwoń pod 112 albo do opiekuna Ostoi.",
  },
  {
    title: "Wybór zakładu pogrzebowego",
    text: "Odpowiedz na 4 pytania i porównaj pełne ceny za ten sam zakres usług. Wybrany zakład oddzwoni w 15 minut – także w nocy – i odbierze zmarłą osobę.",
  },
  {
    title: "Akt zgonu w urzędzie stanu cywilnego",
    text: "Z kartą zgonu zgłasza się zgon w USC (najpóźniej w 3 dni). Zakład pogrzebowy może to zrobić za Ciebie na podstawie upoważnienia.",
  },
  {
    title: "Termin i ceremonia",
    text: "Z zakładem ustalasz formę pochówku, ceremonię, cmentarz i termin. Pochówek odbywa się nie wcześniej niż 24 godziny od zgonu.",
  },
  {
    title: "Zasiłek pogrzebowy i dokumenty",
    text: `Zasiłek z ZUS to ${formatPln(FUNERAL_BENEFIT_PLN)}. Zakład przygotuje wniosek z faktury i może odebrać zasiłek za Ciebie – wtedy płacisz tylko różnicę.`,
  },
];

const STEPS = [
  { title: "Odpowiedz na 4 pytania", text: "Miasto, forma pochówku, ceremonia, budżet. Nie pytamy o nic więcej." },
  { title: "Porównaj ceny", text: "Pełne kwoty za ten sam zakres usług – bez „od” i bez gwiazdek." },
  { title: "Zakład oddzwoni", text: "Wybrany zakład ma 15 minut na odpowiedź. Jeśli nie zdąży, zapytanie trafia do kolejnego." },
];

const MISSION = [
  { icon: Scale, title: "Kolejności nie da się kupić", text: "Zakłady sortujesz po odległości, cenie albo ocenach. Nikt nie płaci za wyższe miejsce." },
  { icon: Phone, title: "Twój numer dostaje jeden zakład", text: "Numer widzi tylko zakład, który przyjął zapytanie. Nie dzwoni kilka firm naraz." },
  { icon: FileText, title: "Cena za ten sam zakres", text: "Każdy zakład wycenia ten sam zestaw usług, więc kwoty da się porównać." },
  { icon: Clock, title: "Człowiek przez całą dobę", text: "Gdy nie chcesz wypełniać formularza, zadzwoń. Opiekun odbierze o każdej porze." },
];

const FAQ = [
  {
    q: "Ile kosztuje korzystanie z Ostoi?",
    a: "Dla bliskich nic. Zakład płaci Ostoi stałą opłatę za zlecenie, tylko gdy podpiszecie umowę. Ta opłata nie wpływa na kolejność na liście.",
  },
  {
    q: "Co zrobić najpierw, gdy bliska osoba zmarła?",
    a: "Potrzebna jest karta zgonu – w szpitalu wystawia ją lekarz oddziału, w domu lekarz rodzinny lub wezwany lekarz. Zakład pogrzebowy pomoże w pozostałych formalnościach.",
  },
  {
    q: "Czy zasiłek pogrzebowy pokryje koszty?",
    a: `Zasiłek pogrzebowy z ZUS wynosi ${formatPln(FUNERAL_BENEFIT_PLN)}. Przy każdej ofercie pokazujemy, ile zostanie z zasiłku albo ile trzeba dopłacić. Zakład może złożyć wniosek w Twoim imieniu.`,
  },
  {
    q: "Czy muszę zakładać konto?",
    a: "Nie. Podajesz tylko imię, nazwisko i numer telefonu, żeby zakład mógł oddzwonić. Później dostajesz link, pod którym widzisz terminy i koszty.",
  },
  {
    q: "Czy Ostoja pomoże w opiece nad grobem?",
    a: "Tak. Zamówisz znicz, kwiaty albo sprzątanie grobu jednorazowo, co tydzień, co miesiąc albo przed świętami. Po każdej wizycie dostajesz zdjęcie.",
  },
];

export default function Home() {
  const tel = OPIEKUN_PHONE.replace(/\s/g, "");
  return (
    <div className="flex min-h-dvh flex-col bg-ground-family">
      <SiteHeader />
      <main className="flex-1">
        {/* Powitanie: jedno zdanie, jeden przycisk główny, numer całodobowy i przykładowa oferta zamiast zdjęcia. */}
        <section className="relative overflow-hidden bg-sage-soft">
          <svg aria-hidden="true" viewBox="0 0 32 32" className="pointer-events-none absolute -bottom-24 -right-24 hidden w-[520px] lg:block">
            <path d="M16 5.3a7.75 10.7 0 1 0 0 21.4a7.75 10.7 0 1 0 0-21.4z" fill="#EEF1E5" />
            <path d="M16 3.25a11.25 12.75 0 1 1 0 25.5a11.25 12.75 0 1 1 0-25.5z M16 5.3a7.75 10.7 0 1 0 0 21.4a7.75 10.7 0 1 0 0-21.4z" fill="#D3DBBD" fillRule="evenodd" />
          </svg>
          <div className="relative mx-auto grid max-w-6xl gap-8 px-4 pb-12 pt-8 sm:pt-14 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:pb-16">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-[0.6px] text-brand-dark">Pomoc w organizacji pogrzebu</p>
              <h1 className="mt-2 font-serif text-[36px] leading-[1.1] sm:text-[52px]">Pomożemy zorganizować pogrzeb. Spokojnie, krok po kroku.</h1>
              <p className="mt-4 max-w-xl text-[18px] text-muted">
                Porównaj pełne ceny zakładów pogrzebowych w swoim mieście. Wybrany zakład oddzwoni w ciągu 15 minut – także w nocy.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <LinkButton href="/zapytanie" className="min-h-13 px-6 text-[17px]">
                  Sprawdź ceny w swoim mieście
                </LinkButton>
                <LinkButton href={`tel:${tel}`} variant="secondary" className="min-h-13 px-6 text-[17px]">
                  <Phone size={18} aria-hidden="true" />
                  Zadzwoń do opiekuna
                </LinkButton>
              </div>
              <p className="mt-3 text-sm text-muted">Bez zakładania konta. Twój numer trafi tylko do jednego zakładu.</p>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <p className="text-sm font-semibold text-muted">Przykładowa oferta · Łódź · kremacja z ceremonią religijną</p>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <p className="font-serif text-[24px]">Dom Pogrzebowy Cisza</p>
                <p className="text-[24px] font-semibold">{formatPln(5790)}</p>
              </div>
              <p className="mt-1 text-[15px] text-brand">Z zasiłku zostaje {formatPln(FUNERAL_BENEFIT_PLN - 5790)}</p>
              <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-4 text-[15px]">
                {["Transport i chłodnia", "Przygotowanie ciała", "Trumna do kremacji i kremacja", "Ceremonia", "Formalności i wniosek o zasiłek"].map((i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Check size={18} className="shrink-0 text-brand" aria-hidden="true" />
                    {i}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-sm text-muted">Dane przykładowe z wersji testowej.</p>
            </div>
          </div>
        </section>

        <section aria-labelledby="pomoc" className="mx-auto max-w-6xl px-4 py-12">
          <h2 id="pomoc" className="font-serif text-[30px] sm:text-[36px]">W czym możemy pomóc</h2>
          <p className="mt-2 max-w-2xl text-muted">Wszystko, czego potrzebujesz w pierwszych dniach i później – w jednym miejscu, z pełnymi cenami.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HELP.map(({ icon: Icon, title, text, href, cta }) => (
              <li key={title} className="flex flex-col rounded-[14px] border border-line bg-card p-5">
                <span aria-hidden="true" className="flex size-12 items-center justify-center rounded-full bg-sage-soft text-brand-dark">
                  <Icon size={22} />
                </span>
                <h3 className="mt-4 font-serif text-[21px] leading-tight">{title}</h3>
                <p className="mt-2 flex-1 text-[15px] text-muted">{text}</p>
                <Link href={href} className="mt-3 inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand">
                  {cta}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="kontakt" className="px-4">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 rounded-2xl bg-sage px-6 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-10">
            <div>
              <h2 id="kontakt" className="font-serif text-[28px] leading-tight text-ink">Porozmawiaj z opiekunem</h2>
              <p className="mt-1 text-ink">Odbieramy całą dobę, także w nocy, w niedziele i święta.</p>
            </div>
            <a
              href={`tel:${tel}`}
              className="inline-flex min-h-13 items-center gap-3 self-start rounded-full bg-night px-6 text-[20px] font-semibold text-white no-underline sm:self-auto"
            >
              <Phone size={20} aria-hidden="true" />
              {OPIEKUN_PHONE}
            </a>
          </div>
        </section>

        <section id="krok-po-kroku" aria-labelledby="krok" className="mx-auto max-w-6xl scroll-mt-4 px-4 py-12">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 id="krok" className="font-serif text-[30px] leading-tight sm:text-[36px]">Krok po kroku: co zrobić po śmierci bliskiej osoby</h2>
              <p className="mt-3 text-muted">
                Nie musisz wiedzieć wszystkiego od razu. Większość formalności przejmuje zakład pogrzebowy – tu jest kolejność, żeby nic Ci nie umknęło.
              </p>
              <div className="mt-6 rounded-[14px] border border-line bg-card p-5">
                <h3 className="text-[17px] font-semibold">Jak działa Ostoja</h3>
                <ol className="mt-3 flex flex-col gap-3">
                  {STEPS.map((s, i) => (
                    <li key={s.title} className="flex gap-3">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-tint text-[15px] font-semibold text-brand" aria-hidden="true">
                        {i + 1}
                      </span>
                      <span>
                        <span className="block font-semibold">{s.title}</span>
                        <span className="block text-[15px] text-muted">{s.text}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
            <ol className="flex flex-col">
              {GUIDE.map((g, i) => (
                <li key={g.title} className="flex gap-4 border-b border-line py-5 first:pt-0 last:border-b-0">
                  <span className="font-serif text-[32px] leading-none text-brand" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span>
                    <span className="block text-[18px] font-semibold">{g.title}</span>
                    <span className="mt-1 block text-muted">{g.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="ostatnia-wola" className="px-4 pb-12">
          <div className="mx-auto grid max-w-6xl gap-6 rounded-2xl border border-line bg-card px-6 py-8 sm:px-10 lg:grid-cols-[1.2fr_1fr] lg:items-center">
            <div>
              <p className="text-[15px] font-semibold uppercase tracking-wide text-brand-dark">Nowość: planer Ostatnia Wola</p>
              <h2 id="ostatnia-wola" className="mt-1 font-serif text-[28px] leading-tight sm:text-[34px]">
                Zaplanuj własne pożegnanie
              </h2>
              <p className="mt-2 text-muted">
                Wybierz formę pochówku, muzykę, trumnę lub urnę i zapisz słowa do bliskich. Plan zostaje bezpiecznie zapisany, a Ty udostępniasz go
                zaufanym osobom – w najtrudniejszych dniach nie będą musieli zgadywać.
              </p>
              <LinkButton href="/ostatnia-wola" className="mt-5">
                Zaplanuj w Ostatniej Woli
              </LinkButton>
            </div>
            <ul className="flex flex-col gap-2.5 rounded-xl bg-sage-soft p-5 text-[15px]">
              {["Forma pochówku i ceremonia", "Muzyka – do 3 utworów", "Trumna lub urna, miejsce spoczynku", "Pożegnanie – słowa do bliskich", "Do 5 zaufanych osób z linkiem do odczytu"].map((t) => (
                <li key={t} className="flex items-start gap-2.5">
                  <Check size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-brand" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="misja" className="border-y border-line bg-card">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 id="misja" className="font-serif text-[30px] sm:text-[36px]">Nasza misja</h2>
                <p className="mt-2 max-w-2xl text-muted">Pogrzeb organizuje się w kilka dni, w żałobie. Chcemy, żeby było przy tym jasno, uczciwie i spokojnie.</p>
              </div>
              <Link href="/misja" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand">
                Przeczytaj o misji Ostoi
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {MISSION.map(({ icon: Icon, title, text }) => (
                <li key={title} className="rounded-[14px] bg-ground-family p-5">
                  <Icon size={22} className="text-brand" aria-hidden="true" />
                  <p className="mt-2 font-semibold">{title}</p>
                  <p className="mt-1 text-[15px] text-muted">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="pytania" aria-labelledby="faq" className="mx-auto max-w-3xl scroll-mt-4 px-4 py-12">
          <h2 id="faq" className="text-center font-serif text-[30px] sm:text-[36px]">Pytania i odpowiedzi</h2>
          <div className="mt-6 flex flex-col border-t border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group border-b border-line">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[17px] font-semibold">
                  {f.q}
                  <span aria-hidden="true" className="text-[22px] text-brand group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-4 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="dla-zakladow" className="bg-sage-soft">
          <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 id="dla-zakladow" className="font-serif text-[26px]">Prowadzisz zakład pogrzebowy?</h2>
              <p className="mt-1 max-w-xl text-brand-dark">
                Zapytania z Twojej okolicy, kalendarz karawanów i sal, dokumenty jednym kliknięciem. Płacisz tylko za podpisane umowy.
              </p>
            </div>
            <Link href="/logowanie" className="inline-flex min-h-11 items-center font-semibold text-brand-dark underline underline-offset-4">
              Wejdź do panelu zakładu
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
