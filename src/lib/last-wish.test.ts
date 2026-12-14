import { describe, expect, it } from "vitest";
import { contactSchema, createWishSchema, isWishToken, musicFromForm, wishFromForm, MUSIC_ROWS } from "./last-wish";

function form(entries: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

describe("Ostatnia Wola – nowy plan", () => {
  it("wymaga imienia, poprawnego e-maila i zgody", () => {
    expect(createWishSchema.safeParse({ author_name: "Jan Testowy", author_email: "jan@example.test", zgoda: "on" }).success).toBe(true);
    const noConsent = createWishSchema.safeParse({ author_name: "Jan Testowy", author_email: "jan@example.test" });
    expect(noConsent.success).toBe(false);
    expect(noConsent.error?.issues[0]?.message).toBe("Potrzebujemy Twojej zgody, żeby zapisać plan.");
    expect(createWishSchema.safeParse({ author_name: "J", author_email: "jan@example.test", zgoda: "on" }).error?.issues[0]?.message).toBe(
      "Podaj swoje imię i nazwisko.",
    );
    expect(createWishSchema.safeParse({ author_name: "Jan Testowy", author_email: "jan", zgoda: "on" }).error?.issues[0]?.message).toBe(
      "Podaj poprawny e-mail",
    );
  });
});

describe("Ostatnia Wola – zapis planu z formularza", () => {
  it("zbiera utwory z wierszy, pomija puste, przycina tekst", () => {
    const f = form({
      music_title_0: "  Ave Maria ",
      music_artist_0: "Schubert",
      music_moment_0: "ceremonia",
      music_title_1: "",
      music_artist_1: "ktoś bez tytułu",
      music_moment_1: "wejscie",
      music_title_2: "Wish You Were Here",
      music_moment_2: "pozegnanie",
    });
    expect(musicFromForm(f)).toEqual([
      { title: "Ave Maria", artist: "Schubert", moment: "ceremonia" },
      { title: "Wish You Were Here", artist: "", moment: "pozegnanie" },
    ]);
    expect(MUSIC_ROWS).toBe(3);
  });

  it("nieznany moment utworu zamienia na „dowolny”", () => {
    expect(musicFromForm(form({ music_title_0: "A", music_moment_0: "x" }))).toEqual([{ title: "A", artist: "", moment: "dowolny" }]);
  });

  it("przyjmuje pełny plan i puste pola jako puste teksty", () => {
    const r = wishFromForm(
      form({
        burial: "kremacja",
        ceremony: "swiecka",
        coffin: "urna_ekologiczna",
        coffin_notes: "",
        resting_place: "Grób rodzinny",
        clothing: "",
        flowers: "Białe róże",
        speeches: "",
        farewell: "Dziękuję Wam.",
        other_wishes: "",
      }),
    );
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ burial: "kremacja", ceremony: "swiecka", coffin: "urna_ekologiczna", clothing: "", farewell: "Dziękuję Wam." });
  });

  it("brak wyboru to pusty tekst, a nie błąd; nieznana wartość – błąd", () => {
    expect(wishFromForm(form({ burial: "", ceremony: "", coffin: "" })).data).toMatchObject({ burial: "", ceremony: "", coffin: "" });
    expect(wishFromForm(form({ coffin: "zlota" })).success).toBe(false);
  });

  it("odrzuca za długie pożegnanie", () => {
    const r = wishFromForm(form({ farewell: "a".repeat(4001) }));
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe("Pożegnanie może mieć najwyżej 4000 znaków.");
  });
});

describe("Ostatnia Wola – zaufane osoby i linki", () => {
  it("zaufana osoba: imię i e-mail, relacja nieobowiązkowa", () => {
    expect(contactSchema.safeParse({ name: "Anna Testowa", email: "anna@example.test", relation: "" }).success).toBe(true);
    expect(contactSchema.safeParse({ name: "A", email: "anna@example.test" }).error?.issues[0]?.message).toBe("Podaj imię zaufanej osoby.");
  });

  it("token linku ma 48 znaków hex", () => {
    expect(isWishToken("a".repeat(48))).toBe(true);
    expect(isWishToken("a".repeat(47))).toBe(false);
    expect(isWishToken("../" + "a".repeat(45))).toBe(false);
    expect(isWishToken(undefined)).toBe(false);
  });
});
