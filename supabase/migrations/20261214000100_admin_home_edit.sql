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
