// Plan „Ostatnia Wola” do czytania – tak samo u autora (podgląd, druk) i u zaufanej osoby.
import type { ReactNode } from "react";
import { CEREMONY_LABEL } from "@/lib/labels";
import { COFFIN_LABEL, MOMENT_LABEL, hasContent, type LastWish } from "@/lib/last-wish";

export const WISH_BURIAL_LABEL = {
  tradycyjny: "Pochówek tradycyjny (w trumnie)",
  kremacja: "Kremacja",
  nie_wiem: "Bez znaczenia – niech zdecydują bliscy",
} as const;

function Item({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t border-line-soft py-3 first:border-t-0 first:pt-0">
      <dt className="text-[14px] font-semibold uppercase tracking-wide text-muted">{title}</dt>
      <dd className="mt-1 whitespace-pre-line text-[16px]">{children}</dd>
    </div>
  );
}

export function PlanView({ wish }: { wish: LastWish }) {
  if (!hasContent(wish)) {
    return <p className="text-muted">Plan jest jeszcze pusty.</p>;
  }
  return (
    <dl>
      {wish.burial || wish.ceremony ? (
        <Item title="Pochówek i ceremonia">
          {[wish.burial ? WISH_BURIAL_LABEL[wish.burial] : null, wish.ceremony ? CEREMONY_LABEL[wish.ceremony] : null].filter(Boolean).join(" · ")}
        </Item>
      ) : null}
      {wish.coffin || wish.coffin_notes ? (
        <Item title="Trumna lub urna">{[wish.coffin ? COFFIN_LABEL[wish.coffin] : null, wish.coffin_notes].filter(Boolean).join("\n")}</Item>
      ) : null}
      {wish.resting_place ? <Item title="Miejsce spoczynku">{wish.resting_place}</Item> : null}
      {wish.clothing ? <Item title="Ubiór">{wish.clothing}</Item> : null}
      {wish.music.length ? (
        <Item title="Muzyka">
          <ol className="flex flex-col gap-1.5">
            {wish.music.map((m, i) => (
              <li key={i}>
                <span className="font-semibold">{m.title}</span>
                {m.artist ? ` – ${m.artist}` : ""}
                <span className="block text-[15px] text-muted">{MOMENT_LABEL[m.moment] ?? MOMENT_LABEL.dowolny}</span>
              </li>
            ))}
          </ol>
        </Item>
      ) : null}
      {wish.flowers ? <Item title="Kwiaty i wystrój">{wish.flowers}</Item> : null}
      {wish.speeches ? <Item title="Przemówienia i czytania">{wish.speeches}</Item> : null}
      {wish.farewell ? (
        <Item title="Pożegnanie">
          <span className="block font-serif text-[19px] leading-relaxed">{wish.farewell}</span>
        </Item>
      ) : null}
      {wish.other_wishes ? <Item title="Inne życzenia">{wish.other_wishes}</Item> : null}
    </dl>
  );
}
