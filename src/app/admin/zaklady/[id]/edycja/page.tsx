import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/client";
import { Flash, type SearchParams } from "@/components/flash";
import { Card, Field, Input, Notice, PageTitle, Select, Textarea } from "@/components/ui";
import { adminHref } from "@/lib/admin-path";
import { withUser } from "@/lib/db";
import { requireAdmin } from "@/lib/session";
import { updateHome } from "../../../actions";

type Detail = {
  id: string;
  name: string;
  nip: string;
  city_slug: string;
  address: string;
  phone: string;
  email: string;
  description: string | null;
  lat: number;
  lng: number;
  service_radius_km: number;
  has_farewell_hall: boolean;
};

/** Edycja danych zakładu partnerskiego przez opiekuna partnerów. */
export default async function EditHome({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParams }) {
  const admin = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { home, cities } = await withUser(admin.userId, async (tx) => {
    const [row] = await tx<{ d: Detail | null }[]>`select admin_home_detail(${id}) as d`;
    const cities = await tx<{ slug: string; name: string }[]>`select slug, name from cities order by name`;
    return { home: row?.d ?? null, cities };
  });
  if (!home) notFound();
  const back = adminHref(`/admin/zaklady/${home.id}`);

  return (
    <>
      <Link href={back} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand">
        Wróć do zakładu
      </Link>
      <PageTitle sub="Zmiany widzą od razu bliscy na liście ofert. Weryfikacja, oceny i osoby w panelu zostają bez zmian.">
        Edytuj dane: {home.name}
      </PageTitle>
      <Flash searchParams={searchParams} />
      <form action={updateHome} className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <input type="hidden" name="homeId" value={home.id} />
        <Card className="flex flex-col gap-4">
          <Field id="name" label="Nazwa zakładu">
            <Input id="name" name="name" required minLength={3} maxLength={120} defaultValue={home.name} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="nip" label="NIP">
              <Input id="nip" name="nip" required inputMode="numeric" defaultValue={home.nip} />
            </Field>
            <Field id="city_slug" label="Miasto">
              <Select id="city_slug" name="city_slug" required defaultValue={home.city_slug}>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field id="address" label="Adres biura">
            <Input id="address" name="address" required minLength={5} maxLength={200} defaultValue={home.address} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="phone" label="Telefon dla bliskich">
              <Input id="phone" name="phone" type="tel" required defaultValue={home.phone} />
            </Field>
            <Field id="email" label="E-mail zakładu">
              <Input id="email" name="email" type="email" required defaultValue={home.email} />
            </Field>
          </div>
          <Field id="description" label="Opis (nieobowiązkowe)" hint="Widzą go bliscy. Zakład może go zmienić w swoim profilu.">
            <Textarea id="description" name="description" maxLength={1000} defaultValue={home.description ?? ""} aria-describedby="description-hint" />
          </Field>
        </Card>
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <Field id="service_radius_km" label="Zasięg (km od miasta)">
              <Input id="service_radius_km" name="service_radius_km" type="number" min={1} max={200} defaultValue={home.service_radius_km} required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="lat" label="Szer. geogr.">
                <Input id="lat" name="lat" inputMode="decimal" defaultValue={String(home.lat)} />
              </Field>
              <Field id="lng" label="Dł. geogr.">
                <Input id="lng" name="lng" inputMode="decimal" defaultValue={String(home.lng)} />
              </Field>
            </div>
            <p className="text-[14px] text-muted">Puste współrzędne = środek miasta. Od nich zależy odległość pokazywana bliskim.</p>
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="has_farewell_hall" value="tak" defaultChecked={home.has_farewell_hall} className="size-5 accent-brand" />
              Własna sala pożegnań
            </label>
          </Card>
          <Notice>Cennik i opis oferty zakład zmienia sam w swoim panelu (Profil i cennik).</Notice>
          <SubmitButton full pendingLabel="Zapisuję…">
            Zapisz dane zakładu
          </SubmitButton>
        </div>
      </form>
    </>
  );
}
