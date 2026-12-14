-- Edycja danych zakładu partnerskiego przez administratora Ostoi (admin_home_detail, admin_update_home).
begin;

set local role authenticated;

-- Właścicielka zakładu nie edytuje przez funkcje administratora.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$ begin
  begin
    perform admin_home_detail('00000000-0000-4000-a000-000000000001');
    raise exception 'FAIL: zakład czyta dane do edycji';
  exception when insufficient_privilege then null;
  end;
  begin
    perform admin_update_home('00000000-0000-4000-a000-000000000001', '{"name":"Przejęty"}');
    raise exception 'FAIL: zakład edytuje przez funkcję administratora';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Administratorka.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000009","role":"authenticated"}', true);
do $$
declare d jsonb;
begin
  d := admin_home_detail('00000000-0000-4000-a000-000000000001');
  assert d->>'name' = 'Dom Pogrzebowy Cisza', 'nazwa w danych do edycji';
  assert d ? 'service_radius_km' and d ? 'lat' and d ? 'city_slug', 'brak pól do edycji';
  assert admin_home_detail('00000000-0000-4000-a000-0000000000ff') is null, 'nieistniejący zakład';

  perform admin_update_home('00000000-0000-4000-a000-000000000001', jsonb_build_object(
    'name', '  Dom Pogrzebowy Cisza i Syn ', 'nip', '111-111-11-11', 'city_slug', d->>'city_slug',
    'address', 'ul. Spokojna 2, 90-002 Łódź', 'phone', '+48 600 000 099', 'email', ' Biuro@Cisza.TEST ',
    'description', '', 'service_radius_km', '40', 'has_farewell_hall', true, 'lat', '', 'lng', ''));
  d := admin_home_detail('00000000-0000-4000-a000-000000000001');
  assert d->>'name' = 'Dom Pogrzebowy Cisza i Syn', 'nazwa nie zapisana: ' || (d->>'name');
  assert d->>'email' = 'biuro@cisza.test', 'e-mail nieznormalizowany';
  assert d->>'phone' = '+48 600 000 099', 'telefon';
  assert (d->>'service_radius_km')::int = 40, 'zasięg';
  assert (d->>'has_farewell_hall')::boolean, 'sala pożegnań';
  assert d->>'description' is null, 'pusty opis = null';
  assert (d->>'lat')::float = (select lat from cities where slug = d->>'city_slug'), 'bez współrzędnych – środek miasta';

  begin
    perform admin_update_home('00000000-0000-4000-a000-000000000001', jsonb_set(admin_home_detail('00000000-0000-4000-a000-000000000001'), '{nip}', '"123"'));
    raise exception 'FAIL: przyjęto zły NIP';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm = 'NIP ma 10 cyfr', sqlerrm;
  end;
  begin
    perform admin_update_home('00000000-0000-4000-a000-000000000001',
      jsonb_set(admin_home_detail('00000000-0000-4000-a000-000000000001'), '{nip}', '"7270000002"'));
    raise exception 'FAIL: przyjęto NIP innego zakładu';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm like 'Zakład z tym NIP-em%', sqlerrm;
  end;
  begin
    perform admin_update_home('00000000-0000-4000-a000-000000000001', jsonb_set(admin_home_detail('00000000-0000-4000-a000-000000000001'), '{city_slug}', '"atlantyda"'));
    raise exception 'FAIL: nieznane miasto';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform admin_update_home('00000000-0000-4000-a000-0000000000ff', admin_home_detail('00000000-0000-4000-a000-000000000001'));
    raise exception 'FAIL: edycja nieistniejącego zakładu';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
end $$;

-- Dziennik działań i weryfikacja bez zmian.
reset role;
do $$ begin
  assert exists (select 1 from admin_audit where action = 'edycja zakładu' and target = '00000000-0000-4000-a000-000000000001'), 'brak wpisu w dzienniku';
  assert (select verified_at from funeral_homes where id = '00000000-0000-4000-a000-000000000001') is not null, 'edycja zdjęła weryfikację';
end $$;

-- Rola anon nie ma dostępu.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  begin
    perform admin_home_detail('00000000-0000-4000-a000-000000000001');
    raise exception 'FAIL: anon';
  exception when insufficient_privilege then null;
  end;
end $$;

rollback;
