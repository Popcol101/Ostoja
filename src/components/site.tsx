import { Phone } from "lucide-react";
import Link from "next/link";
import { OfflineBanner } from "./client";

export const OPIEKUN_PHONE = process.env.NEXT_PUBLIC_OPIEKUN_PHONE ?? "+48 000 000 000";

/** Znak „O i droga”: litera O (kontrast jak w Newsreaderze) w ciemnej szałwii, wnętrze w szałwii #A9B686 i jasna droga
 * od progu O do środka. Do 24 px grubsze O i droga. Pliki: public/brand/ (scripts/brand/build_logo.py). */
export function Mark({ size = 30, onDark = false }: { size?: number; onDark?: boolean }) {
  const ring = onDark ? "#E6EADB" : "#4C5A38";
  const road = onDark ? "#2A3122" : "#F9F7F2";
  const small = size <= 24;
  const inner = small ? "M16 6a7 9.9 0 1 0 0 19.8a7 9.9 0 1 0 0-19.8z" : "M16 5.3a7.75 10.7 0 1 0 0 21.4a7.75 10.7 0 1 0 0-21.4z";
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <path d={inner} fill="#A9B686" />
      <path d={`M16 3.25a11.25 12.75 0 1 1 0 25.5a11.25 12.75 0 1 1 0-25.5z ${inner}`} fill={ring} fillRule="evenodd" />
      <path d={small ? "M16 25.4V18" : "M16 26.2V17.5"} stroke={road} strokeWidth={small ? 2.8 : 2.1} strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <Link href="/" className={`flex items-center gap-2.5 no-underline ${onDark ? "text-[#E6EADB]" : "text-ink"} ${className}`}>
      <Mark onDark={onDark} />
      <span className="font-serif text-[25px] font-medium leading-none">Ostoja</span>
    </Link>
  );
}

/** Główne pozycje menu strony dla bliskich (górny pasek). */
export const SITE_NAV = [
  { href: "/zapytanie", label: "Zorganizuj pogrzeb" },
  { href: "/groby", label: "Opieka nad grobem" },
  { href: "/ostatnia-wola", label: "Ostatnia Wola" },
  { href: "/#krok-po-kroku", label: "Krok po kroku" },
  { href: "/#pytania", label: "Pytania" },
  { href: "/misja", label: "Misja" },
];

const tel = (phone: string) => `tel:${phone.replace(/\s/g, "")}`;

export function SiteHeader() {
  return (
    <>
      <OfflineBanner />
      {/* Pasek telefonu całodobowego – jak w zakładach pogrzebowych: numer zawsze na wierzchu. */}
      <div className="bg-sage text-ink print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 text-[14px]">
          <a href={tel(OPIEKUN_PHONE)} className="flex min-h-11 items-center gap-2 font-semibold text-ink no-underline">
            <Phone size={16} aria-hidden="true" />
            <span>
              <span className="hidden sm:inline">Opiekun całą dobę, także w nocy i w święta: </span>
              <span className="sm:hidden">Opiekun 24 h: </span>
              {OPIEKUN_PHONE}
            </span>
          </a>
          <span className="hidden text-brand-dark md:inline">Bezpłatnie dla bliskich · bez zakładania konta</span>
          <Link href="/logowanie" className="hidden min-h-11 items-center font-semibold text-ink sm:inline-flex">
            Panel zakładu
          </Link>
        </div>
      </div>
      <header className="border-b border-line bg-ground-family print:hidden">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-1 px-4 pt-3 lg:flex-nowrap lg:py-4">
          <Logo />
          <nav aria-label="Główne" className="-mx-4 w-[calc(100%+2rem)] overflow-x-auto px-4 lg:mx-0 lg:ml-auto lg:w-auto lg:overflow-visible lg:px-0">
            <ul className="flex w-max gap-1 py-2 lg:rounded-full lg:border lg:border-line lg:bg-card lg:p-1">
              {SITE_NAV.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    className="flex min-h-11 items-center whitespace-nowrap rounded-full px-3.5 text-[15px] font-semibold text-ink no-underline hover:bg-sage-soft"
                  >
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}

const FOOTER_COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Dla bliskich",
    links: [
      { href: "/zapytanie", label: "Zorganizuj pogrzeb" },
      { href: "/groby", label: "Opieka nad grobem" },
      { href: "/ostatnia-wola", label: "Ostatnia Wola – plan pożegnania" },
      { href: "/#krok-po-kroku", label: "Krok po kroku" },
      { href: "/#pytania", label: "Pytania i odpowiedzi" },
    ],
  },
  {
    title: "Ostoja",
    links: [
      { href: "/misja", label: "Misja" },
      { href: "/regulamin-partnera", label: "Dla zakładów" },
      { href: "/logowanie", label: "Panel zakładu" },
    ],
  },
  {
    title: "Dokumenty",
    links: [
      { href: "/regulamin", label: "Regulamin" },
      { href: "/prywatnosc", label: "Prywatność" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-night text-night-text print:hidden">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-6 border-b border-night-line pb-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex max-w-md flex-col gap-2">
            <span className="flex items-center gap-2.5 font-serif text-[24px] text-white">
              <Mark size={30} onDark />
              Ostoja
            </span>
            <p className="text-[15px]">Pomagamy bliskim przejść przez organizację pogrzebu spokojnie, z pełnymi cenami i człowiekiem pod telefonem.</p>
          </div>
          <a
            href={tel(OPIEKUN_PHONE)}
            className="flex min-h-13 flex-col justify-center rounded-full border border-night-on px-6 py-2 text-night-text no-underline hover:bg-night-raised"
          >
            <span className="text-[13px] text-night-muted">Telefon całodobowy</span>
            <span className="flex items-center gap-2 text-[18px] font-semibold text-white">
              <Phone size={18} aria-hidden="true" />
              {OPIEKUN_PHONE}
            </span>
          </a>
        </div>
        <div className="grid gap-8 py-8 sm:grid-cols-3">
          {FOOTER_COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <p className="text-[13px] font-semibold uppercase tracking-[0.6px] text-night-on">{c.title}</p>
              <ul className="mt-2 flex flex-col">
                {c.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="inline-flex min-h-11 items-center text-night-text">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="flex flex-col gap-1 border-t border-night-line pt-6 text-[14px] text-night-muted">
          <span>Ostoja sp. z o.o. · NIP [DO UZUPEŁNIENIA] · KRS [DO UZUPEŁNIENIA]</span>
          <span>Wersja testowa – zakłady i dane są fikcyjne.</span>
        </div>
      </div>
    </footer>
  );
}
