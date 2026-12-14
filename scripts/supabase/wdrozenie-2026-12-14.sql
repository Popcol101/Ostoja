-- Wdrożenie z 14.12.2026 na projekcie Supabase: edycja danych zakładu w panelu administratora (z naprawą karty zakładu)
-- i planer „Ostatnia Wola”.
-- Uruchom RAZ w Supabase → SQL Editor → New query: wklej cały plik i kliknij Run.
-- Całość jest w jednej transakcji: albo wszystko się uda, albo nic się nie zmieni.
-- Przez SQL Editor, bo konektor Supabase anuluje migracje z instrukcją delete (funkcja delete_last_wish).

begin;

-- ===================== 20261214000100_admin_home_edit.sql =====================
-- Karta zakładu partnerskiego w panelu administratora.
-- 1) Naprawa: na Supabase auth.users.email to varchar(255), a admin_home_people (plpgsql, returns table … email text)
--    wymaga dokładnie typu text – karta zakładu kończyła się błędem „structure of query does not match function
--    result type”. Lokalna nakładka miała text, więc testy tego nie widziały (teraz ma varchar(255) jak Supabase).
-- 2) Edycja danych zakładu przez administratora Ostoi (do tej pory można było tylko dodać zakład).
--    Weryfikacja, oceny i członkowie zostają bez zmian; zmiana trafia do dziennika admin_audit.

create or replace function public.admin_home_people(p_home uuid)
returns table (kind text, name text, email text, role member_role, since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform assert_platform_admin();
  return query
    select 'osoba'::text, m.display_name::text, u.email::text, m.role, null::timestamptz
    from memberships m join auth.users u on u.id = m.user_id where m.home_id = p_home
    union all
    select 'zaproszenie'::text, i.display_name::text, i.email::text, i.role, i.expires_at
    from invitations i where i.home_id = p_home and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    order by 1, 4, 2;
end $$;
revoke all on function public.admin_home_people(uuid) from public;
grant execute on function public.admin_home_people(uuid) to authenticated;

create or replace function public.admin_home_detail(p_home uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  perform assert_platform_admin();
  select jsonb_build_object(
    'id', h.id, 'name', h.name, 'nip', h.nip, 'city_slug', h.city_slug, 'address', h.address,
    'phone', h.phone, 'email', h.email, 'description', h.description, 'lat', h.lat, 'lng', h.lng,
    'service_radius_km', h.service_radius_km, 'has_farewell_hall', h.has_farewell_hall)
  into v from funeral_homes h where h.id = p_home;
  return v;
end $$;
revoke all on function public.admin_home_detail(uuid) from public;
grant execute on function public.admin_home_detail(uuid) to authenticated;

create or replace function public.admin_update_home(p_home uuid, p jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare
  v_city cities%rowtype;
  v_nip text := regexp_replace(coalesce(p->>'nip', ''), '[^0-9]', '', 'g');
begin
  perform assert_platform_admin();
  if not exists (select 1 from funeral_homes where id = p_home) then
    raise exception 'Nie znaleziono zakładu' using errcode = 'P0001';
  end if;
  select * into v_city from cities where slug = p->>'city_slug';
  if not found then
    raise exception 'Nieznane miasto' using errcode = '22023';
  end if;
  if length(v_nip) <> 10 then
    raise exception 'NIP ma 10 cyfr' using errcode = 'P0001';
  end if;
  if exists (select 1 from funeral_homes where nip = v_nip and id <> p_home) then
    raise exception 'Zakład z tym NIP-em już jest w Ostoi' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p->>'name', ''))) < 3 then
    raise exception 'Podaj nazwę zakładu' using errcode = 'P0001';
  end if;

  update funeral_homes set
    name = trim(p->>'name'),
    nip = v_nip,
    city_slug = v_city.slug,
    address = trim(p->>'address'),
    phone = trim(p->>'phone'),
    email = lower(trim(p->>'email')),
    description = nullif(trim(coalesce(p->>'description', '')), ''),
    lat = coalesce(nullif(p->>'lat', '')::double precision, v_city.lat),
    lng = coalesce(nullif(p->>'lng', '')::double precision, v_city.lng),
    service_radius_km = coalesce(nullif(p->>'service_radius_km', '')::int, service_radius_km),
    has_farewell_hall = coalesce((p->>'has_farewell_hall')::boolean, false)
  where id = p_home;
  perform admin_log('edycja zakładu', p_home::text);
end $$;
revoke all on function public.admin_update_home(uuid, jsonb) from public;
grant execute on function public.admin_update_home(uuid, jsonb) to authenticated;

-- ===================== 20261214000200_last_wishes.sql =====================
-- Planer „Ostatnia Wola”: osoba za życia zapisuje, jak chce być pożegnana (forma pochówku, ceremonia, trumna lub urna,
-- muzyka, treść pożegnania), i udostępnia plan zaufanym osobom.
-- Zasady:
-- * Bez konta, jak link dla bliskich w zleceniu: autor dostaje prywatny link do edycji (/ostatnia-wola/<token>).
--   W bazie trzymamy tylko skrót SHA-256 tego tokenu. Zgubiony link: aplikacja wysyła nowy na e-mail autora,
--   poprzedni przestaje działać.
-- * Zaufana osoba dostaje osobny link tylko do odczytu (/ostatnia-wola/wglad/<token>). Autor widzi te linki u siebie,
--   żeby móc je wysłać SMS-em, i może w każdej chwili odebrać dostęp.
-- * Plan nie jest testamentem; nie zbieramy danych o zdrowiu ani przyczynie śmierci. Wybór ceremonii religijnej to dana
--   szczególnej kategorii (art. 9 RODO) – zapisujemy ją za wyraźną zgodą autora (consent_at).
-- * Tabele bez polityk RLS: dostęp tylko przez funkcje poniżej. Zmiany robi serwer aplikacji (service_role) po walidacji
--   i limicie prób; odczyt po tokenie – także rola anon.

create table public.last_wishes (
  id              uuid primary key default gen_random_uuid(),
  edit_token_hash text not null unique,
  author_name     text not null check (length(author_name) between 3 and 120),
  author_email    text not null check (author_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(author_email) <= 254),
  consent_at      timestamptz not null,
  burial          text check (burial in ('tradycyjny', 'kremacja', 'nie_wiem')),
  ceremony        text check (ceremony in ('religijna', 'swiecka', 'bez')),
  coffin          text check (coffin in ('sosnowa', 'debowa', 'ekologiczna', 'urna_prosta', 'urna_ekologiczna', 'obojetne')),
  coffin_notes    text check (length(coffin_notes) <= 500),
  resting_place   text check (length(resting_place) <= 500),
  clothing        text check (length(clothing) <= 500),
  music           jsonb not null default '[]' check (jsonb_typeof(music) = 'array' and jsonb_array_length(music) <= 5),
  flowers         text check (length(flowers) <= 1000),
  speeches        text check (length(speeches) <= 1000),
  farewell        text check (length(farewell) <= 4000),
  other_wishes    text check (length(other_wishes) <= 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index last_wishes_email_idx on public.last_wishes (lower(author_email));

create table public.last_wish_contacts (
  id         uuid primary key default gen_random_uuid(),
  wish_id    uuid not null references public.last_wishes (id) on delete cascade,
  name       text not null check (length(name) between 2 and 120),
  email      text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  relation   text check (length(relation) <= 60),
  view_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index last_wish_contacts_wish_idx on public.last_wish_contacts (wish_id);
create unique index last_wish_contacts_active_uniq on public.last_wish_contacts (wish_id, lower(email)) where revoked_at is null;

alter table public.last_wishes enable row level security;
alter table public.last_wish_contacts enable row level security;
revoke all on public.last_wishes, public.last_wish_contacts from anon, authenticated;

create or replace function public.last_wish_token_hash(p_token text) returns text
language sql immutable set search_path = public, extensions as $$
  select encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
$$;
revoke all on function public.last_wish_token_hash(text) from public;

-- Nowy plan. Zwraca token linku do edycji (tylko raz – w bazie zostaje skrót).
create or replace function public.create_last_wish(p jsonb) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_token text := encode(gen_random_bytes(24), 'hex');
begin
  if length(btrim(coalesce(p->>'author_name', ''))) < 3 then
    raise exception 'Podaj swoje imię i nazwisko.' using errcode = 'P0001';
  end if;
  if coalesce(p->>'author_email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Podaj poprawny e-mail' using errcode = 'P0001';
  end if;
  if coalesce((p->>'consent')::boolean, false) is not true then
    raise exception 'Potrzebujemy Twojej zgody, żeby zapisać plan.' using errcode = 'P0001';
  end if;
  insert into last_wishes (edit_token_hash, author_name, author_email, consent_at)
  values (last_wish_token_hash(v_token), btrim(p->>'author_name'), lower(btrim(p->>'author_email')), now());
  return v_token;
end $$;
revoke all on function public.create_last_wish(jsonb) from public;
grant execute on function public.create_last_wish(jsonb) to service_role;

-- Plan dla autora (link do edycji): wszystkie pola i zaufane osoby z linkami do odczytu.
create or replace function public.last_wish_by_token(p_token text) returns jsonb
language sql stable security definer set search_path = public, extensions as $$
  select jsonb_build_object(
    'author_name', w.author_name, 'author_email', w.author_email,
    'burial', w.burial, 'ceremony', w.ceremony, 'coffin', w.coffin, 'coffin_notes', w.coffin_notes,
    'resting_place', w.resting_place, 'clothing', w.clothing, 'music', w.music, 'flowers', w.flowers,
    'speeches', w.speeches, 'farewell', w.farewell, 'other_wishes', w.other_wishes,
    'created_at', w.created_at, 'updated_at', w.updated_at,
    'contacts', (select coalesce(jsonb_agg(jsonb_build_object(
                    'id', c.id, 'name', c.name, 'email', c.email, 'relation', c.relation,
                    'view_token', c.view_token, 'created_at', c.created_at) order by c.created_at), '[]')
                 from last_wish_contacts c where c.wish_id = w.id and c.revoked_at is null)
  )
  from last_wishes w
  where w.edit_token_hash = last_wish_token_hash(p_token)
$$;
revoke all on function public.last_wish_by_token(text) from public;
grant execute on function public.last_wish_by_token(text) to anon, service_role;

-- Zapis planu. Pola, których nie ma w p, zostają bez zmian; pusty tekst czyści pole.
create or replace function public.update_last_wish(p_token text, p jsonb) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_item jsonb;
begin
  select id into v_id from last_wishes where edit_token_hash = last_wish_token_hash(p_token) for update;
  if v_id is null then
    raise exception 'Nie znaleziono planu. Sprawdź link albo poproś o nowy.' using errcode = 'P0001';
  end if;
  if p ? 'music' then
    if jsonb_typeof(p->'music') <> 'array' or jsonb_array_length(p->'music') > 5 then
      raise exception 'Sprawdź listę utworów (najwyżej 5).' using errcode = 'P0001';
    end if;
    for v_item in select * from jsonb_array_elements(p->'music') loop
      if jsonb_typeof(v_item) <> 'object'
         or length(btrim(coalesce(v_item->>'title', ''))) not between 1 and 160
         or length(coalesce(v_item->>'artist', '')) > 160
         or coalesce(v_item->>'moment', '') not in ('wejscie', 'ceremonia', 'pozegnanie', 'wyjscie', 'stypa', 'dowolny') then
        raise exception 'Sprawdź listę utworów (najwyżej 5).' using errcode = 'P0001';
      end if;
    end loop;
  end if;
  update last_wishes set
    burial        = case when p ? 'burial' then nullif(p->>'burial', '') else burial end,
    ceremony      = case when p ? 'ceremony' then nullif(p->>'ceremony', '') else ceremony end,
    coffin        = case when p ? 'coffin' then nullif(p->>'coffin', '') else coffin end,
    coffin_notes  = case when p ? 'coffin_notes' then nullif(btrim(p->>'coffin_notes'), '') else coffin_notes end,
    resting_place = case when p ? 'resting_place' then nullif(btrim(p->>'resting_place'), '') else resting_place end,
    clothing      = case when p ? 'clothing' then nullif(btrim(p->>'clothing'), '') else clothing end,
    music         = case when p ? 'music' then p->'music' else music end,
    flowers       = case when p ? 'flowers' then nullif(btrim(p->>'flowers'), '') else flowers end,
    speeches      = case when p ? 'speeches' then nullif(btrim(p->>'speeches'), '') else speeches end,
    farewell      = case when p ? 'farewell' then nullif(btrim(p->>'farewell'), '') else farewell end,
    other_wishes  = case when p ? 'other_wishes' then nullif(btrim(p->>'other_wishes'), '') else other_wishes end,
    updated_at    = now()
  where id = v_id;
end $$;
revoke all on function public.update_last_wish(text, jsonb) from public;
grant execute on function public.update_last_wish(text, jsonb) to service_role;

-- Zaufana osoba: najwyżej 5 aktywnych na plan. Zwraca token linku do odczytu.
create or replace function public.add_last_wish_contact(p_token text, p jsonb) returns text
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  v_id uuid;
  v_view text;
begin
  select id into v_id from last_wishes where edit_token_hash = last_wish_token_hash(p_token) for update;
  if v_id is null then
    raise exception 'Nie znaleziono planu. Sprawdź link albo poproś o nowy.' using errcode = 'P0001';
  end if;
  if length(btrim(coalesce(p->>'name', ''))) < 2 then
    raise exception 'Podaj imię zaufanej osoby.' using errcode = 'P0001';
  end if;
  if coalesce(p->>'email', '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Podaj poprawny e-mail' using errcode = 'P0001';
  end if;
  if (select count(*) from last_wish_contacts where wish_id = v_id and revoked_at is null) >= 5 then
    raise exception 'Możesz dodać najwyżej 5 zaufanych osób.' using errcode = 'P0001';
  end if;
  if exists (select 1 from last_wish_contacts where wish_id = v_id and revoked_at is null and lower(email) = lower(btrim(p->>'email'))) then
    raise exception 'Ta osoba ma już dostęp do planu.' using errcode = 'P0001';
  end if;
  insert into last_wish_contacts (wish_id, name, email, relation)
  values (v_id, btrim(p->>'name'), lower(btrim(p->>'email')), nullif(btrim(coalesce(p->>'relation', '')), ''))
  returning view_token into v_view;
  return v_view;
end $$;
revoke all on function public.add_last_wish_contact(text, jsonb) from public;
grant execute on function public.add_last_wish_contact(text, jsonb) to service_role;

-- Odebranie dostępu: link zaufanej osoby przestaje działać.
create or replace function public.revoke_last_wish_contact(p_token text, p_contact uuid) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  update last_wish_contacts c set revoked_at = now()
  from last_wishes w
  where c.id = p_contact and c.wish_id = w.id and c.revoked_at is null
    and w.edit_token_hash = last_wish_token_hash(p_token);
  if not found then
    raise exception 'Nie znaleziono tej osoby w planie.' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.revoke_last_wish_contact(text, uuid) from public;
grant execute on function public.revoke_last_wish_contact(text, uuid) to service_role;

-- Usunięcie planu (prawo do usunięcia danych): znika plan i wszystkie linki zaufanych osób.
create or replace function public.delete_last_wish(p_token text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
begin
  delete from last_wishes where edit_token_hash = last_wish_token_hash(p_token);
  if not found then
    raise exception 'Nie znaleziono planu. Sprawdź link albo poproś o nowy.' using errcode = 'P0001';
  end if;
end $$;
revoke all on function public.delete_last_wish(text) from public;
grant execute on function public.delete_last_wish(text) to service_role;

-- Zgubiony link: nowe tokeny dla planów zapisanych pod tym e-mailem (poprzednie linki przestają działać).
-- Aplikacja wysyła je e-mailem na ten adres i nikomu nie mówi, czy plan istnieje.
create or replace function public.renew_last_wish_links(p_email text)
returns table (author_name text, token text)
language plpgsql volatile security definer set search_path = public, extensions as $$
declare
  r record;
  v_token text;
begin
  for r in select w.id, w.author_name from last_wishes w
           where lower(w.author_email) = lower(btrim(coalesce(p_email, '')))
           order by w.created_at limit 5 loop
    v_token := encode(gen_random_bytes(24), 'hex');
    update last_wishes set edit_token_hash = last_wish_token_hash(v_token) where id = r.id;
    author_name := r.author_name;
    token := v_token;
    return next;
  end loop;
end $$;
revoke all on function public.renew_last_wish_links(text) from public;
grant execute on function public.renew_last_wish_links(text) to service_role;

-- Wgląd zaufanej osoby: treść planu bez e-maila autora i bez innych zaufanych osób.
create or replace function public.last_wish_view(p_view_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'author_name', w.author_name, 'contact_name', c.name,
    'burial', w.burial, 'ceremony', w.ceremony, 'coffin', w.coffin, 'coffin_notes', w.coffin_notes,
    'resting_place', w.resting_place, 'clothing', w.clothing, 'music', w.music, 'flowers', w.flowers,
    'speeches', w.speeches, 'farewell', w.farewell, 'other_wishes', w.other_wishes, 'updated_at', w.updated_at
  )
  from last_wish_contacts c join last_wishes w on w.id = c.wish_id
  where c.view_token = p_view_token and c.revoked_at is null
$$;
revoke all on function public.last_wish_view(text) from public;
grant execute on function public.last_wish_view(text) to anon, service_role;

commit;

-- Sprawdzenie (uruchom osobno po wdrożeniu) – każdy wiersz powinien mieć „tak”:
-- select 'karta zakładu' as co, to_regprocedure('public.admin_home_detail(uuid)') is not null as tak
-- union all select 'edycja zakładu', to_regprocedure('public.admin_update_home(uuid,jsonb)') is not null
-- union all select 'Ostatnia Wola', to_regclass('public.last_wishes') is not null
-- union all select 'zaufane osoby', to_regclass('public.last_wish_contacts') is not null
-- union all select 'anon nie czyta planów', not has_table_privilege('anon', 'public.last_wishes', 'select')
-- union all select 'anon nie tworzy planów', not has_function_privilege('anon', 'public.create_last_wish(jsonb)', 'execute');
