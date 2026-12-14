"use server";
// Planer „Ostatnia Wola” – akcje bez konta. Uprawnienie = prywatny token z linku (sprawdza go baza).
// Każda akcja: zod, limit prób na IP, wywołanie funkcji bazy jako serwer. W logach nie ma imion ani e-maili.
import { RedirectType, redirect } from "next/navigation";
import { z } from "zod";
import { asServer, userFacingDbError } from "@/lib/db";
import { lastWishLinkEmail, lastWishSharedEmail } from "@/lib/emails";
import { contactSchema, createWishSchema, isWishToken, musicFromForm, wishFromForm, type OwnWish } from "@/lib/last-wish";
import { mailConfig, sendMail } from "@/lib/mail";
import { withMessage } from "@/lib/messages";
import { rateLimit } from "@/lib/rate-limit";

const HOUR = 60 * 60 * 1000;
const baseUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/+$/, "");
const back = (path: string, kind: "ok" | "blad", text: string): never => redirect(withMessage(path, kind, text), RedirectType.replace);

function tokenFrom(formData: FormData): string {
  const token = String(formData.get("token") ?? "");
  if (!isWishToken(token)) redirect("/ostatnia-wola");
  return token;
}

/** Wywołanie funkcji bazy; błąd, który można pokazać, wraca na stronę jako komunikat. */
async function run<T>(here: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    const message = userFacingDbError(e);
    if (!message) throw e;
    return back(here, "blad", message);
  }
}

export async function createLastWish(formData: FormData) {
  const HERE = "/ostatnia-wola#nowy-plan";
  const parsed = createWishSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) back(HERE, "blad", parsed.error?.issues[0]?.message ?? "Sprawdź wpisane dane.");
  if (!(await rateLimit("ow-nowy", 5, HOUR))) back(HERE, "blad", "Zbyt wiele prób. Spróbuj za chwilę.");
  const d = parsed.data!;
  const token = await run(HERE, async () => {
    const [row] = await asServer((tx) => tx<{ token: string }[]>`select create_last_wish(${tx.json({
      author_name: d.author_name,
      author_email: d.author_email,
      consent: true,
    })}) as token`);
    return row.token;
  });
  const cfg = mailConfig();
  const sent = cfg
    ? await sendMail({ to: d.author_email.toLowerCase(), ...lastWishLinkEmail({ name: d.author_name, link: `${baseUrl()}/ostatnia-wola/${token}` }), kind: "ostatnia-wola" }, cfg)
    : false;
  back(
    `/ostatnia-wola/${token}`,
    "ok",
    sent ? "Plan założony. Link do niego wysłaliśmy też e-mailem." : "Plan założony. Zapisz link z tej strony – tylko przez niego wrócisz do planu.",
  );
}

export async function saveLastWish(formData: FormData) {
  const token = tokenFrom(formData);
  const here = `/ostatnia-wola/${token}`;
  const parsed = wishFromForm(formData);
  if (!parsed.success) back(`${here}#plan`, "blad", parsed.error?.issues[0]?.message ?? "Sprawdź wpisane dane.");
  if (!(await rateLimit("ow-zapis", 60, HOUR))) back(here, "blad", "Zbyt wiele prób. Spróbuj za chwilę.");
  await run(here, () => asServer((tx) => tx`select update_last_wish(${token}, ${tx.json({ ...parsed.data!, music: musicFromForm(formData) })})`));
  back(here, "ok", "Plan zapisany.");
}

export async function addWishContact(formData: FormData) {
  const token = tokenFrom(formData);
  const here = `/ostatnia-wola/${token}`;
  const parsed = contactSchema.safeParse({ name: formData.get("name"), email: formData.get("email"), relation: formData.get("relation") ?? "" });
  if (!parsed.success) back(`${here}#zaufane`, "blad", parsed.error?.issues[0]?.message ?? "Sprawdź wpisane dane.");
  if (!(await rateLimit("ow-osoba", 20, HOUR))) back(here, "blad", "Zbyt wiele prób. Spróbuj za chwilę.");
  const c = parsed.data!;
  const { view, author } = await run(here, () =>
    asServer(async (tx) => {
      const [row] = await tx<{ view: string }[]>`select add_last_wish_contact(${token}, ${tx.json(c)}) as view`;
      const [own] = await tx<{ w: Pick<OwnWish, "author_name"> }[]>`select last_wish_by_token(${token}) as w`;
      return { view: row.view, author: own.w.author_name };
    }),
  );
  const cfg = mailConfig();
  const sent = cfg
    ? await sendMail(
        { to: c.email.toLowerCase(), ...lastWishSharedEmail({ contact: c.name, author, link: `${baseUrl()}/ostatnia-wola/wglad/${view}` }), kind: "ostatnia-wola" },
        cfg,
      )
    : false;
  back(here, "ok", sent ? "Zaufana osoba dostała e-mail z linkiem do planu." : "Dodano zaufaną osobę. Skopiuj jej link i wyślij go, np. SMS-em.");
}

export async function revokeWishContact(formData: FormData) {
  const token = tokenFrom(formData);
  const here = `/ostatnia-wola/${token}`;
  const id = z.guid().safeParse(formData.get("contact"));
  if (!id.success) back(here, "blad", "Nieprawidłowy identyfikator");
  await run(here, () => asServer((tx) => tx`select revoke_last_wish_contact(${token}, ${id.data!})`));
  back(here, "ok", "Dostęp odebrany. Link tej osoby przestał działać.");
}

export async function deleteLastWish(formData: FormData) {
  const token = tokenFrom(formData);
  const here = `/ostatnia-wola/${token}`;
  if (formData.get("potwierdzam") !== "on") back(`${here}#usun`, "blad", "Zaznacz potwierdzenie usunięcia.");
  await run(here, () => asServer((tx) => tx`select delete_last_wish(${token})`));
  back("/ostatnia-wola", "ok", "Plan usunięty razem z linkami zaufanych osób.");
}

/** Zgubiony link: nowy link na e-mail autora. Odpowiedź ta sama, czy plan istnieje, czy nie. */
export async function renewWishLink(formData: FormData) {
  const HERE = "/ostatnia-wola#zgubiony-link";
  const email = z.string().trim().pipe(z.email("Podaj poprawny e-mail")).safeParse(formData.get("email"));
  if (!email.success) back(HERE, "blad", "Podaj poprawny e-mail");
  const cfg = mailConfig();
  // Bez wysyłki e-maili nie zmieniamy linków – autor straciłby dostęp do planu.
  if (!cfg) back(HERE, "blad", "Wysyłka e-maili jest chwilowo niedostępna. Spróbuj później albo zadzwoń do opiekuna.");
  if (!(await rateLimit("ow-link", 5, HOUR))) back(HERE, "blad", "Zbyt wiele prób. Spróbuj za chwilę.");
  const to = email.data!.toLowerCase();
  const rows = await asServer((tx) => tx<{ author_name: string; token: string }[]>`select * from renew_last_wish_links(${to})`);
  for (const r of rows) {
    await sendMail({ to, ...lastWishLinkEmail({ name: r.author_name, link: `${baseUrl()}/ostatnia-wola/${r.token}`, renewed: true }), kind: "ostatnia-wola" }, cfg!);
  }
  back(HERE, "ok", "Jeśli pod tym adresem jest plan, wysłaliśmy na niego nowy link. Poprzedni przestał działać.");
}
