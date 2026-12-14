import type { Metadata } from "next";
import Link from "next/link";
import { SubmitButton } from "@/components/client";
import { Flash, type SearchParams } from "@/components/flash";
import { Card, CardTitle, Field, Input, PageTitle, Select, Textarea } from "@/components/ui";
import { withUser } from "@/lib/db";
import { formatBankAccount, formatDate, formatPln } from "@/lib/format";
import { FUNERAL_BENEFIT_PLN } from "@/lib/labels";
import { requireMember } from "@/lib/session";
import { disconnectInvoicing, saveInvoicing, updatePrices, updateProfile } from "../actions";
import { integrationsEnabled } from "@/lib/crypto";
import { PushToggle } from "../push-toggle";

export const metadata: Metadata = { title: "Profil i cennik" };
export const dynamic = "force-dynamic";

type Home = {
  name: string;
  nip: string;
  address: string;
  phone: string;
  email: string;
  description: string | null;
  service_radius_km: number;
  has_farewell_hall: boolean;
  verified_at: Date | null;
  rating: number | null;
  reviews_count: number;
  regon: string | null;
  bank_account: string | null;
};
type Invoicing = { provider: string; account: string; secret_hint: string; vat_rate: "8" | "23" | "zw"; auto_issue: boolean; ksef_b2c: boolean; updated_at: Date };
type ReviewRow = { order_id: string; rating: number; comment: string | null; updated_at: Date; hidden_at: Date | null; deceased: string | null };
type PriceRow = { item_key: string; label: string; for_burial: string; optional: boolean; price_pln: number | null };

const FOR_LABEL: Record<string, string> = { wszystkie: "każdy pogrzeb", tradycyjny: "pochówek tradycyjny", kremacja: "kremacja" };

export default async function ProfilePage({ searchParams }: { searchParams: SearchParams }) {
  const me = await requireMember();
  const { home, prices, quotes, devices, reviews, invoicing } = await withUser(me.userId, async (tx) => {
    const [home] = await tx<Home[]>`select * from funeral_homes where id = ${me.homeId}`;
    const prices = await tx<PriceRow[]>`
      select c.item_key, c.label, c.for_burial, c.optional, p.price_pln
      from price_catalog c left join price_items p on p.item_key = c.item_key and p.home_id = ${me.homeId}
      order by c.optional, c.sort_order`;
    const quotes = await tx<{ label: string; quote: number | null }[]>`
      select 'Kremacja z ceremonią świecką' as label, quote_for(${me.homeId}, 'kremacja', 'swiecka') as quote
      union all select 'Pochówek tradycyjny z ceremonią religijną', quote_for(${me.homeId}, 'tradycyjny', 'religijna')
      union all select 'Kremacja bez ceremonii', quote_for(${me.homeId}, 'kremacja', 'bez')`;
    const devices = await tx<{ device: string | null; created_at: Date; last_used_at: Date | null }[]>`
      select device, created_at, last_used_at from push_subscriptions where user_id = ${me.userId} order by created_at`;
    const reviews = await tx<ReviewRow[]>`
      select r.order_id, r.rating, r.comment, r.updated_at, r.hidden_at,
             nullif(concat_ws(' ', o.deceased_first_name, o.deceased_last_name), '') as deceased
      from home_reviews r join orders o on o.id = r.order_id
      where r.home_id = ${me.homeId}
      order by r.updated_at desc limit 50`;
    const [invoicing] = await tx<Invoicing[]>`
      select provider, account, secret_hint, vat_rate, auto_issue, ksef_b2c, updated_at
      from invoicing_connections where home_id = ${me.homeId}`;
    return { home, prices, quotes, devices, reviews, invoicing: invoicing ?? null };
  });
  const canEdit = me.role !== "ekipa";

  return (
    <>
      <PageTitle sub={home.verified_at ? "Profil zweryfikowany przez Ostoję" : "Profil czeka na weryfikację – bliscy go jeszcze nie widzą"}>
        Profil i cennik
      </PageTitle>
      <Flash searchParams={searchParams} />
      <p className="mb-4 flex flex-wrap gap-x-5 gap-y-1 lg:hidden">
        <Link href="/panel/zespol" className="inline-flex min-h-11 items-center font-semibold text-brand">
          Zespół
        </Link>
        <Link href="/panel/rozliczenia" className="inline-flex min-h-11 items-center font-semibold text-brand">
          Rozliczenia z Ostoją
        </Link>
        <Link href="/panel/magazyn" className="inline-flex min-h-11 items-center font-semibold text-brand">
          Magazyn
        </Link>
      </p>

      <Card className="mb-4">
        <CardTitle aside={devices.length ? `${devices.length} ${devices.length === 1 ? "urządzenie" : "urządzenia"}` : undefined}>
          Powiadomienia o nowych zapytaniach
        </CardTitle>
        <PushToggle publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
        {devices.length ? (
          <ul className="mt-3 flex flex-col gap-1 border-t border-line-soft pt-3 text-[14px] text-muted">
            {devices.map((d) => (
              <li key={d.created_at.toISOString()}>
                {d.device ?? "Urządzenie"} · włączone {formatDate(d.created_at)}
                {d.last_used_at ? ` · ostatnie powiadomienie ${formatDate(d.last_used_at)}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle aside={home.rating ? `${String(home.rating).replace(".", ",")} / 5 · ${home.reviews_count} opinii` : undefined}>
            {home.name}
          </CardTitle>
          <form action={updateProfile} className="flex flex-col gap-3">
            <fieldset disabled={!canEdit} className="flex flex-col gap-3">
              <Field label="Telefon dla bliskich" id="phone">
                <Input id="phone" name="phone" type="tel" defaultValue={home.phone} required />
              </Field>
              <Field label="E-mail" id="email">
                <Input id="email" name="email" type="email" defaultValue={home.email} required />
              </Field>
              <Field label="Adres" id="address">
                <Input id="address" name="address" defaultValue={home.address} required />
              </Field>
              <Field label="Opis dla bliskich" id="description" hint="Krótko i konkretnie: od kiedy działacie, co macie (chłodnia, sala, karawany).">
                <Textarea id="description" name="description" defaultValue={home.description ?? ""} maxLength={600} aria-describedby="description-hint" />
              </Field>
              <Field label="Obszar działania (km od centrum miasta)" id="radius">
                <Input id="radius" name="service_radius_km" type="number" min={1} max={200} defaultValue={home.service_radius_km} required />
              </Field>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="has_farewell_hall" value="tak" defaultChecked={home.has_farewell_hall} className="size-5 accent-brand" />
                Mamy własną salę pożegnań
              </label>
              <Field label="REGON" id="regon" hint="Do wniosku o zasiłek pogrzebowy, gdy zakład odbiera zasiłek za bliskich.">
                <Input id="regon" name="regon" inputMode="numeric" defaultValue={home.regon ?? ""} maxLength={17} aria-describedby="regon-hint" />
              </Field>
              <Field label="Rachunek zakładu do wypłaty zasiłku" id="bank_account" hint="26 cyfr. Trafia do wniosku Z-12, gdy bliscy upoważnią zakład do odbioru zasiłku.">
                <Input id="bank_account" name="bank_account" inputMode="numeric" defaultValue={home.bank_account ? formatBankAccount(home.bank_account) : ""} aria-describedby="bank_account-hint" />
              </Field>
            </fieldset>
            <p className="text-[13px] text-muted">NIP {home.nip}. Nazwę i NIP zmienia Ostoja po weryfikacji dokumentów.</p>
            {canEdit ? <SubmitButton>Zapisz profil</SubmitButton> : <p className="text-muted">Profil edytuje właściciel lub biuro.</p>}
          </form>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardTitle>Tak widzą to bliscy</CardTitle>
            <ul className="flex flex-col gap-2">
              {quotes.map((q) => (
                <li key={q.label} className="flex items-baseline justify-between gap-3 rounded-[10px] bg-ground-family px-3 py-2.5">
                  <span>{q.label}</span>
                  <span className="text-right">
                    <span className="block font-bold">{q.quote === null ? "Uzupełnij cennik" : formatPln(q.quote)}</span>
                    {q.quote !== null ? (
                      <span className="text-[13px] text-muted">z zasiłku zostaje {formatPln(FUNERAL_BENEFIT_PLN - q.quote)}</span>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[13px] text-muted">
              Kolejność zakładów w wynikach zależy od odległości, ceny i ocen. Nie można jej kupić.
            </p>
          </Card>

          <Card>
            <CardTitle>Cennik w standardzie Ostoi</CardTitle>
            <form action={updatePrices} className="flex flex-col gap-2">
              <fieldset disabled={!canEdit}>
                <legend className="sr-only">Ceny pozycji w złotych</legend>
                <ul className="flex flex-col divide-y divide-line-soft">
                  {prices.map((p) => (
                    <li key={p.item_key} className="flex items-center justify-between gap-3 py-2">
                      <label htmlFor={`price-${p.item_key}`} className="flex flex-col">
                        <span className="font-semibold">{p.label}</span>
                        <span className="text-[13px] text-muted">
                          {p.optional ? "dodatkowo, wybierają bliscy" : FOR_LABEL[p.for_burial]}
                        </span>
                      </label>
                      <span className="flex items-center gap-1.5">
                        <Input
                          id={`price-${p.item_key}`}
                          name={`price:${p.item_key}`}
                          inputMode="decimal"
                          defaultValue={p.price_pln ?? ""}
                          className="w-28 text-right"
                          placeholder={p.optional ? "brak" : "wymagane"}
                        />
                        <span aria-hidden="true">zł</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </fieldset>
              {canEdit ? <SubmitButton>Zapisz cennik</SubmitButton> : null}
            </form>
          </Card>
        </div>
      </div>


      <Card className="mt-4">
        <CardTitle aside={invoicing ? `połączono · klucz ${invoicing.secret_hint}` : undefined}>Program do faktur</CardTitle>
        <p className="mb-3 text-[15px] text-muted">
          Po oznaczeniu umowy jako podpisanej Ostoja wystawia fakturę w Waszym programie. Do KSeF wysyła ją sam program – według jego ustawień.
          Faktury dla osób prywatnych nie muszą trafiać do KSeF.
        </p>
        {me.role !== "wlasciciel" ? (
          <p className="text-[15px]">{invoicing ? `Połączony program: Fakturownia (${invoicing.account}).` : "Program do faktur łączy właściciel zakładu."}</p>
        ) : !integrationsEnabled() ? (
          <p className="text-[15px] text-warn-ink">Połączenia z programami do faktur są chwilowo wyłączone.</p>
        ) : (
          <>
            <form action={saveInvoicing} className="grid gap-3 sm:grid-cols-2">
              <Field id="inv-provider" label="Program">
                <Select id="inv-provider" name="provider" defaultValue="fakturownia">
                  <option value="fakturownia">Fakturownia</option>
                  <option value="infakt" disabled>inFakt – wkrótce</option>
                  <option value="wfirma" disabled>wFirma – wkrótce</option>
                  <option value="ifirma" disabled>iFirma – wkrótce</option>
                </Select>
              </Field>
              <Field id="inv-account" label="Nazwa konta" hint="Z adresu konta, np. dom-cisza z dom-cisza.fakturownia.pl">
                <Input id="inv-account" name="account" defaultValue={invoicing?.account ?? ""} required autoComplete="off" aria-describedby="inv-account-hint" />
              </Field>
              <Field
                id="inv-token"
                label={invoicing ? "Nowy kod autoryzacyjny API (zostaw puste, żeby nie zmieniać)" : "Kod autoryzacyjny API"}
                hint="Fakturownia: Ustawienia → Ustawienia konta → Integracja. Zapisujemy go zaszyfrowany i nigdy nie pokazujemy."
              >
                <Input id="inv-token" name="api_token" type="password" autoComplete="off" required={!invoicing} aria-describedby="inv-token-hint" />
              </Field>
              <Field id="inv-vat" label="Stawka VAT na usługi pogrzebowe">
                <Select id="inv-vat" name="vat_rate" defaultValue={invoicing?.vat_rate ?? "8"}>
                  <option value="8">8%</option>
                  <option value="23">23%</option>
                  <option value="zw">zwolnione (zw)</option>
                </Select>
              </Field>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="auto_issue" value="tak" defaultChecked={invoicing?.auto_issue ?? true} className="size-5 accent-brand" />
                Wystawiaj fakturę od razu po podpisaniu umowy
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" name="ksef_b2c" value="tak" defaultChecked={invoicing?.ksef_b2c ?? false} className="size-5 accent-brand" />
                Wysyłaj do KSeF także faktury dla osób prywatnych
              </label>
              <div className="sm:col-span-2">
                <SubmitButton>{invoicing ? "Zapisz ustawienia" : "Połącz Fakturownię"}</SubmitButton>
              </div>
            </form>
            {invoicing ? (
              <form action={disconnectInvoicing} className="mt-3 border-t border-line-soft pt-3">
                <SubmitButton variant="danger" pendingLabel="Odłączam…">Odłącz program i usuń klucz</SubmitButton>
              </form>
            ) : null}
          </>
        )}
      </Card>

      <Card className="mt-4">
        <CardTitle aside={home.rating ? `średnio ${String(home.rating).replace(".", ",")} z 5` : undefined}>Oceny od bliskich</CardTitle>
        {reviews.length === 0 ? (
          <p className="text-muted">
            Jeszcze nie ma ocen. Bliscy mogą ocenić zakład ze swojego linku po ceremonii lub pochówku. Ocena trafia tutaj i do średniej w wynikach.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line-soft">
            {reviews.map((r) => (
              <li key={r.order_id} className="flex flex-col gap-1 py-3">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-semibold">Ocena {r.rating} z 5</span>
                  <Link href={`/panel/zlecenia/${r.order_id}`} className="text-[15px] text-brand">
                    {r.deceased ? `Pogrzeb: ${r.deceased}` : "Zlecenie"}
                  </Link>
                  <span className="text-[13px] text-muted">{formatDate(r.updated_at)}</span>
                  {r.hidden_at ? <span className="text-[13px] text-warn-ink">Ukryta przez Ostoję – nie liczy się do średniej</span> : null}
                </p>
                {r.comment ? <p className="whitespace-pre-line text-[15px]">{r.comment}</p> : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[13px] text-muted">Oceny wystawiają tylko bliscy, którzy zorganizowali u Was pogrzeb przez Ostoję. Komentarze widzicie tylko Wy i Ostoja.</p>
      </Card>
    </>
  );
}
