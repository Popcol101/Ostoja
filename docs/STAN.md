# Stan prac – Ostoja (14 grudnia 2026)

## Zrobione

**Baza danych (segment 3, część bazodanowa) – przetestowana.**

| Plik | Zawartość |
| --- | --- |
| supabase/migrations/20261015000100_schema.sql | Tabele: miasta, standard cennika, zakłady, członkostwa, cenniki, zapytania, oferty, zlecenia, zadania, zasoby, wydarzenia, rezerwacje, dyżury |
| supabase/migrations/20261015000200_security.sql | RLS na każdej tabeli, uprawnienia ról anon i authenticated |
| supabase/migrations/20261015000300_functions.sql | Wycena (quote_for), wyszukiwarka dla rodzin (search_homes), rozsyłanie (dispatch_offers), create_inquiry, expire_offers, get_inbox, accept_offer, decline_offer, link dla rodziny (family_get_order, family_update_order), strona pamięci (public_memorial), triggery rezerwacji i umowy, widoki calendar_events i billing_lines |
| supabase/migrations/20261015000400_cron.sql | Wygasanie ofert co minutę przez pg_cron (gdy dostępny) |
| supabase/seed.sql | 6 zakładów (5 zweryfikowanych), 5 użytkowników, cenniki, 5 zapytań, 5 zleceń Domu Pogrzebowego Cisza, tydzień w kalendarzu, dyżury |
| tests/db/*.sql | Testy: izolacja zakładów, prywatność kontaktu rodziny, przepływ zapytania z wygasaniem i przekazaniem dalej, kolizje karawanu, reguła 24 h, link dla rodziny, umowa, rozliczenia, wyszukiwarka |

Wynik: `./tests/db/run.sh` → 3/3 OK.

### Konta testowe (tryb demo)

| E-mail | Zakład | Rola |
| --- | --- | --- |
| anna@cisza.test | Dom Pogrzebowy Cisza | właściciel |
| ewa@cisza.test | Dom Pogrzebowy Cisza | biuro |
| adam@cisza.test | Dom Pogrzebowy Cisza | ekipa |
| piotr@podlipami.test | Usługi Pogrzebowe Pod Lipami | właściciel |
| kasia@kalina.test | Zakład Pogrzebowy Kalina | właściciel |

Linki dla rodzin: /r/demo-rodzina-mazur-0000000000000000000000000000 (przed umową),
/r/demo-rodzina-nowak-0000000000000000000000000000 (po umowie). Strona pamięci: /pamiec/halina-nowak.

**Aplikacja (segmenty 2–6) – działa i jest przetestowana.**

| Obszar | Pliki | Stan |
| --- | --- | --- |
| System wizualny | src/app/globals.css, src/components/ui.tsx, client.tsx, /styleguide, docs/design-system.md | gotowe |
| Logowanie demo | /logowanie, src/lib/session.ts (jose, ciasteczko httpOnly) | gotowe; Supabase Auth – do zrobienia |
| Skrzynka zapytań | /panel/zapytania (get_inbox, accept_offer, decline_offer, licznik 15 min) | gotowe |
| Zlecenia | /panel/zlecenia, karta zlecenia: kontakt, link dla rodziny, dane, terminy, umowa, koszt vs zasiłek, zadania, dokumenty, strona pamięci, etap | gotowe |
| Dokumenty | klepsydra (A4, wersja religijna i świecka), kosztorys – druk do PDF z przeglądarki | gotowe |
| Kalendarz | /panel/kalendarz: tydzień, dyżur, ostrzeżenie 24 h, do potwierdzenia, wpis ręczny, eksport .ics | gotowe |
| Profil i cennik | /panel/profil, podgląd „Tak widzą to rodziny” | gotowe |
| Rozliczenia | /panel/rozliczenia (billing_lines) | gotowe |
| Strona dla rodzin | /, /zapytanie (kreator działa też bez JS), /oferty (sortowanie: odległość, cena, oceny), /oferty/kontakt, /zapytanie/wyslane, /r/[token], /pamiec/[slug] | gotowe |

**Od wieczoru 15 października także:**

| Obszar | Pliki | Stan |
| --- | --- | --- |
| Identyfikacja wizualna | docs/identyfikacja-wizualna.md, public/brand/, scripts/brand/ | znak „Brama i droga” (dwie bramy i droga), paleta stonowana |
| Logowanie linkiem z e-maila | src/lib/auth.ts, /logowanie, /logowanie/potwierdz | gotowe (Supabase Auth); konta testowe tylko @….test |
| Powiadomienia | migracja 20261016000100, src/lib/notify.ts, public/sw.js, /api/powiadomienia | push o nowym zapytaniu, SMS z linkiem dla rodziny |
| Role w zakładzie | migracja 20261016000200 | profil i cennik zmienia tylko właściciel i biuro |
| Zespół zakładu | migracja 20261016000300, /panel/zespol, /zaproszenie | zaproszenia linkiem (7 dni, raz), odbieranie dostępu |
| Panel administratora | migracja 20261016000400, /admin | ręczne dodawanie partnerów, zaproszenie właściciela, weryfikacja i wstrzymanie, zapytania do opiekuna, rozliczenia, dziennik działań |
| Kod SMS dla rodziny | migracja 20261016000500, /oferty/potwierdz, src/lib/phone.ts | zapytanie trafia do zakładów dopiero po kodzie; w wersji testowej kod na ekranie |
| Bezpieczeństwo | migracja 20261016000600, next.config.ts, src/lib/rate-limit.ts | funkcje z sekretami tylko dla serwera, limity w bazie, CSP, retencja danych |
| Strony prawne | /prywatnosc, /regulamin | wersja robocza do przeglądu prawnego |
| Dokumenty | docs/poradnik/ (poradnik + arkusz scenariuszy), docs/prawne/ (RODO i bezpieczeństwo, szkic) | gotowe |
| Wersja testowa | .github/workflows/, vercel.json, scripts/staging-reset.sh | CI, migracje i reset danych z GitHuba, noindex |

Testy: `npm test` (27 testów Vitest), `npm run test:db` (9/9), `npm run e2e` (24/24: przepływ rodzina → kod SMS → zakład →
umowa → klepsydra, link rodziny, strona pamięci, logowanie linkiem, powiadomienia, zespół, administracja, strony prawne;
telefon 390 px i komputer 1280 px). Zrzuty: docs/zrzuty/.

**16 października:**

| Obszar | Pliki | Stan |
| --- | --- | --- |
| Wstrzymanie zakładu (P2B) | migracja 20261016000900, /admin/zaklady/[id], /admin/odwolania, /panel/status, /regulamin-partnera | podstawa + opis faktów, baner i uzasadnienie w panelu (z wydrukiem), odwołanie (właściciel/biuro), odpowiedź z uzasadnieniem, historia statusu |
| Monitoring błędów | migracja 20261016001000, src/instrumentation.ts, /api/bledy, /admin/bledy | błędy serwera i przeglądarki bez danych osobowych, grupowane, 30 dni |
| CSP z nonce | src/middleware.ts, src/app/layout.tsx | skrypty tylko z nonce ('strict-dynamic'); wszystkie strony renderowane dynamicznie |
| Wnioski RODO | migracja 20261016001100, /admin/rodo | wyszukanie po numerze, kopia danych JSON, usunięcie z zapytań; zlecenia – wskazanie zakładu |
| Procedury | docs/prawne/ (rozdział 10) | naruszenia (72 h) i wnioski osób – do zatwierdzenia |
| E-maile logowania | docs/supabase-szablony-email.md | szablon Magic Link po polsku; potrzebny własny SMTP |
| Klepsydry | migracja 20261016001200, src/lib/obituary.ts (+ test), /panel/zlecenia/[id]/klepsydra, /klepsydra/[adres] | treść wg polskiego zwyczaju: religijna (krzyż, Ś.P., sakramenty, Msza Święta żałobna), świecka (bez symboli religijnych, opcjonalnie gałązka), bez ceremonii / w gronie najbliższych; odmiana zmarła/zmarł, kremacja (urna), dzień tygodnia; podgląd na żywo, druk A4 (1 strona, dopasowanie treści); publikacja za zgodą rodziny, adres z losową końcówką, 30 dni po pogrzebie znika; udostępnianie: Facebook, WhatsApp, SMS, e-mail, kopiowanie, systemowe „Udostępnij”; obraz podglądu linku 1200×630 |
| Komunikaty | src/lib/messages.ts + test | test pilnuje, że każdy błąd z bazy ma tekst dla użytkownika (znalazł 2 brakujące) |

Testy: `npm test` (48), `npm run test:db` (13/13), `npm run e2e` (40/40 na 390 i 1280 px).

Konto administratora testowego: ola@ostoja.test (Ola Maj) – na /logowanie, panel /admin.

### Logowanie hasłem i zaproszenia e-mailem (17.10.2026)
- Logowanie e-mailem i hasłem (Supabase Auth, `/logowanie`), „Nie pamiętam hasła” (`/logowanie/haslo` → e-mail →
  `/logowanie/nowe-haslo`, token recovery z Admin API, godzina, jednorazowy). Logowanie linkiem z e-maila usunięte.
- Zaproszenia (panel właściciela i administrator) idą e-mailem przez API Brevo (src/lib/mail.ts, src/lib/emails.ts);
  link prowadzi do ustawienia hasła, konto powstaje z hasłem i od razu loguje. Osoba z kontem dołącza swoim hasłem.
  „Wyślij ponownie” przy zaproszeniu w drodze. Bez BREVO_API_KEY – link do skopiowania jak wcześniej.
- Hasła: min. 12 znaków, max 72 bajty, odrzucane hasła z wycieków (HIBP, k-anonimowość), pole „Pokaż”.
- Szczegóły i ustawienia: docs/supabase-szablony-email.md. Testy: Vitest (auth, mail, hasła), E2E z atrapą Brevo.
- Olek Masłowski (olek.maslowski101@gmail.com) jest administratorem Ostoi na Supabase; konto założone przed zmianą –
  hasło ustawia przez „Nie pamiętam hasła”.

### Przegląd bezpieczeństwa i test penetracyjny (18.10.2026)
- Test penetracyjny lokalnej kopii: sweep RLS/IDOR `tests/security/rls_sweep.sql` + próby HTTP na uruchomionej aplikacji.
- Znalezione i naprawione (migracja `20261018000100_column_privileges`, test `14_column_privileges`):
  właściciel mógł sam ustawić verified_at/rating/reviews_count; ekipa mogła zmienić offer_id, zgody rodziny,
  token i telefon rodziny w orders. Uprawnienia UPDATE zwężone do kolumn, które zapisuje panel.
- Wytrzymało: izolacja między zakładami (RLS), anon bez dostępu do tabel, bramki /panel i /admin, CSRF (Server
  Actions + /api/bledy), nagłówki/CSP z nonce, fałszywe tokeny rodziny, odbicie XSS.
- Dokument „Ostoja – ochrona danych, szyfrowanie i testy penetracyjne” (architektura, szyfrowanie, wyniki, plan).
- **Do zrobienia przez właściciela:** wgrać migrację 20261018000100 na projekcie Supabase (wdrożenie na żywy projekt
  zostało zablokowane jako zmiana produkcyjna); uruchomić uzupelnienie-2026-10-16.sql (pg_net ze schematu public);
  w Supabase Auth włączyć ochronę przed hasłami z wycieków i Minimum password length = 12.

### Oceny, magazyn, faktury, wniosek Z-12, opieka nad grobem (1.11.2026)
| Obszar | Pliki | Stan |
| --- | --- | --- |
| Oceny od rodzin | migracja 20261101000100, src/components/review-form.tsx, /r/[token]#ocena, /panel/profil, /admin/oceny | ocena 1–5 z linku rodziny po ceremonii/pochówku (bez konta), średnia i liczba w funeral_homes liczone triggerem, komentarz tylko dla zakładu i Ostoi, ukrywanie z powodem (dziennik), opis w regulaminie (Omnibus) |
| Magazyn trumien i urn | migracja 20261101000200, src/lib/stock.ts, /panel/magazyn, karta zlecenia | stany, minimum i „Do zamówienia”, dostawa, korekta z powodem, wydanie do zlecenia (cena kopiowana), zwrot, historia ruchów, podstawowy asortyment (ceny przykładowe) |
| Faktury | migracja 20261101000300, src/lib/crypto.ts, src/lib/invoicing/, /api/faktury, profil, karta zlecenia | Fakturownia: klucz API szyfrowany AES-256-GCM (INTEGRATIONS_KEY, aad = zakład), kolumny z kluczem nie odczyta rola authenticated; faktura po oznaczeniu umowy (kolejka, claim z blokadą, wywołanie API poza transakcją, 5 prób), KSeF wysyła program (B2C opcjonalnie), numer KSeF dociągany; faktura ręczna z numerem KSeF; adres płacącego (zakład albo rodzina z linku), REGON i rachunek zakładu |
| Wniosek o zasiłek (Z-12) | migracja 20261101000400, src/lib/zus.ts, /panel/zlecenia/[id]/zasilek | treść wg § 4 ust. 2a rozporządzenia (Dz.U. 2025 poz. 1888), PESEL z sumą kontrolną, upoważnienie zakładu tylko za zgodą rodziny, faktura (numer KSeF + QR) w załącznikach, termin 12 miesięcy, lista braków, wydruk A4 |
| Opieka nad grobem | migracje 20261101000500 i 600, src/lib/grave.ts, /groby, /usluga/[token], /uslugi, /admin/uslugodawcy, docs/cmentarze-wyszukiwarki.md | baza cmentarzy (23 z wyszukiwarką) i parafii (podpowiedzi w klepsydrze i kalendarzu), konta usługodawców (zaproszenia jak w zakładach, logowanie → /uslugi), cennik: znicz 40 zł + znicze (od 10 zł), kwiaty 40 zł + kwiaty, sprzątanie 60 zł; zamówienie tylko, gdy da się dojść do grobu (wyszukiwarka + kwatera i numer albo GPS) i jest usługodawca; jednorazowo, co tydzień, co miesiąc, przed świętami; płatność testowa (GRAVE_PAYMENTS=test), e-mail z linkiem; wizyta zamykana zdjęciem (zmniejszane w przeglądarce, sprawdzana sygnatura pliku), następna wizyta planuje się sama |

Testy: `npm run test:db` 19/19, `npm test` 85, `npm run e2e` 58/58 (390 i 1280 px). Zrzuty 50–63 w docs/zrzuty/.
Poprawione testy zależne od daty (1. dzień miesiąca): 07_admin.sql i admin.spec.ts.

**Wdrożone 1.11.2026:** właściciel uruchomił scripts/supabase/wdrozenie-2026-11-01.sql w SQL Editor (migracje 20261018000100 i
20261101000100–600 + harmonogram ostoja-faktury co 5 minut) i ustawił w Vercel INTEGRATIONS_KEY oraz GRAVE_PAYMENTS=test (Sensitive).
Przed prawdziwymi płatnościami: umowa z Przelewy24 albo Stripe, regulamin usługi (rezygnacja, zwroty), rozliczenia z usługodawcami.
Do decyzji: oficjalny PDF Z-12 z 2026 r. (wypełnianie pól formularza), kolejne programy do faktur (inFakt, wFirma, iFirma),
zdjęcia w Supabase Storage zamiast w bazie, retencja nieopłaconych zamówień i zamówień w wnioskach RODO.

### Identyfikacja, administracja, panel „bliscy”, strona dla bliskich, Ostatnia Wola (14.12.2026)
| Obszar | Pliki | Stan |
| --- | --- | --- |
| Identyfikacja | src/app/globals.css, scripts/brand/, public/brand/, docs/identyfikacja-wizualna.md | paleta „szałwia i len”: szałwia #A9B686 (pasek telefonu, pasy kontaktu, ikony), len #F9F7F2 (tło strony dla bliskich), więcej szałwii; znak „O i droga” zamiast bramy (wszystkie pliki logo, ikony aplikacji, obraz do udostępnień); szałwia nigdy jako kolor tekstu (kontrast 2,2:1) |
| Logowanie | /logowanie, /logowanie/testowe | bez proponowanych kont testowych na stronie logowania; konta testowe jednym kliknięciem tylko pod /logowanie/testowe i tylko gdy DEMO_MODE=true (inaczej 404) |
| Administracja | src/lib/admin-path.ts, src/middleware.ts, /admin/zaklady/[id]/edycja, migracja 20261214000100 | panel pod adresem z ADMIN_PATH (np. /zaplecze-…); gdy ustawiony, /admin zwraca 404; edycja danych zakładu (nazwa, NIP, miasto, adres, telefon, e-mail, zasięg, położenie) z wpisem w dzienniku; **naprawa: karta zakładu na Supabase zwracała błąd** („structure of query does not match function result type” – auth.users.email to varchar(255), funkcja admin_home_people oczekiwała text) – stąd „nie mogę wejść w edycję”; opis „Czym jest odwołanie?” w /admin/odwolania |
| Panel | src/app/panel/ | „bliscy” zamiast „rodzina” w interfejsie (teksty w bazie bez zmian); w zapytaniach przyjętych nazwisko zmarłej osoby (albo kontaktu), forma, ceremonia, status i wycena; w nowych zapytaniach nazwisko dopiero po przyjęciu (zasada prywatności) |
| Strona dla bliskich | src/components/site.tsx, src/app/page.tsx, /misja | układ wzorowany na stronach Grupy Klepsydra (styks.com.pl, zielenbielsko.pl, gloria.wroc.pl, eklepsydra.pl): pasek z telefonem 24 h, menu w „pigułce” z Opieką nad grobem i Ostatnią Wolą, kafelki „W czym możemy pomóc”, pas „Porozmawiaj z opiekunem”, „Krok po kroku”, „Pytania”; stopka: Misja zamiast Zasad, nowa strona /misja |
| Ostatnia Wola | migracja 20261214000200, src/lib/last-wish.ts, /ostatnia-wola, /ostatnia-wola/[token], /ostatnia-wola/wglad/[token] | plan pożegnania za życia bez konta: forma pochówku, ceremonia, trumna lub urna, miejsce spoczynku, ubiór, muzyka (3 utwory i moment), kwiaty, przemówienia, pożegnanie, inne życzenia; prywatny link autora e-mailem (w bazie tylko skrót SHA-256), do 5 zaufanych osób z linkiem tylko do odczytu (e-mail, odebranie dostępu), nowy link na e-mail (stary przestaje działać), usunięcie planu, druk; zgoda (z art. 9 RODO dla wyznania), opis w /prywatnosc; z planu przycisk „Zorganizuj pogrzeb według planu” (kreator z formą i ceremonią) |

Testy: `npm run test:db` 21/21, `npm test` 97, `npm run e2e` 62/62 (390 i 1280 px). Zrzuty 70–72 (Ostatnia Wola) i odświeżone pozostałe w docs/zrzuty/.
E2E: logowanie kontami testowymi przez /logowanie/testowe, panel administratora pod ADMIN_PATH=/zaplecze-test01 (playwright.config.ts).

**Do zrobienia przez właściciela (wdrożenie 14.12.2026):**
1. Supabase → SQL Editor: uruchomić scripts/supabase/wdrozenie-2026-12-14.sql (migracje 20261214000100 i 200 w jednej transakcji;
   zapytanie sprawdzające na końcu pliku). Bez tego karta zakładu w administracji nadal zwraca błąd, a Ostatnia Wola nie działa.
2. Vercel → Environment Variables: ADMIN_PATH = własny, trudny do zgadnięcia adres, np. /zaplecze-7k2m9q (małe litery, cyfry
   i myślniki, 6–63 znaki), Production i Preview, potem redeploy. Do tego czasu panel administratora działa pod /admin.
   Administratorzy po zalogowaniu trafiają pod ten adres sami; zakładka w przeglądarce do /admin przestanie działać.
3. Scalić gałąź claude/brave-brown-3i2yif do main (Vercel wdraża main).

### Decyzje i znane ograniczenia
- Komunikaty po akcjach: w adresie tylko kod (`?ok=umowa-podpisana`), teksty w src/lib/messages.ts.
- Bez `loading.tsx`: w Next.js 15.5 granica ładowania gubi przekierowanie po akcji serwerowej (wykryte w E2E).
- Adres panelu administratora (ADMIN_PATH) to dodatkowa warstwa, nie zabezpieczenie – dostęp nadal wymaga konta administratora.
- Ostatnia Wola bez kont (jak link dla bliskich): uprawnienie = token z linku. Plan nie trafia do zakładów; zaufana osoba widzi
  plan od razu (bez potwierdzania śmierci autora). Prośbę o nowy link może wysłać każdy, kto zna e-mail autora – link trafia
  tylko na ten e-mail, a poprzedni przestaje działać (limit 5 na godzinę z jednego adresu IP).
- Dokumenty PDF przez druk w przeglądarce zamiast @react-pdf/renderer.
- Funkcje bazy zwracające sekrety (kod SMS, e-mail z zaproszenia) wywołuje tylko serwer (`asServer`, rola service_role);
  test 09_hardening pilnuje, by rola anon miała dostęp tylko do funkcji strony dla rodzin.
- Harmonogram (pg_cron na Supabase): wysyłka powiadomień co minutę i retencja danych codziennie –
  scripts/supabase/harmonogram-powiadomien.sql.

## Następne kroki (w tej kolejności)
1. Wersja testowa – stan:
   - Supabase (projekt iarvcirfxjlyxpicnxyr, Frankfurt): migracje do 1200 (klepsydry) wgrane konektorem, z wyjątkiem dwóch funkcji
     z „delete” (purge_old_data w nowej wersji, admin_subject_erase) – **do uruchomienia przez właściciela:
     scripts/supabase/uzupelnienie-2026-10-16.sql w SQL Editor** (przenosi też pg_net do schematu extensions).
     Do tego czasu przycisk „Usuń dane z zapytań” w /admin/rodo zwraca błąd, a retencja nie czyści błędów aplikacji.
     Konektor Supabase anuluje migracje z instrukcją delete/drop – takie zmiany zawsze przez SQL Editor.
   - Doradca bezpieczeństwa: uwagi zamierzone (funkcje rodzin dla anon, funkcje panelu/administracji dla authenticated –
     każda sprawdza auth.uid() lub assert_platform_admin) i „RLS bez polityk” dla tabel dostępnych tylko przez funkcje.
   - Vercel: projekt „ostoja” (zespół ostoja, fra1), połączony z GitHubem, wdraża się po każdym pushu na main.
     Adres: https://ostoja.org (www przekierowuje na adres główny; https://ostoja-cyan.vercel.app nadal działa).
     APP_URL i VAPID_SUBJECT = https://ostoja.org. Zmienne ustawione; DATABASE_URL i SUPABASE_SERVICE_ROLE_KEY jako Sensitive.
   - Domena ostoja.org: rejestr i DNS w Cloudflare (Cloudflare Registrar nie pozwala zmienić serwerów nazw), rekordy wpisuje
     właściciel, wszystkie bez proxy: A @ 76.76.21.21, CNAME www cname.vercel-dns.com, Brevo (brevo-code, DKIM brevo1/brevo2,
     DMARC p=none z raportami do Brevo, CNAME r i img). Wszystkie sprawdzone 17.10.2026. Poradnik: dokument
     „Ostoja – serwer pocztowy dla logowania”.
   - Harmonogram w Supabase (pg_cron + pg_net, sekret w Vault): ostoja-expire-offers, ostoja-powiadomienia (co minutę),
     ostoja-retencja (codziennie 3:15 UTC).
   - Do zrobienia przez właściciela (docs/supabase-szablony-email.md): wyłączyć rejestrację, Site URL i Redirect URLs,
     szablon Magic Link, **własny SMTP** (wbudowana poczta Supabase wysyła tylko do członków zespołu projektu).
     Kolejność: „Authenticate this email domain” w Brevo → nadawca logowanie@ostoja.org → klucz SMTP → SMTP w Supabase
     (smtp-relay.brevo.com:587) → Site URL https://ostoja.org, Redirect URLs https://ostoja.org/** i https://ostoja-cyan.vercel.app/**.
     W Brevo wyłączyć śledzenie kliknięć w e-mailach transakcyjnych (link logowania nie powinien przechodzić przez przekierowanie).
   - 17.10.2026: SMTP Brevo i ustawienia Auth zrobione przez właściciela. Test na produkcji przeszedł: zaproszenie
     (Dom Pogrzebowy Cisza, rola biuro) → konto przez Admin API → e-mail „Link do panelu Ostoi” w Gmailu w Odebranych,
     SPF/DKIM/DMARC = pass → logowanie do panelu. Do poprawy: Brevo nadal dokleja piksel otwarć i przekierowanie kliknięć
     (sendibt2.com) – wyłączyć śledzenie w Brevo (per wiadomość API Brevo tego nie pozwala).
   - **Do zrobienia przez właściciela:** BREVO_API_KEY w Vercel (Sensitive, Production i Preview) i redeploy;
     Supabase → Authentication → Email → Minimum password length = 12. MAIL_FROM=logowanie@ostoja.org już ustawione.
2. Przejść scenariusze z arkusza z 1–2 zakładami; uwagi do zakładki Spotkania, błędy do zakładki Błędy.
   Nowe scenariusze do arkusza: wstrzymanie i odwołanie, wniosek RODO, podgląd błędów, klepsydra (edycja, druk, publikacja,
   udostępnienie). Zapytać zakłady: czy dodać zdjęcie zmarłego na klepsydrze (wymaga przechowywania plików i zgody rodziny).
3. Przegląd prawny: docs/prawne/Ostoja-RODO-i-bezpieczenstwo-szkic.docx (z rozdziałem 10), /prywatnosc, /regulamin,
   /regulamin-partnera (mediatorzy do wskazania); umowy DPA z dostawcami.
4. Do dopracowania: e-mail do zakładu przy wstrzymaniu (trwały nośnik), alerty o nowych błędach, kopie zapasowe (Supabase Pro),
   test penetracyjny przed produkcją.
5. Produkcja: DEMO_MODE=false, ALLOW_INDEXING=true, SMSAPI_TEST=false, plany Supabase Pro i Vercel Pro (Hobby nie pozwala
   na użytek komercyjny).
