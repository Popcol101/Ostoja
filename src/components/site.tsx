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

export function SiteHeader() {
  return (
    <>
      <OfflineBanner />
      <header className="border-b border-line bg-ground-family">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Logo />
          <a
            href={`tel:${OPIEKUN_PHONE.replace(/\s/g, "")}`}
            className="ml-auto flex min-h-11 items-center gap-2 font-semibold text-brand no-underline"
          >
            <Phone size={18} aria-hidden="true" />
            <span>
              <span className="hidden sm:inline">Opiekun 24/7: </span>
              {OPIEKUN_PHONE}
            </span>
          </a>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-night text-night-text">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 px-4 py-8 text-sm">
        <div className="flex flex-col gap-1">
          <span className="flex items-center gap-2 font-serif text-[22px] text-white">
            <Mark size={26} onDark />
            Ostoja
          </span>
          <span>Ostoja sp. z o.o. · NIP [DO UZUPEŁNIENIA] · KRS [DO UZUPEŁNIENIA]</span>
          <span>Wersja testowa – zakłady i dane są fikcyjne.</span>
        </div>
        <nav aria-label="Stopka" className="flex flex-wrap items-start gap-x-6 gap-y-2">
          <Link href="/#zasady" className="text-night-text">Zasady</Link>
          <Link href="/groby" className="text-night-text">Opieka nad grobem</Link>
          <Link href="/regulamin" className="text-night-text">Regulamin</Link>
          <Link href="/prywatnosc" className="text-night-text">Prywatność</Link>
          <Link href="/regulamin-partnera" className="text-night-text">Dla zakładów</Link>
          <Link href="/logowanie" className="text-night-text">Panel zakładu</Link>
          <a href={`tel:${OPIEKUN_PHONE.replace(/\s/g, "")}`} className="text-night-text">Kontakt</a>
        </nav>
      </div>
    </footer>
  );
}
