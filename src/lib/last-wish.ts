// Planer „Ostatnia Wola”: słowniki, walidacja formularzy i odczyt planu.
import { z } from "zod";
import type { Burial, Ceremony } from "./labels";

export const COFFIN_LABEL = {
  sosnowa: "Prosta trumna, drewno sosnowe",
  debowa: "Klasyczna trumna dębowa",
  ekologiczna: "Trumna ekologiczna (wiklina, tektura)",
  urna_prosta: "Prosta urna",
  urna_ekologiczna: "Urna biodegradowalna",
  obojetne: "Bez znaczenia – niech zdecydują bliscy",
} as const;
export type Coffin = keyof typeof COFFIN_LABEL;

export const MOMENT_LABEL = {
  wejscie: "Na wejście",
  ceremonia: "W czasie ceremonii",
  pozegnanie: "Na ostatnie pożegnanie",
  wyjscie: "Na wyjście",
  stypa: "Na spotkanie po pogrzebie",
  dowolny: "Kiedy zechcą bliscy",
} as const;
export type Moment = keyof typeof MOMENT_LABEL;

/** Ile wierszy na utwory pokazuje formularz (baza przyjmuje do 5). */
export const MUSIC_ROWS = 3;

export type MusicItem = { title: string; artist: string; moment: Moment };

export type LastWish = {
  author_name: string;
  burial: Burial | null;
  ceremony: Ceremony | null;
  coffin: Coffin | null;
  coffin_notes: string | null;
  resting_place: string | null;
  clothing: string | null;
  music: MusicItem[];
  flowers: string | null;
  speeches: string | null;
  farewell: string | null;
  other_wishes: string | null;
  updated_at: string;
};

export type WishContact = { id: string; name: string; email: string; relation: string | null; view_token: string; created_at: string };
export type OwnWish = LastWish & { author_email: string; created_at: string; contacts: WishContact[] };
export type SharedWish = LastWish & { contact_name: string };

const text = (max: number, message: string) => z.string().trim().max(max, message).default("");
const choice = <T extends string>(values: readonly [T, ...T[]]) => z.union([z.enum(values), z.literal("")]).default("");

export const createWishSchema = z.object({
  author_name: z.string().trim().min(3, "Podaj swoje imię i nazwisko.").max(120, "Podaj swoje imię i nazwisko."),
  author_email: z.string().trim().max(254, "Podaj poprawny e-mail").pipe(z.email("Podaj poprawny e-mail")),
  zgoda: z.literal("on", "Potrzebujemy Twojej zgody, żeby zapisać plan."),
});

export const wishSchema = z.object({
  burial: choice(["tradycyjny", "kremacja", "nie_wiem"]),
  ceremony: choice(["religijna", "swiecka", "bez"]),
  coffin: choice(Object.keys(COFFIN_LABEL) as [Coffin, ...Coffin[]]),
  coffin_notes: text(500, "Uwagi o trumnie lub urnie mogą mieć najwyżej 500 znaków."),
  resting_place: text(500, "Miejsce spoczynku może mieć najwyżej 500 znaków."),
  clothing: text(500, "Opis ubioru może mieć najwyżej 500 znaków."),
  flowers: text(1000, "Kwiaty i wystrój mogą mieć najwyżej 1000 znaków."),
  speeches: text(1000, "Przemówienia i czytania mogą mieć najwyżej 1000 znaków."),
  farewell: text(4000, "Pożegnanie może mieć najwyżej 4000 znaków."),
  other_wishes: text(2000, "Inne życzenia mogą mieć najwyżej 2000 znaków."),
});
export type WishInput = z.infer<typeof wishSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Podaj imię zaufanej osoby.").max(120, "Podaj imię zaufanej osoby."),
  email: z.string().trim().max(254, "Podaj poprawny e-mail").pipe(z.email("Podaj poprawny e-mail")),
  relation: text(60, "Kim jest dla Ciebie ta osoba – najwyżej 60 znaków."),
});

const formText = (f: FormData, key: string) => {
  const v = f.get(key);
  return typeof v === "string" ? v : undefined;
};

/** Utwory z wierszy formularza (music_title_N, music_artist_N, music_moment_N); wiersze bez tytułu pomijamy. */
export function musicFromForm(f: FormData): MusicItem[] {
  const items: MusicItem[] = [];
  for (let i = 0; i < MUSIC_ROWS; i++) {
    const title = (formText(f, `music_title_${i}`) ?? "").trim().slice(0, 160);
    if (!title) continue;
    const artist = (formText(f, `music_artist_${i}`) ?? "").trim().slice(0, 160);
    const m = formText(f, `music_moment_${i}`) ?? "";
    items.push({ title, artist, moment: m in MOMENT_LABEL ? (m as Moment) : "dowolny" });
  }
  return items;
}

export function wishFromForm(f: FormData) {
  const raw: Record<string, string | undefined> = {};
  for (const key of Object.keys(wishSchema.shape)) raw[key] = formText(f, key);
  return wishSchema.safeParse(raw);
}

export function isWishToken(token: string | undefined | null): token is string {
  return typeof token === "string" && /^[a-f0-9]{48}$/.test(token);
}

/** Czy w planie jest cokolwiek poza danymi autora. */
export function hasContent(w: LastWish): boolean {
  return Boolean(
    w.burial || w.ceremony || w.coffin || w.coffin_notes || w.resting_place || w.clothing || w.music.length || w.flowers || w.speeches || w.farewell || w.other_wishes,
  );
}
