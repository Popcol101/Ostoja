import { Link2, Trash2, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CopyButton, PrintButton, SubmitButton } from "@/components/client";
import { Flash, type SearchParams } from "@/components/flash";
import { OPIEKUN_PHONE, SiteFooter, SiteHeader } from "@/components/site";
import { Card, CardTitle, EmptyState, Field, Input, LinkButton, Notice, Select, Textarea } from "@/components/ui";
import { asAnon } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { CEREMONY_LABEL } from "@/lib/labels";
import { COFFIN_LABEL, MOMENT_LABEL, MUSIC_ROWS, isWishToken, type OwnWish } from "@/lib/last-wish";
import { addWishContact, deleteLastWish, revokeWishContact, saveLastWish } from "../actions";
import { PlanView, WISH_BURIAL_LABEL } from "../plan-view";

export const metadata: Metadata = { title: "Mój plan – Ostatnia Wola", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const baseUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border-t border-line-soft pt-5 first-of-type:border-t-0 first-of-type:pt-0">
      <legend className="float-left mb-1 w-full font-serif text-[22px] leading-tight">
        <span className="mr-2 text-muted">{n}.</span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export default async function MyWishPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SearchParams }) {
  const { token } = await params;
  const wish = isWishToken(token)
    ? await asAnon(async (tx) => (await tx<{ w: OwnWish | null }[]>`select last_wish_by_token(${token}) as w`)[0]?.w ?? null)
    : null;

  return (
    <div className="flex min-h-dvh flex-col bg-ground-family">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        {!wish ? (
          <EmptyState title="Nie znaleźliśmy tego planu." action={<LinkButton href="/ostatnia-wola#plan-formularz">Wyślij mi nowy link</LinkButton>}>
            Link mógł się zmienić – po prośbie o nowy link poprzedni przestaje działać. Możesz też zadzwonić: {OPIEKUN_PHONE}.
          </EmptyState>
        ) : (
          <>
            <p className="text-[15px] font-semibold uppercase tracking-wide text-brand-dark print:hidden">Ostatnia Wola</p>
            <h1 className="font-serif text-[32px] leading-tight sm:text-[38px]">
              <span className="print:hidden">Mój plan pożegnania</span>
              <span className="hidden print:inline">Plan pożegnania: {wish.author_name}</span>
            </h1>
            <p className="text-muted">
              {wish.author_name} · ostatnia zmiana {formatDateTime(wish.updated_at)}
            </p>

            <div className="mt-4">
              <Flash searchParams={searchParams} />
            </div>

            <div className="flex flex-col gap-4">
              <Notice title="To Twój prywatny link">
                <p>Kto go ma, może zmieniać plan – zachowaj go dla siebie. Zaufanym osobom wyślesz niżej osobne linki tylko do odczytu.</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center print:hidden">
                  <code className="min-w-0 flex-1 truncate rounded-lg bg-card px-3 py-2 text-[14px] text-ink">{`${baseUrl()}/ostatnia-wola/${token}`}</code>
                  <CopyButton text={`${baseUrl()}/ostatnia-wola/${token}`} label="Kopiuj mój link" />
                </div>
              </Notice>

              <Card id="plan" className="scroll-mt-4 print:hidden">
                <form action={saveLastWish} className="flex flex-col gap-6">
                  <input type="hidden" name="token" value={token} />
                  <p className="text-[15px] text-muted">Wypełnij tylko to, na czym Ci zależy. Każde pole możesz zmienić później.</p>

                  <Section n={1} title="Pochówek i ceremonia">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="burial" label="Forma pochówku">
                        <Select id="burial" name="burial" defaultValue={wish.burial ?? ""}>
                          <option value="">Nie wybrano</option>
                          {Object.entries(WISH_BURIAL_LABEL).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field id="ceremony" label="Ceremonia">
                        <Select id="ceremony" name="ceremony" defaultValue={wish.ceremony ?? ""}>
                          <option value="">Nie wybrano</option>
                          {Object.entries(CEREMONY_LABEL).map(([v, l]) => (
                            <option key={v} value={v}>
                              {l}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    </div>
                  </Section>

                  <Section n={2} title="Trumna lub urna">
                    <Field id="coffin" label="Rodzaj">
                      <Select id="coffin" name="coffin" defaultValue={wish.coffin ?? ""}>
                        <option value="">Nie wybrano</option>
                        {Object.entries(COFFIN_LABEL).map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field id="coffin_notes" label="Uwagi (nieobowiązkowe)" hint="Np. kolor, wieniec na trumnie, urna z drewna.">
                      <Textarea id="coffin_notes" name="coffin_notes" rows={2} maxLength={500} defaultValue={wish.coffin_notes ?? ""} aria-describedby="coffin_notes-hint" />
                    </Field>
                  </Section>

                  <Section n={3} title="Miejsce spoczynku i ubiór">
                    <Field id="resting_place" label="Miejsce spoczynku" hint="Np. grób rodzinny na cmentarzu w Łodzi, kwatera 12; kolumbarium; obok męża.">
                      <Textarea id="resting_place" name="resting_place" rows={2} maxLength={500} defaultValue={wish.resting_place ?? ""} aria-describedby="resting_place-hint" />
                    </Field>
                    <Field id="clothing" label="Ubiór" hint="W co chcesz być ubrany lub ubrana – albo prośba do gości, np. bez czerni.">
                      <Textarea id="clothing" name="clothing" rows={2} maxLength={500} defaultValue={wish.clothing ?? ""} aria-describedby="clothing-hint" />
                    </Field>
                  </Section>

                  <Section n={4} title="Muzyka">
                    <p className="text-[15px] text-muted">Do {MUSIC_ROWS} utworów. Wiersz bez tytułu pominiemy.</p>
                    {Array.from({ length: MUSIC_ROWS }, (_, i) => {
                      const m = wish.music[i];
                      return (
                        <div key={i} role="group" aria-labelledby={`music-${i}`} className="rounded-xl border border-line-soft p-3 sm:p-4">
                          <p id={`music-${i}`} className="mb-2 font-semibold">
                            Utwór {i + 1}
                          </p>
                          <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr_1fr]">
                            <Field id={`music_title_${i}`} label="Tytuł">
                              <Input id={`music_title_${i}`} name={`music_title_${i}`} maxLength={160} defaultValue={m?.title ?? ""} />
                            </Field>
                            <Field id={`music_artist_${i}`} label="Wykonawca">
                              <Input id={`music_artist_${i}`} name={`music_artist_${i}`} maxLength={160} defaultValue={m?.artist ?? ""} />
                            </Field>
                            <Field id={`music_moment_${i}`} label="Kiedy">
                              <Select id={`music_moment_${i}`} name={`music_moment_${i}`} defaultValue={m?.moment ?? "dowolny"}>
                                {Object.entries(MOMENT_LABEL).map(([v, l]) => (
                                  <option key={v} value={v}>
                                    {l}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                          </div>
                        </div>
                      );
                    })}
                  </Section>

                  <Section n={5} title="Kwiaty, przemówienia, czytania">
                    <Field id="flowers" label="Kwiaty i wystrój" hint="Np. białe róże albo zamiast kwiatów zbiórka na hospicjum.">
                      <Textarea id="flowers" name="flowers" rows={2} maxLength={1000} defaultValue={wish.flowers ?? ""} aria-describedby="flowers-hint" />
                    </Field>
                    <Field id="speeches" label="Przemówienia i czytania" hint="Kto ma zabrać głos, jaki wiersz albo fragment przeczytać.">
                      <Textarea id="speeches" name="speeches" rows={3} maxLength={1000} defaultValue={wish.speeches ?? ""} aria-describedby="speeches-hint" />
                    </Field>
                  </Section>

                  <Section n={6} title="Pożegnanie">
                    <Field id="farewell" label="Słowa do bliskich" hint="Mogą zostać odczytane w czasie ceremonii albo zostać tylko dla nich. Najwyżej 4000 znaków.">
                      <Textarea id="farewell" name="farewell" rows={8} maxLength={4000} defaultValue={wish.farewell ?? ""} aria-describedby="farewell-hint" />
                    </Field>
                  </Section>

                  <Section n={7} title="Inne życzenia">
                    <Field id="other_wishes" label="Co jeszcze jest dla Ciebie ważne" hint="Np. spotkanie po pogrzebie, zdjęcie do klepsydry, kogo zawiadomić.">
                      <Textarea id="other_wishes" name="other_wishes" rows={3} maxLength={2000} defaultValue={wish.other_wishes ?? ""} aria-describedby="other_wishes-hint" />
                    </Field>
                  </Section>

                  <div className="sticky bottom-0 -mx-4 -mb-4 border-t border-line bg-card px-4 py-3 sm:-mx-5 sm:-mb-5 sm:rounded-b-[14px] sm:px-5">
                    <SubmitButton full pendingLabel="Zapisuję plan…">
                      Zapisz plan
                    </SubmitButton>
                  </div>
                </form>
              </Card>

              <Card id="zaufane" className="scroll-mt-4 print:hidden">
                <CardTitle aside={`${wish.contacts.length} z 5`}>Zaufane osoby</CardTitle>
                <p className="text-[15px] text-muted">
                  Zaufana osoba dostaje link tylko do odczytu i widzi plan od razu – bez konta. Dostęp możesz odebrać w każdej chwili; link przestaje
                  wtedy działać.
                </p>
                {wish.contacts.length === 0 ? (
                  <p className="mt-4 rounded-xl border border-dashed border-field px-4 py-5 text-center text-muted">Plan nie jest jeszcze nikomu udostępniony.</p>
                ) : (
                  <ul className="mt-4 flex flex-col gap-3">
                    {wish.contacts.map((c) => {
                      const link = `${baseUrl()}/ostatnia-wola/wglad/${c.view_token}`;
                      return (
                        <li key={c.id} className="rounded-xl border border-line p-3 sm:p-4">
                          <p className="font-semibold">
                            {c.name}
                            {c.relation ? <span className="font-normal text-muted"> · {c.relation}</span> : null}
                          </p>
                          <p className="text-[15px] text-muted">{c.email}</p>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                            <span className="flex min-w-0 flex-1 items-center gap-2 text-[14px] text-muted">
                              <Link2 size={16} aria-hidden="true" className="shrink-0" />
                              <span className="truncate">{link}</span>
                            </span>
                            <CopyButton text={link} label="Kopiuj link" />
                            <form action={revokeWishContact}>
                              <input type="hidden" name="token" value={token} />
                              <input type="hidden" name="contact" value={c.id} />
                              <SubmitButton variant="danger" pendingLabel="Odbieram…" full>
                                Odbierz dostęp
                              </SubmitButton>
                            </form>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {wish.contacts.length < 5 ? (
                  <form action={addWishContact} className="mt-5 flex flex-col gap-4 border-t border-line-soft pt-5">
                    <input type="hidden" name="token" value={token} />
                    <p className="flex items-center gap-2 font-semibold">
                      <UserPlus size={18} aria-hidden="true" className="text-brand" />
                      Udostępnij plan kolejnej osobie
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field id="contact_name" label="Imię i nazwisko">
                        <Input id="contact_name" name="name" required minLength={2} maxLength={120} autoComplete="off" />
                      </Field>
                      <Field id="contact_email" label="E-mail">
                        <Input id="contact_email" name="email" type="email" required maxLength={254} autoComplete="off" />
                      </Field>
                    </div>
                    <Field id="contact_relation" label="Kim jest dla Ciebie (nieobowiązkowe)" hint="Np. córka, przyjaciel, sąsiadka.">
                      <Input id="contact_relation" name="relation" maxLength={60} aria-describedby="contact_relation-hint" />
                    </Field>
                    <SubmitButton variant="secondary" pendingLabel="Udostępniam…">
                      Udostępnij plan
                    </SubmitButton>
                  </form>
                ) : null}
              </Card>

              <Card aria-labelledby="podglad">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
                  <h2 id="podglad" className="text-[17px] font-semibold">
                    Tak zobaczą plan zaufane osoby
                  </h2>
                  <PrintButton />
                </div>
                <PlanView wish={wish} />
              </Card>

              <Card id="usun" className="scroll-mt-4 print:hidden">
                <CardTitle>Usuń plan</CardTitle>
                <form action={deleteLastWish} className="flex flex-col gap-3">
                  <input type="hidden" name="token" value={token} />
                  <label className="flex items-start gap-3 text-[15px]">
                    <input type="checkbox" name="potwierdzam" className="mt-1 size-5 shrink-0 accent-danger" />
                    <span>Rozumiem, że plan i linki zaufanych osób znikną na zawsze.</span>
                  </label>
                  <div>
                    <SubmitButton variant="danger" pendingLabel="Usuwam…">
                      <Trash2 size={16} aria-hidden="true" />
                      Usuń plan
                    </SubmitButton>
                  </div>
                </form>
              </Card>
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
