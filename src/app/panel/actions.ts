"use server";
// Akcje serwerowe panelu zakładu. Każda: sesja → walidacja zod → zapytanie przez withUser (RLS).
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { userFacingDbError, withUser } from "@/lib/db";
import { slugify, warsawToUtc } from "@/lib/format";
import { withMessage } from "@/lib/messages";
import { processOutbox } from "@/lib/notify";
import { destroySession, requireMember } from "@/lib/session";
import { encryptSecret, integrationsEnabled } from "@/lib/crypto";
import { processInvoices } from "@/lib/invoicing/process";
import { zusClaimSchema } from "@/lib/zus";
import { STOCK_TEMPLATE, stockEditSchema, stockItemSchema, stockMoveSchema } from "@/lib/stock";

const uuid = z.guid({ message: "Nieprawidłowy identyfikator" });

function back(path: string, message: string, kind: "blad" | "ok" = "blad"): never {
  redirect(withMessage(path, kind, message), RedirectType.replace);
}

/** Wykonuje operację; błąd biznesowy z bazy wraca na stronę jako komunikat, inne błędy lecą dalej. */
async function attempt<T>(fn: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; message: string }> {
  try {
    return { ok: true, value: await fn() };
  } catch (error) {
    const message = userFacingDbError(error);
    if (message) return { ok: false, message };
    throw error;
  }
}

export async function logout() {
  await destroySession();
  redirect("/logowanie");
}

export async function toggleAccepting() {
  const me = await requireMember();
  await withUser(me.userId, (tx) => tx`update funeral_homes set accepting_today = not accepting_today where id = ${me.homeId}`);
  revalidatePath("/panel", "layout");
}

// Zapytania ---------------------------------------------------------------

export async function acceptOffer(formData: FormData) {
  const me = await requireMember();
  const offerId = uuid.parse(formData.get("offerId"));
  const res = await attempt(() =>
    withUser(me.userId, async (tx) => {
      const [row] = await tx<{ order_id: string }[]>`select accept_offer(${offerId}) as order_id`;
      return row.order_id;
    }),
  );
  if (!res.ok) back("/panel/zapytania", res.message);
  redirect(withMessage(`/panel/zlecenia/${res.value}`, "ok", "Zapytanie przyjęte. Zadzwoń teraz do bliskich."));
}

export async function declineOffer(formData: FormData) {
  const me = await requireMember();
  const offerId = uuid.parse(formData.get("offerId"));
  const res = await attempt(() => withUser(me.userId, (tx) => tx`select decline_offer(${offerId})`));
  if (!res.ok) back("/panel/zapytania", res.message);
  after(() => processOutbox()); // zapytanie poszło do kolejnych zakładów – powiadom je od razu
  revalidatePath("/panel/zapytania");
  back("/panel/zapytania", "Zapytanie trafi do innego zakładu.", "ok");
}

// Karta zlecenia ------------------------------------------------------------

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const deceasedSchema = z.object({
  orderId: uuid,
  deceased_first_name: optionalText(80),
  deceased_last_name: optionalText(80),
  born_on: z.union([z.literal(""), z.iso.date()]).transform((v) => v || null),
  died_date: z.union([z.literal(""), z.iso.date()]),
  died_time: z.union([z.literal(""), z.string().regex(/^\d{2}:\d{2}$/)]),
  notes: optionalText(2000),
});

export async function updateOrderDetails(formData: FormData) {
  const me = await requireMember();
  const parsed = deceasedSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(`/panel/zlecenia/${formData.get("orderId")}`, "Sprawdź daty i długość pól.");
  const d = parsed.data;
  const diedAt = d.died_date ? warsawToUtc(d.died_date, d.died_time || "12:00") : null;
  await withUser(me.userId, (tx) => tx`
    update orders set
      deceased_first_name = ${d.deceased_first_name},
      deceased_last_name = ${d.deceased_last_name},
      born_on = ${d.born_on},
      died_at = ${diedAt},
      notes = ${d.notes}
    where id = ${d.orderId}`);
  revalidatePath(`/panel/zlecenia/${d.orderId}`);
  back(`/panel/zlecenia/${d.orderId}`, "Zapisano dane.", "ok");
}

export async function toggleTask(formData: FormData) {
  const me = await requireMember();
  const taskId = uuid.parse(formData.get("taskId"));
  const orderId = uuid.parse(formData.get("orderId"));
  await withUser(me.userId, (tx) => tx`update order_tasks set done = not done where id = ${taskId}`);
  revalidatePath(`/panel/zlecenia/${orderId}`);
}

export async function signContract(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  if (formData.get("confirm") !== "tak") back(`/panel/zlecenia/${orderId}`, "Zaznacz potwierdzenie podpisania umowy.");
  const res = await attempt(() =>
    withUser(me.userId, (tx) => tx`update orders set contract_signed_at = now() where id = ${orderId} and contract_signed_at is null`),
  );
  if (!res.ok) back(`/panel/zlecenia/${orderId}`, res.message);
  if (integrationsEnabled()) after(() => processInvoices()); // faktura w programie zakładu od razu, harmonogram łapie resztę
  revalidatePath(`/panel/zlecenia/${orderId}`);
  back(`/panel/zlecenia/${orderId}`, "Umowa oznaczona jako podpisana.", "ok");
}

const stageSchema = z.object({
  orderId: uuid,
  stage: z.enum(["przyjete", "umowa", "odbior", "ceremonia", "rozliczenie", "zamkniete"]),
});

export async function setStage(formData: FormData) {
  const me = await requireMember();
  const { orderId, stage } = stageSchema.parse(Object.fromEntries(formData));
  await withUser(me.userId, (tx) => tx`update orders set stage = ${stage} where id = ${orderId}`);
  revalidatePath(`/panel/zlecenia/${orderId}`);
}

export async function publishMemorial(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const publish = formData.get("publish") === "tak";
  const note = z.string().trim().max(600).parse(formData.get("memorial_note") ?? "");
  const res = await attempt(() =>
    withUser(me.userId, async (tx) => {
      const [o] = await tx<{ first: string | null; last: string | null; slug: string | null }[]>`
        select deceased_first_name as first, deceased_last_name as last, memorial_slug as slug from orders where id = ${orderId}`;
      if (!o?.first || !o?.last) throw Object.assign(new Error("Najpierw uzupełnij imię i nazwisko zmarłego."), { code: "P0001" });
      const slug = o.slug ?? `${slugify(`${o.first} ${o.last}`)}-${orderId.slice(0, 4)}`;
      await tx`update orders set memorial_slug = ${slug}, memorial_published = ${publish}, memorial_note = ${note || null} where id = ${orderId}`;
    }),
  );
  if (!res.ok) back(`/panel/zlecenia/${orderId}`, res.message);
  revalidatePath(`/panel/zlecenia/${orderId}`);
  back(`/panel/zlecenia/${orderId}`, publish ? "Strona pamięci jest opublikowana." : "Zapisano stronę pamięci.", "ok");
}

// Kalendarz -------------------------------------------------------------------

const eventSchema = z.object({
  orderId: z.union([z.literal(""), uuid]).transform((v) => v || null),
  kind: z.enum(["odbior", "kremacja", "ceremonia", "pochowek", "spotkanie", "inne"]),
  title: optionalText(120),
  date: z.iso.date({ message: "Podaj datę" }),
  time: z.string().regex(/^\d{2}:\d{2}$/, { message: "Podaj godzinę" }),
  minutes: z.coerce.number().int().min(15).max(600),
  place: optionalText(160),
  resourceId: z.union([z.literal(""), uuid]).transform((v) => v || null),
  status: z.enum(["wstepny", "potwierdzony"]),
  returnTo: z.string().startsWith("/panel/"),
});

const KIND_TITLE: Record<string, string> = {
  odbior: "Odbiór",
  kremacja: "Kremacja",
  ceremonia: "Ceremonia",
  pochowek: "Pochówek",
  spotkanie: "Spotkanie",
  inne: "Wpis",
};

export async function addEvent(formData: FormData) {
  const me = await requireMember();
  const parsed = eventSchema.safeParse(Object.fromEntries(formData));
  const returnTo = typeof formData.get("returnTo") === "string" ? String(formData.get("returnTo")) : "/panel/kalendarz";
  if (!parsed.success) back(returnTo.startsWith("/panel/") ? returnTo : "/panel/kalendarz", parsed.error.issues[0]?.message ?? "Sprawdź dane terminu.");
  const e = parsed.data;
  const start = warsawToUtc(e.date, e.time);
  const end = new Date(start.getTime() + e.minutes * 60_000);

  const res = await attempt(() =>
    withUser(me.userId, async (tx) => {
      let title = e.title;
      if (!title) {
        const [o] = e.orderId
          ? await tx<{ name: string | null }[]>`
              select nullif(trim(coalesce(deceased_first_name,'') || ' ' || coalesce(deceased_last_name,'')), '') as name
              from orders where id = ${e.orderId}`
          : [{ name: null }];
        title = o?.name ? `${KIND_TITLE[e.kind]}: ${o.name}` : KIND_TITLE[e.kind];
      }
      const [ev] = await tx<{ id: string }[]>`
        insert into events (home_id, order_id, kind, title, status, during, place)
        values (${me.homeId}, ${e.orderId}, ${e.kind}, ${title}, ${e.status},
                tstzrange(${start.toISOString()}::timestamptz, ${end.toISOString()}::timestamptz), ${e.place})
        returning id`;
      if (e.resourceId) {
        await tx`insert into bookings (event_id, resource_id, home_id, during)
                 values (${ev.id}, ${e.resourceId}, ${me.homeId}, '[,]')`;
      }
    }),
  );
  if (!res.ok) back(e.returnTo, res.message);
  revalidatePath(e.returnTo);
  back(e.returnTo, "Dodano termin.", "ok");
}

export async function setEventStatus(formData: FormData) {
  const me = await requireMember();
  const eventId = uuid.parse(formData.get("eventId"));
  const status = z.enum(["wstepny", "potwierdzony", "odwolany"]).parse(formData.get("status"));
  const returnTo = z.string().startsWith("/panel/").parse(formData.get("returnTo"));
  await withUser(me.userId, (tx) => tx`update events set status = ${status} where id = ${eventId}`);
  revalidatePath(returnTo);
}

// Profil i cennik ---------------------------------------------------------------

const profileSchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9 ]{9,16}$/, { message: "Podaj poprawny numer telefonu" }),
  email: z.email({ message: "Podaj poprawny e-mail" }),
  address: z.string().trim().min(5).max(160),
  description: optionalText(600),
  service_radius_km: z.coerce.number().int().min(1).max(200),
  has_farewell_hall: z.literal("tak").optional(),
  regon: z
    .string()
    .optional()
    .default("")
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.union([z.literal(""), z.string().regex(/^(\d{9}|\d{14})$/, { message: "REGON ma 9 albo 14 cyfr" })])),
  bank_account: z
    .string()
    .optional()
    .default("")
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.union([z.literal(""), z.string().length(26, { message: "Numer konta ma 26 cyfr" })])),
});

export async function updateProfile(formData: FormData) {
  const me = await requireMember();
  if (me.role === "ekipa") back("/panel/profil", "Profil i cennik zmienia właściciel albo biuro.");
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back("/panel/profil", parsed.error.issues[0]?.message ?? "Sprawdź dane profilu.");
  const p = parsed.data;
  await withUser(me.userId, (tx) => tx`
    update funeral_homes set phone = ${p.phone}, email = ${p.email}, address = ${p.address},
      description = ${p.description}, service_radius_km = ${p.service_radius_km},
      has_farewell_hall = ${p.has_farewell_hall === "tak"},
      regon = ${p.regon || null}, bank_account = ${p.bank_account || null}
    where id = ${me.homeId}`);
  revalidatePath("/panel/profil");
  back("/panel/profil", "Zapisano profil.", "ok");
}

export async function updatePrices(formData: FormData) {
  const me = await requireMember();
  if (me.role === "ekipa") back("/panel/profil", "Profil i cennik zmienia właściciel albo biuro.");
  const entries = [...formData.entries()].filter(([k]) => k.startsWith("price:"));
  const rows: { key: string; price: number | null }[] = [];
  for (const [k, v] of entries) {
    const raw = String(v).replace(/\s/g, "").replace(",", ".");
    if (raw === "") {
      rows.push({ key: k.slice(6), price: null });
      continue;
    }
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 100000) back("/panel/profil", "Ceny muszą być liczbami od 0 do 100 000 zł.");
    rows.push({ key: k.slice(6), price: Math.round(n * 100) / 100 });
  }
  await withUser(me.userId, async (tx) => {
    for (const r of rows) {
      if (r.price === null) {
        await tx`delete from price_items where home_id = ${me.homeId} and item_key = ${r.key}`;
      } else {
        await tx`insert into price_items (home_id, item_key, price_pln) values (${me.homeId}, ${r.key}, ${r.price})
                 on conflict (home_id, item_key) do update set price_pln = excluded.price_pln`;
      }
    }
  });
  revalidatePath("/panel/profil");
  back("/panel/profil", "Zapisano cennik.", "ok");
}

// --- Powiadomienia -------------------------------------------------------------------------

export async function sendFamilySms(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const res = await attempt(() => withUser(me.userId, (tx) => tx`select queue_family_sms(${orderId})`));
  if (!res.ok) back(`/panel/zlecenia/${orderId}`, res.message);
  after(() => processOutbox());
  revalidatePath(`/panel/zlecenia/${orderId}`);
  back(`/panel/zlecenia/${orderId}`, "SMS z linkiem jest w drodze do bliskich.", "ok");
}

const subscriptionSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  keys: z.object({ p256dh: z.string().min(40).max(200), auth: z.string().min(10).max(100) }),
});

/** Zapisuje subskrypcję push tego urządzenia (wywoływane z przeglądarki po zgodzie użytkownika). */
export async function savePushSubscription(raw: unknown, device: string): Promise<{ ok: boolean }> {
  const me = await requireMember();
  const parsed = subscriptionSchema.safeParse(raw);
  if (!parsed.success) return { ok: false };
  const { endpoint, keys } = parsed.data;
  await withUser(me.userId, (tx) => tx`
    insert into push_subscriptions (user_id, home_id, endpoint, p256dh, auth, device)
    values (${me.userId}, ${me.homeId}, ${endpoint}, ${keys.p256dh}, ${keys.auth}, ${device.slice(0, 120)})
    on conflict (endpoint) do nothing`);
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  const me = await requireMember();
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { ok: false };
  await withUser(me.userId, (tx) => tx`delete from push_subscriptions where endpoint = ${endpoint}`);
  return { ok: true };
}

const appealSchema = z.object({
  body: z.string().trim().min(20, { message: "Opisz sprawę (co najmniej 20 znaków)" }).max(2000),
});

/** Odwołanie od wstrzymania zakładu (P2B art. 11). Uprawnienia (właściciel/biuro) sprawdza submit_appeal. */
export async function submitAppeal(formData: FormData) {
  const me = await requireMember();
  const PATH = "/panel/status";
  const parsed = appealSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(PATH, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const result = await attempt(() => withUser(me.userId, (tx) => tx`select submit_appeal(${me.homeId}, ${parsed.data!.body})`));
  if (!result.ok) back(PATH, result.message);
  revalidatePath("/panel", "layout");
  back(PATH, "Odwołanie wysłane. Opiekun partnerów odpowie w ciągu 7 dni.", "ok");
}

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { message: "Sprawdź długość pól klepsydry." })
    .transform((v) => (v.length ? v : null));

const obituarySchema = z.object({
  gender: z.enum(["k", "m"]),
  style: z.enum(["zlecenie", "religijna", "swiecka", "bez"]).transform((v) => (v === "zlecenie" ? null : v)),
  maiden_name: optText(80),
  description: optText(200),
  sacraments: z.literal("tak").optional(),
  symbol: z.enum(["krzyz", "galazka", "brak"]).optional(),
  private_funeral: z.literal("tak").optional(),
  ceremony_place: optText(160),
  cemetery_place: optText(160),
  rosary: optText(300),
  request: optText(300),
  signature: optText(200),
});

/** Zapis pól klepsydry. Treść składa generator (src/lib/obituary.ts); terminy idą z kalendarza zlecenia. */
export async function saveObituary(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const PATH = `/panel/zlecenia/${orderId}/klepsydra`;
  if (me.role === "ekipa") back(PATH, "Klepsydrę zmienia właściciel albo biuro.");
  const raw = Object.fromEntries(formData);
  const parsed = obituarySchema.safeParse({
    ...raw,
    maiden_name: raw.maiden_name ?? "",
    description: raw.description ?? "",
    ceremony_place: raw.ceremony_place ?? "",
    cemetery_place: raw.cemetery_place ?? "",
    rosary: raw.rosary ?? "",
    request: raw.request ?? "",
    signature: raw.signature ?? "",
  });
  if (!parsed.success) back(PATH, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const d = parsed.data!;
  const result = await attempt(() =>
    withUser(me.userId, (tx) => tx`
      insert into obituaries (order_id, home_id, gender, style, maiden_name, description, sacraments, symbol, private_funeral,
                              ceremony_place, cemetery_place, rosary, request, signature)
      values (${orderId}, ${me.homeId}, ${d.gender}, ${d.style}, ${d.maiden_name}, ${d.description}, ${d.sacraments === "tak"},
              ${d.symbol ?? null}, ${d.private_funeral === "tak"}, ${d.ceremony_place}, ${d.cemetery_place}, ${d.rosary},
              ${d.request}, ${d.signature})
      on conflict (order_id) do update set
        gender = excluded.gender, style = excluded.style, maiden_name = excluded.maiden_name, description = excluded.description,
        sacraments = excluded.sacraments, symbol = excluded.symbol, private_funeral = excluded.private_funeral,
        ceremony_place = excluded.ceremony_place, cemetery_place = excluded.cemetery_place, rosary = excluded.rosary,
        request = excluded.request, signature = excluded.signature`),
  );
  if (!result.ok) back(PATH, result.message);
  revalidatePath(PATH);
  back(PATH, "Zapisano klepsydrę.", "ok");
}

export async function publishObituary(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const PATH = `/panel/zlecenia/${orderId}/klepsydra`;
  const publish = formData.get("publish") === "tak";
  const consent = formData.get("consent") === "tak";
  const result = await attempt(() =>
    withUser(me.userId, async (tx) => {
      const [o] = await tx<{ first: string | null; last: string | null }[]>`
        select deceased_first_name as first, deceased_last_name as last from orders where id = ${orderId}`;
      const base = slugify(`${o?.first ?? ""} ${o?.last ?? ""}`) || "klepsydra";
      await tx`select publish_obituary(${orderId}, ${publish}, ${consent}, ${base})`;
    }),
  );
  if (!result.ok) back(PATH, result.message);
  revalidatePath(PATH);
  back(PATH, publish ? "Klepsydra jest w sieci. Udostępnij link bliskim i znajomym." : "Klepsydra wycofana z sieci.", "ok");
}

// --- Magazyn trumien i urn --------------------------------------------------------------------

const STOCK = "/panel/magazyn";

export async function addStockItem(formData: FormData) {
  const me = await requireMember();
  if (me.role === "ekipa") back(STOCK, "Magazyn zmienia właściciel albo biuro.");
  const parsed = stockItemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(STOCK, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  await withUser(me.userId, (tx) => tx`
    insert into stock_items (home_id, kind, name, material, supplier, sku, price_pln, qty, min_qty)
    values (${me.homeId}, ${p.kind}, ${p.name}, ${p.material || null}, ${p.supplier || null}, ${p.sku || null},
            ${p.price_pln}, ${p.qty}, ${p.min_qty})`);
  revalidatePath(STOCK);
  back(STOCK, "Dodano produkt do magazynu.", "ok");
}

export async function installStockTemplate() {
  const me = await requireMember();
  if (me.role === "ekipa") back(STOCK, "Magazyn zmienia właściciel albo biuro.");
  const items = STOCK_TEMPLATE.map((t) => stockItemSchema.parse(t));
  await withUser(me.userId, async (tx) => {
    const [{ n }] = await tx<{ n: number }[]>`select count(*)::int as n from stock_items where home_id = ${me.homeId}`;
    if (n > 0) return;
    for (const p of items) {
      await tx`insert into stock_items (home_id, kind, name, material, price_pln, qty, min_qty)
               values (${me.homeId}, ${p.kind}, ${p.name}, ${p.material || null}, ${p.price_pln}, 0, ${p.min_qty})`;
    }
  });
  revalidatePath(STOCK);
  back(STOCK, "Dodano podstawowy asortyment. Wpisz swoje ceny i stany.", "ok");
}

export async function editStockItem(formData: FormData) {
  const me = await requireMember();
  if (me.role === "ekipa") back(STOCK, "Magazyn zmienia właściciel albo biuro.");
  const parsed = stockEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(STOCK, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  await withUser(me.userId, (tx) => tx`
    update stock_items set name = ${p.name}, price_pln = ${p.price_pln}, min_qty = ${p.min_qty}, active = ${p.active === "tak"}
    where id = ${p.itemId} and home_id = ${me.homeId}`);
  revalidatePath(STOCK);
  back(STOCK, "Zapisano produkt.", "ok");
}

export async function moveStock(formData: FormData) {
  const me = await requireMember();
  if (me.role === "ekipa") back(STOCK, "Magazyn zmienia właściciel albo biuro.");
  const parsed = stockMoveSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(STOCK, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  if (p.mode === "dostawa" && p.qty < 1) back(STOCK, "Podaj liczbę sztuk.");
  if (p.mode === "korekta" && p.note.length < 3) back(STOCK, "Napisz krótko, dlaczego poprawiasz stan.");
  await withUser(me.userId, async (tx) => {
    await tx`select set_config('ostoja.stock_reason', ${p.mode}, true), set_config('ostoja.stock_note', ${p.note}, true)`;
    if (p.mode === "dostawa") await tx`update stock_items set qty = qty + ${p.qty} where id = ${p.itemId} and home_id = ${me.homeId}`;
    else await tx`update stock_items set qty = ${p.qty} where id = ${p.itemId} and home_id = ${me.homeId}`;
  });
  revalidatePath(STOCK);
  back(STOCK, p.mode === "dostawa" ? "Przyjęto dostawę." : "Poprawiono stan.", "ok");
}

const orderItemSchema = z.object({ orderId: uuid, itemId: uuid, qty: z.coerce.number().int().min(1).max(50).default(1) });

export async function assignOrderItem(formData: FormData) {
  const me = await requireMember();
  const parsed = orderItemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(STOCK, "Sprawdź wpisane dane.");
  const p = parsed.data;
  const path = `/panel/zlecenia/${p.orderId}`;
  if (me.role === "ekipa") back(path, "Magazyn zmienia właściciel albo biuro.");
  const res = await attempt(() => withUser(me.userId, (tx) => tx`
    insert into order_items (order_id, stock_item_id, home_id, qty, unit_price_pln)
    values (${p.orderId}, ${p.itemId}, ${me.homeId}, ${p.qty}, 0)`));
  if (!res.ok) back(path, res.message);
  revalidatePath(path);
  back(path, "Produkt przypisany do zlecenia i zdjęty ze stanu.", "ok");
}

export async function removeOrderItem(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const itemId = uuid.parse(formData.get("itemId"));
  const path = `/panel/zlecenia/${orderId}`;
  if (me.role === "ekipa") back(path, "Magazyn zmienia właściciel albo biuro.");
  await withUser(me.userId, (tx) => tx`delete from order_items where order_id = ${orderId} and stock_item_id = ${itemId}`);
  revalidatePath(path);
  back(path, "Produkt wrócił na stan magazynu.", "ok");
}

// --- Faktury -----------------------------------------------------------------------------------

const PROFILE = "/panel/profil";

const invoicingSchema = z.object({
  provider: z.literal("fakturownia", { message: "Wybierz program do faktur." }),
  account: z
    .string()
    .trim()
    .toLowerCase()
    .transform((v) => v.replace(/^https?:\/\//, "").replace(/\.fakturownia\.pl.*$/, ""))
    .pipe(z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/, { message: "Podaj nazwę konta z adresu, np. dom-cisza z dom-cisza.fakturownia.pl." })),
  api_token: z.string().trim().max(200).optional().default(""),
  vat_rate: z.enum(["8", "23", "zw"]),
  auto_issue: z.literal("tak").optional(),
  ksef_b2c: z.literal("tak").optional(),
});

export async function saveInvoicing(formData: FormData) {
  const me = await requireMember();
  if (me.role !== "wlasciciel") back(PROFILE, "Program do faktur łączy właściciel zakładu.");
  if (!integrationsEnabled()) back(PROFILE, "Połączenia z programami do faktur są chwilowo wyłączone.");
  const parsed = invoicingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(PROFILE, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  if (p.api_token && (p.api_token.length < 10 || /\s/.test(p.api_token))) back(PROFILE, "Wklej cały kod autoryzacyjny API z Fakturowni.");
  const res = await attempt(() =>
    withUser(me.userId, async (tx) => {
      const [existing] = await tx<{ provider: string }[]>`select provider from invoicing_connections where home_id = ${me.homeId}`;
      if (!existing && !p.api_token) return "brak-klucza";
      if (p.api_token) {
        const enc = encryptSecret(p.api_token, me.homeId);
        const hint = `…${p.api_token.slice(-4)}`;
        // Bez upsertu: INSERT … ON CONFLICT wymagałby odczytu kolumny z kluczem, a tej rola authenticated nie ma.
        if (existing) {
          await tx`
            update invoicing_connections set provider = ${p.provider}, account = ${p.account}, secret_enc = ${enc}, secret_hint = ${hint},
              vat_rate = ${p.vat_rate}, auto_issue = ${p.auto_issue === "tak"}, ksef_b2c = ${p.ksef_b2c === "tak"},
              updated_by = ${me.userId}, updated_at = now()
            where home_id = ${me.homeId}`;
        } else {
          await tx`
            insert into invoicing_connections (home_id, provider, account, secret_enc, secret_hint, vat_rate, auto_issue, ksef_b2c, updated_by)
            values (${me.homeId}, ${p.provider}, ${p.account}, ${enc}, ${hint}, ${p.vat_rate}, ${p.auto_issue === "tak"}, ${p.ksef_b2c === "tak"}, ${me.userId})`;
        }
      } else {
        await tx`
          update invoicing_connections set provider = ${p.provider}, account = ${p.account}, vat_rate = ${p.vat_rate},
            auto_issue = ${p.auto_issue === "tak"}, ksef_b2c = ${p.ksef_b2c === "tak"}, updated_by = ${me.userId}, updated_at = now()
          where home_id = ${me.homeId}`;
      }
      return "ok";
    }),
  );
  if (!res.ok) back(PROFILE, res.message);
  if (res.value === "brak-klucza") back(PROFILE, "Wklej cały kod autoryzacyjny API z Fakturowni.");
  revalidatePath(PROFILE);
  back(PROFILE, "Program do faktur połączony. Faktura powstanie po oznaczeniu umowy jako podpisanej.", "ok");
}

export async function disconnectInvoicing() {
  const me = await requireMember();
  if (me.role !== "wlasciciel") back(PROFILE, "Program do faktur łączy właściciel zakładu.");
  await withUser(me.userId, (tx) => tx`delete from invoicing_connections where home_id = ${me.homeId}`);
  revalidatePath(PROFILE);
  back(PROFILE, "Program do faktur odłączony. Klucz API usunięty z Ostoi.", "ok");
}

export async function requestInvoice(formData: FormData) {
  const me = await requireMember();
  const orderId = uuid.parse(formData.get("orderId"));
  const path = `/panel/zlecenia/${orderId}`;
  if (me.role === "ekipa") back(path, "Fakturę wystawia właściciel albo biuro zakładu");
  const res = await attempt(() => withUser(me.userId, (tx) => tx`select request_invoice(${orderId})`));
  if (!res.ok) back(path, res.message);
  if (integrationsEnabled()) await processInvoices(5);
  revalidatePath(path);
  back(path, "Wysłano fakturę do wystawienia w programie zakładu.", "ok");
}

const manualInvoiceSchema = z.object({
  orderId: uuid,
  number: z.string().trim().min(1, { message: "Podaj numer faktury." }).max(60),
  issued_on: z.iso.date({ message: "Podaj datę wystawienia." }),
  gross_pln: z
    .string()
    .transform((v) => Number(v.replace(/\s/g, "").replace(",", ".")))
    .pipe(z.number().min(0, { message: "Kwota musi być liczbą." }).max(1000000, { message: "Kwota musi być liczbą." })),
  ksef_number: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .default("")
    .pipe(z.union([z.literal(""), z.string().regex(/^\d{10}-\d{8}-[0-9A-Z]{6,40}$/, { message: "Numer KSeF ma postać NIP-RRRRMMDD-…, np. 5252445767-20261020-ABC123DEF456." })])),
});

export async function manualInvoice(formData: FormData) {
  const me = await requireMember();
  const parsed = manualInvoiceSchema.safeParse(Object.fromEntries(formData));
  const orderId = String(formData.get("orderId") ?? "");
  const path = `/panel/zlecenia/${orderId}`;
  if (!parsed.success) back(path, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  if (me.role === "ekipa") back(path, "Fakturę wystawia właściciel albo biuro zakładu");
  const p = parsed.data;
  const res = await attempt(() =>
    withUser(me.userId, (tx) => tx`select record_manual_invoice(${p.orderId}, ${p.number}, ${p.issued_on}, ${p.gross_pln}, ${p.ksef_number})`),
  );
  if (!res.ok) back(path, res.message);
  revalidatePath(path);
  back(path, "Zapisano dane faktury.", "ok");
}

const payerSchema = z.object({
  orderId: uuid,
  principal_street: z.string().trim().max(120),
  principal_post_code: z.union([z.literal(""), z.string().trim().regex(/^\d{2}-\d{3}$/, { message: "Kod pocztowy ma postać 00-000" })]),
  principal_city: z.string().trim().max(80),
});

export async function updatePayerAddress(formData: FormData) {
  const me = await requireMember();
  const parsed = payerSchema.safeParse(Object.fromEntries(formData));
  const path = `/panel/zlecenia/${String(formData.get("orderId") ?? "")}`;
  if (!parsed.success) back(path, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  await withUser(me.userId, (tx) => tx`
    update orders set principal_street = ${p.principal_street || null}, principal_post_code = ${p.principal_post_code || null},
      principal_city = ${p.principal_city || null}
    where id = ${p.orderId}`);
  revalidatePath(path);
  back(path, "Zapisano dane.", "ok");
}

// --- Wniosek o zasiłek pogrzebowy (ZUS Z-12) -------------------------------------------------

export async function saveZusClaim(formData: FormData) {
  const me = await requireMember();
  const orderId = String(formData.get("orderId") ?? "");
  const path = `/panel/zlecenia/${orderId}/zasilek`;
  if (me.role === "ekipa") back(path, "Wniosek uzupełnia właściciel albo biuro.");
  const parsed = zusClaimSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(path, parsed.error.issues[0]?.message ?? "Sprawdź wpisane dane.");
  const p = parsed.data;
  const res = await attempt(() =>
    withUser(me.userId, async (tx) => {
      const values = {
        applicant_pesel: p.applicant_pesel || null,
        applicant_id_doc: p.applicant_id_doc || null,
        applicant_relation: p.applicant_relation || null,
        deceased_pesel: p.deceased_pesel || null,
        deceased_id_doc: p.deceased_id_doc || null,
        death_place: p.death_place || null,
        other_pension_body: p.other_pension_body || null,
        costs_covered: p.costs_covered,
        no_other_benefit: p.no_other_benefit === "tak",
        payout_to_home: p.payout_to_home,
        payout_home_pln: p.payout_to_home === "czesc" ? p.payout_home_pln : null,
      };
      const updated = await tx`update zus_claims set ${tx(values)} where order_id = ${p.orderId} returning order_id`;
      if (updated.length === 0) {
        await tx`insert into zus_claims ${tx({ order_id: p.orderId, home_id: me.homeId, ...values })}`;
      }
    }),
  );
  if (!res.ok) back(path, res.message);
  revalidatePath(path);
  back(path, "Zapisano dane wniosku.", "ok");
}
