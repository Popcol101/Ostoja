import { expect, test, type Page } from "@playwright/test";
import { lastMail } from "./mail";

// Planer „Ostatnia Wola”: plan bez konta (prywatny link e-mailem), muzyka, trumna i pożegnanie, zaufana osoba z linkiem
// tylko do odczytu, odebranie dostępu, nowy link na e-mail (stary przestaje działać), usunięcie planu.

async function shot(page: Page, name: string) {
  await page.screenshot({ path: `docs/zrzuty/${test.info().project.name}-${name}.png`, fullPage: true });
}

test("plan pożegnania: zapis, zaufana osoba, nowy link, usunięcie", async ({ page, browser, request }) => {
  const project = test.info().project.name;
  const author = `autor-${project}@example.test`;
  const contact = `corka-${project}@example.test`;

  await page.goto("/");
  await page.getByRole("navigation", { name: "Główne" }).getByRole("link", { name: "Ostatnia Wola" }).click();
  await expect(page.getByRole("heading", { name: "Zaplanuj własne pożegnanie", level: 1 })).toBeVisible();
  await expect(page.getByText("To nie jest testament")).toBeVisible();
  await shot(page, "70-ostatnia-wola");

  // Nowy plan: imię, e-mail i zgoda; prywatny link na ekranie i w e-mailu.
  await page.getByLabel("Imię i nazwisko").fill("Jan Testowy");
  await page.locator("#author_email").fill(author);
  await page.getByRole("checkbox", { name: /Zgadzam się/ }).check();
  await page.getByRole("button", { name: "Załóż plan" }).click();
  await page.waitForURL(/\/ostatnia-wola\/[a-f0-9]{48}\?ok=/);
  const editUrl = page.url().replace(/\?.*$/, "");
  await expect(page.getByText("Plan założony. Link do niego wysłaliśmy też e-mailem.")).toBeVisible();
  await expect(page.getByText("Plan jest jeszcze pusty.")).toBeVisible();
  const created = await lastMail(request, author);
  expect(created.subject).toContain("link do edycji");
  expect(created.path).toBe(new URL(editUrl).pathname);

  // Wybory: kremacja, ceremonia świecka, urna, utwór, pożegnanie.
  await page.getByLabel("Forma pochówku").selectOption("kremacja");
  await page.getByLabel("Ceremonia").selectOption("swiecka");
  await page.getByLabel("Rodzaj").selectOption("urna_ekologiczna");
  await page.locator("#music_title_0").fill("Ave Maria");
  await page.locator("#music_artist_0").fill("Franz Schubert");
  await page.locator("#music_moment_0").selectOption("ceremonia");
  await page.getByLabel("Słowa do bliskich").fill("Dziękuję Wam za każdy wspólny dzień.");
  await page.getByRole("button", { name: "Zapisz plan" }).click();
  await expect(page.getByText("Plan zapisany.")).toBeVisible();
  const preview = page.getByRole("region", { name: "Tak zobaczą plan zaufane osoby" });
  await expect(preview.getByText("Kremacja · Ceremonia świecka")).toBeVisible();
  await expect(preview.getByText("Urna biodegradowalna")).toBeVisible();
  await expect(preview.getByText("Ave Maria")).toBeVisible();
  await expect(page.getByLabel("Słowa do bliskich")).toHaveValue("Dziękuję Wam za każdy wspólny dzień.");
  await shot(page, "71-ostatnia-wola-plan");

  // Zaufana osoba: e-mail z linkiem tylko do odczytu.
  await expect(page.getByText("Plan nie jest jeszcze nikomu udostępniony.")).toBeVisible();
  await page.getByLabel("Imię i nazwisko").fill("Anna Testowa");
  await page.getByLabel("E-mail").fill(contact);
  await page.getByLabel(/Kim jest dla Ciebie/).fill("córka");
  await page.getByRole("button", { name: "Udostępnij plan" }).click();
  await expect(page.getByText("Zaufana osoba dostała e-mail z linkiem do planu.")).toBeVisible();
  await expect(page.getByText("Anna Testowa")).toBeVisible();
  const shared = await lastMail(request, contact);
  expect(shared.subject).toBe("Jan Testowy udostępnia Ci swój plan pożegnania");
  expect(shared.path).toMatch(/^\/ostatnia-wola\/wglad\/[a-f0-9]{48}$/);

  const ctx = await browser.newContext();
  const reader = await ctx.newPage();
  await reader.goto(shared.path);
  await expect(reader.getByRole("heading", { name: "Plan pożegnania: Jan Testowy", level: 1 })).toBeVisible();
  await expect(reader.getByText("Udostępniony dla: Anna Testowa", { exact: false })).toBeVisible();
  await expect(reader.getByText("Dziękuję Wam za każdy wspólny dzień.")).toBeVisible();
  await expect(reader.getByRole("link", { name: "Zorganizuj pogrzeb według planu" })).toHaveAttribute("href", "/zapytanie?forma=kremacja&ceremonia=swiecka");
  expect(await reader.content()).not.toContain(author);
  await expect(reader.getByRole("button", { name: "Zapisz plan" })).toHaveCount(0);
  await shot(reader, "72-ostatnia-wola-wglad");

  // Odebranie dostępu: link zaufanej osoby przestaje działać.
  await page.getByRole("button", { name: "Odbierz dostęp" }).click();
  await expect(page.getByText("Dostęp odebrany. Link tej osoby przestał działać.")).toBeVisible();
  await reader.reload();
  await expect(reader.getByText("Ten link nie działa.")).toBeVisible();
  await ctx.close();

  // Zgubiony link: nowy na e-mail, stary przestaje działać.
  await page.goto("/ostatnia-wola");
  await page.locator("#renew_email").fill(author);
  await page.getByRole("button", { name: "Wyślij nowy link" }).click();
  await expect(page.getByText("Jeśli pod tym adresem jest plan, wysłaliśmy na niego nowy link.", { exact: false })).toBeVisible();
  const renewed = await lastMail(request, author);
  expect(renewed.subject).toContain("Nowy link");
  expect(renewed.path).not.toBe(new URL(editUrl).pathname);
  await page.goto(editUrl);
  await expect(page.getByText("Nie znaleźliśmy tego planu.")).toBeVisible();
  await page.goto(renewed.path);
  await expect(page.getByLabel("Słowa do bliskich")).toHaveValue("Dziękuję Wam za każdy wspólny dzień.");

  // Usunięcie planu wymaga potwierdzenia.
  await page.getByRole("button", { name: "Usuń plan" }).click();
  await expect(page.getByText("Zaznacz potwierdzenie usunięcia.")).toBeVisible();
  await page.getByRole("checkbox", { name: /plan i linki zaufanych osób znikną/ }).check();
  await page.getByRole("button", { name: "Usuń plan" }).click();
  await expect(page.getByText("Plan usunięty razem z linkami zaufanych osób.")).toBeVisible();
  await page.goto(renewed.path);
  await expect(page.getByText("Nie znaleźliśmy tego planu.")).toBeVisible();
});
