import { Phone } from "lucide-react";
import type { Metadata } from "next";
import { PrintButton } from "@/components/client";
import { OPIEKUN_PHONE, SiteFooter, SiteHeader } from "@/components/site";
import { Card, EmptyState, LinkButton } from "@/components/ui";
import { asAnon } from "@/lib/db";
import { toQuery } from "@/lib/family-params";
import { formatDateTime } from "@/lib/format";
import { isWishToken, type SharedWish } from "@/lib/last-wish";
import { PlanView } from "../../plan-view";

export const metadata: Metadata = { title: "Plan pożegnania – Ostatnia Wola", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function SharedWishPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const wish = isWishToken(token)
    ? await asAnon(async (tx) => (await tx<{ w: SharedWish | null }[]>`select last_wish_view(${token}) as w`)[0]?.w ?? null)
    : null;
  // Zapytanie do zakładów od razu z formą pochówku i ceremonią z planu (miasto i miejsce bliscy wybiorą w kreatorze).
  const inquiry = wish ? `/zapytanie?${toQuery({ forma: wish.burial ?? undefined, ceremonia: wish.ceremony ?? undefined })}` : "/zapytanie";

  return (
    <div className="flex min-h-dvh flex-col bg-ground-family">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {!wish ? (
          <EmptyState title="Ten link nie działa." action={<LinkButton href="/ostatnia-wola">Czym jest Ostatnia Wola</LinkButton>}>
            Autor planu mógł odebrać dostęp albo usunąć plan. W razie pytań zadzwoń: {OPIEKUN_PHONE}.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-[15px] font-semibold uppercase tracking-wide text-brand-dark">Ostatnia Wola</p>
              <h1 className="font-serif text-[32px] leading-tight sm:text-[38px]">Plan pożegnania: {wish.author_name}</h1>
              <p className="mt-1 text-muted">
                Udostępniony dla: {wish.contact_name} · ostatnia zmiana {formatDateTime(wish.updated_at)}
              </p>
            </div>
            <Card aria-label="Plan pożegnania">
              <PlanView wish={wish} />
            </Card>
            <Card className="bg-sage-soft print:hidden" aria-labelledby="gdy-czas">
              <h2 id="gdy-czas" className="font-serif text-[24px] leading-tight">
                Gdy przyjdzie czas
              </h2>
              <p className="mt-1 text-[15px] text-ink">
                Porównaj ceny zakładów pogrzebowych w swoim mieście. Wybrany zakład oddzwoni w 15 minut – pokaż mu ten plan, żeby przygotował
                pożegnanie zgodnie z życzeniami.
              </p>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <LinkButton href={inquiry}>Zorganizuj pogrzeb według planu</LinkButton>
                <a
                  href={`tel:${OPIEKUN_PHONE.replace(/\s/g, "")}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] border-[1.5px] border-brand bg-card px-4 text-[15px] font-semibold text-brand no-underline"
                >
                  <Phone size={16} aria-hidden="true" />
                  Opiekun 24 h: {OPIEKUN_PHONE}
                </a>
              </div>
            </Card>
            <div className="print:hidden">
              <PrintButton />
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
