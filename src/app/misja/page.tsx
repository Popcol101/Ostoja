import { Clock, FileText, HeartHandshake, Phone, Scale, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { OPIEKUN_PHONE, SiteFooter, SiteHeader } from "@/components/site";
import { LinkButton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Misja",
  description: "Po co jest Ostoja: jasne ceny pogrzebu, jeden zakład zamiast wielu telefonów i człowiek pod telefonem przez całą dobę.",
};

const PRINCIPLES = [
  { icon: Scale, title: "Kolejności nie da się kupić", text: "Zakłady sortujesz po odległości, cenie albo ocenach. Nikt nie płaci za wyższe miejsce na liście i mówimy o tym wprost." },
  { icon: FileText, title: "Pełna cena za ten sam zakres", text: "Każdy zakład wycenia ten sam standardowy zestaw usług. Bez „od”, bez gwiazdek i bez dopłat, o których dowiadujesz się po fakcie." },
  { icon: Phone, title: "Twój numer dostaje jeden zakład", text: "Numer telefonu widzi dopiero zakład, który przyjął zapytanie. Nie dzwoni do Ciebie kilka firm naraz." },
  { icon: Clock, title: "Człowiek przez całą dobę", text: "Gdy nie chcesz wypełniać formularza, zadzwoń. Opiekun Ostoi odbierze także w nocy, w niedziele i święta." },
  { icon: ShieldCheck, title: "Sprawdzone zakłady", text: "Zakład pojawia się na liście dopiero po sprawdzeniu dokumentów i umowy. Oceny wystawiają tylko bliscy, którzy u niego zorganizowali pogrzeb." },
  { icon: HeartHandshake, title: "Mniej formalności", text: "Zakład składa za Ciebie wniosek o zasiłek, przygotowuje klepsydrę i dokumenty. Ty widzisz terminy i koszty pod jednym linkiem." },
];

export default function Mission() {
  return (
    <div className="flex min-h-dvh flex-col bg-ground-family">
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-sage-soft">
          <div className="mx-auto max-w-3xl px-4 py-12">
            <p className="text-[13px] font-semibold uppercase tracking-[0.6px] text-brand-dark">Misja</p>
            <h1 className="mt-2 font-serif text-[36px] leading-[1.1] sm:text-[48px]">Ostoja ma dać oparcie w najtrudniejszym tygodniu.</h1>
            <p className="mt-4 text-[18px] text-muted">
              Pogrzeb organizuje się w kilka dni, w żałobie i często w nocy. Ceny są trudne do porównania, a decyzje trzeba podjąć od razu. Chcemy,
              żeby bliscy mogli przejść przez to spokojnie: z pełnymi cenami, jednym zakładem zamiast wielu telefonów i człowiekiem, który odbierze
              o każdej porze.
            </p>
          </div>
        </section>

        <section aria-labelledby="zasady" className="mx-auto max-w-6xl px-4 py-12">
          <h2 id="zasady" className="font-serif text-[30px]">Na czym się opieramy</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PRINCIPLES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-[14px] border border-line bg-card p-5">
                <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-full bg-sage-soft text-brand-dark">
                  <Icon size={21} />
                </span>
                <h3 className="mt-3 text-[17px] font-semibold">{title}</h3>
                <p className="mt-1 text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="utrzymanie" className="border-y border-line bg-card">
          <div className="mx-auto max-w-3xl px-4 py-12">
            <h2 id="utrzymanie" className="font-serif text-[28px]">Z czego się utrzymujemy</h2>
            <p className="mt-3">
              Dla bliskich Ostoja jest bezpłatna. Zakład płaci stałą opłatę za zlecenie tylko wtedy, gdy podpiszecie umowę. Ta opłata jest taka sama
              dla każdego zakładu i nie wpływa na kolejność ofert. Zasady dla zakładów są publiczne:{" "}
              <Link href="/regulamin-partnera" className="font-semibold text-brand underline underline-offset-4">
                zasady dla partnerów
              </Link>
              .
            </p>
          </div>
        </section>

        <section className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-12 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[18px]">Potrzebujesz pomocy teraz? Opiekun: {OPIEKUN_PHONE}</p>
          <LinkButton href="/zapytanie" className="min-h-13 px-6">
            Sprawdź ceny w swoim mieście
          </LinkButton>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
