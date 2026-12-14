# Ostoja

Platforma łącząca rodziny organizujące pogrzeb z zakładami pogrzebowymi: panel partnera i strona dla rodzin.
Stan prac: [docs/STAN.md](docs/STAN.md). Zasady dla Claude Code: [CLAUDE.md](CLAUDE.md).

## Baza danych lokalnie

Wymagany PostgreSQL 16 (z rozszerzeniami btree_gist i pgcrypto, są w standardowej instalacji).

```bash
# Ubuntu/Debian: sudo apt install postgresql-16   |   macOS: brew install postgresql@16
initdb -D .pgdata -U postgres --auth=trust -E UTF8
pg_ctl -D .pgdata -o "-p 54322" -l .pgdata/log start

./scripts/db-reset.sh     # baza "ostoja": nakładka auth + migracje + dane testowe
./tests/db/run.sh         # testy bazy na osobnej bazie "ostoja_test"
```

Z Dockerem i Supabase CLI: `npx supabase start`, a migracje i seed z `supabase/` wczytają się automatycznie
(plik `supabase/local/00_supabase_shim.sql` jest wtedy niepotrzebny).

## Aplikacja

```bash
npm install
cp .env.example .env.local     # ustaw SESSION_SECRET: openssl rand -hex 32
npm run dev                    # http://localhost:3000
```

| Adres | Co to jest |
| --- | --- |
| `/` | strona dla rodzin |
| `/zapytanie` → `/oferty` → `/oferty/kontakt` | kreator 4 pytań, porównanie cen, prośba o kontakt |
| `/r/demo-rodzina-mazur-0000000000000000000000000000` | link dla rodziny (bez logowania) |
| `/pamiec/halina-nowak` | strona pamięci |
| `/groby` | opieka nad grobem (zamówienie bez konta) |
| `/ostatnia-wola` | planer „Ostatnia Wola” – plan pożegnania za życia, zaufane osoby |
| `/misja` | misja Ostoi |
| `/logowanie` | panel zakładu – e-mail i hasło |
| `/logowanie/testowe` | konta testowe jednym kliknięciem (tylko DEMO_MODE=true, bez linku ze strony logowania) |
| `/admin` (albo adres z `ADMIN_PATH`) | panel administratora Ostoi; gdy `ADMIN_PATH` jest ustawiony, `/admin` zwraca 404 |
| `/styleguide` | system wizualny |

## Testy

```bash
npm test             # Vitest – logika TS
npm run test:db      # SQL – RLS, przepływ zapytania, kalendarz, link rodziny
npm run build && npm run e2e   # Playwright – pełny przepływ, zrzuty 390 i 1280 px do docs/zrzuty/
```

E2E resetuje bazę `ostoja` (`./scripts/db-reset.sh`) i uruchamia aplikację na porcie 3100.

## Na projekt Supabase

```bash
npx supabase link --project-ref <ref>
npx supabase db push        # tylko migracje, bez seeda
```

Nigdy nie wykonuj `supabase/local/00_supabase_shim.sql` na projekcie Supabase.

Wszystkie dane w `supabase/seed.sql` są fikcyjne.
