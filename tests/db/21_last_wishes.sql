-- Planer „Ostatnia Wola”: plan po tokenie, zapis, zaufane osoby z linkiem tylko do odczytu, odebranie dostępu,
-- nowy link na e-mail, usunięcie planu; rola anon tylko czyta po tokenie.
begin;
create temp table t (k text primary key, v text);
grant all on t to anon, authenticated, service_role;

-- Bez pośrednictwa serwera nie da się utworzyć ani zmienić planu; tabele niedostępne dla API.
set local role anon;
do $$ begin
  begin
    perform create_last_wish('{"author_name":"Jan Testowy","author_email":"jan@example.test","consent":true}');
    raise exception 'FAIL: anon tworzy plan bezpośrednio';
  exception when insufficient_privilege then null;
  end;
  begin
    perform update_last_wish('x', '{}');
    raise exception 'FAIL: anon zmienia plan bezpośrednio';
  exception when insufficient_privilege then null;
  end;
  begin
    perform count(*) from last_wishes;
    raise exception 'FAIL: anon czyta tabelę planów';
  exception when insufficient_privilege then null;
  end;
  assert last_wish_by_token('nieistniejacy') is null, 'plan dla złego tokenu';
end $$;

reset role;
set local role authenticated;
do $$ begin
  begin
    perform count(*) from last_wish_contacts;
    raise exception 'FAIL: zalogowany czyta zaufane osoby';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Serwer: nowy plan wymaga imienia, e-maila i zgody.
reset role;
set local role service_role;
do $$
declare v_token text;
begin
  begin
    perform create_last_wish('{"author_name":"Jan Testowy","author_email":"jan@example.test"}');
    raise exception 'FAIL: plan bez zgody';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm = 'Potrzebujemy Twojej zgody, żeby zapisać plan.', sqlerrm;
  end;
  begin
    perform create_last_wish('{"author_name":"Jan Testowy","author_email":"jan","consent":true}');
    raise exception 'FAIL: plan ze złym e-mailem';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;

  v_token := create_last_wish('{"author_name":" Jan Testowy ","author_email":"Jan@Example.test","consent":true}');
  assert v_token ~ '^[a-f0-9]{48}$', 'token: 48 znaków hex';
  assert not exists (select 1 from last_wishes where edit_token_hash = v_token), 'token w bazie jawnym tekstem';
  insert into t values ('edit', v_token);
end $$;

-- Zapis: forma, ceremonia, trumna, muzyka, pożegnanie. Pusty tekst czyści pole, brak pola – bez zmian.
do $$
declare
  v_token text := (select v from t where k = 'edit');
  p jsonb;
begin
  perform update_last_wish(v_token, '{"burial":"kremacja","ceremony":"swiecka","coffin":"urna_ekologiczna",
    "resting_place":"Grób rodzinny na Starym Cmentarzu w Łodzi","clothing":"Szary garnitur",
    "music":[{"title":"Ave Maria","artist":"Schubert","moment":"ceremonia"},{"title":"Wish You Were Here","artist":"","moment":"pozegnanie"}],
    "farewell":"Dziękuję Wam za wszystko.","other_wishes":"Zamiast kwiatów – zbiórka na hospicjum."}');
  p := last_wish_by_token(v_token);
  assert p->>'author_name' = 'Jan Testowy', 'imię bez spacji';
  assert p->>'author_email' = 'jan@example.test', 'e-mail małymi literami';
  assert p->>'burial' = 'kremacja' and p->>'ceremony' = 'swiecka' and p->>'coffin' = 'urna_ekologiczna', 'wybory';
  assert jsonb_array_length(p->'music') = 2 and p->'music'->0->>'title' = 'Ave Maria', 'muzyka';
  assert p->>'farewell' = 'Dziękuję Wam za wszystko.', 'pożegnanie';

  perform update_last_wish(v_token, '{"clothing":"","farewell":"Kocham Was."}');
  p := last_wish_by_token(v_token);
  assert p->>'clothing' is null, 'pusty tekst nie czyści pola';
  assert p->>'farewell' = 'Kocham Was.', 'pożegnanie bez zmiany';
  assert p->>'burial' = 'kremacja', 'pole spoza zapisu zmienione';

  begin
    perform update_last_wish(v_token, '{"music":[{"title":"","moment":"ceremonia"}]}');
    raise exception 'FAIL: utwór bez tytułu';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin
    perform update_last_wish(v_token, '{"music":[{"title":"A","moment":"x"}]}');
    raise exception 'FAIL: nieznany moment';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  begin
    perform update_last_wish(v_token, '{"coffin":"zlota"}');
    raise exception 'FAIL: nieznany rodzaj trumny';
  exception when check_violation then null;
  end;
  begin
    perform update_last_wish('zly-token', '{"farewell":"x"}');
    raise exception 'FAIL: zapis złym tokenem';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm = 'Nie znaleziono planu. Sprawdź link albo poproś o nowy.', sqlerrm;
  end;
end $$;

-- Zaufane osoby: link tylko do odczytu, bez e-maila autora i bez innych osób; najwyżej 5; odebranie dostępu.
do $$
declare
  v_token text := (select v from t where k = 'edit');
  v_view text;
  v_other text;
  p jsonb;
begin
  v_view := add_last_wish_contact(v_token, '{"name":"Anna Testowa","email":"anna@example.test","relation":"córka"}');
  assert v_view ~ '^[a-f0-9]{48}$', 'link zaufanej osoby';
  v_other := add_last_wish_contact(v_token, '{"name":"Piotr Testowy","email":"piotr@example.test"}');
  insert into t values ('view', v_view), ('other', v_other);
  begin
    perform add_last_wish_contact(v_token, '{"name":"Anna","email":"ANNA@example.test"}');
    raise exception 'FAIL: ta sama osoba dwa razy';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm = 'Ta osoba ma już dostęp do planu.', sqlerrm;
  end;
  perform add_last_wish_contact(v_token, '{"name":"Osoba Trzy","email":"o3@example.test"}');
  perform add_last_wish_contact(v_token, '{"name":"Osoba Cztery","email":"o4@example.test"}');
  perform add_last_wish_contact(v_token, '{"name":"Osoba Pięć","email":"o5@example.test"}');
  begin
    perform add_last_wish_contact(v_token, '{"name":"Osoba Sześć","email":"o6@example.test"}');
    raise exception 'FAIL: szósta zaufana osoba';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
    assert sqlerrm = 'Możesz dodać najwyżej 5 zaufanych osób.', sqlerrm;
  end;
  p := last_wish_by_token(v_token);
  assert jsonb_array_length(p->'contacts') = 5, 'autor widzi zaufane osoby';
  assert p->'contacts'->0->>'view_token' = v_view, 'autor widzi link zaufanej osoby';
end $$;

set local role anon;
do $$
declare p jsonb := last_wish_view((select v from t where k = 'view'));
begin
  assert p->>'author_name' = 'Jan Testowy' and p->>'contact_name' = 'Anna Testowa', 'wgląd: kto i dla kogo';
  assert p->>'farewell' = 'Kocham Was.', 'wgląd: treść planu';
  assert not p ? 'author_email' and not p ? 'contacts', 'wgląd ujawnia e-mail autora albo inne osoby';
  assert last_wish_by_token((select v from t where k = 'view')) is null, 'link do odczytu daje edycję';
end $$;

reset role;
set local role service_role;
do $$
declare v_token text := (select v from t where k = 'edit');
begin
  perform revoke_last_wish_contact(v_token, (select id from last_wish_contacts where view_token = (select v from t where k = 'other')));
  assert last_wish_view((select v from t where k = 'other')) is null, 'odebrany dostęp działa dalej';
  assert last_wish_view((select v from t where k = 'view')) is not null, 'odebrano dostęp innej osobie';
  assert jsonb_array_length(last_wish_by_token(v_token)->'contacts') = 4, 'odwołana osoba na liście';
  begin
    perform revoke_last_wish_contact('zly-token', (select id from last_wish_contacts where view_token = (select v from t where k = 'view')));
    raise exception 'FAIL: odebranie dostępu cudzym tokenem';
  exception when raise_exception then if sqlerrm like 'FAIL%' then raise; end if; end;
  -- Po odebraniu dostępu można zaprosić tę osobę ponownie (nowy link).
  assert add_last_wish_contact(v_token, '{"name":"Piotr Testowy","email":"piotr@example.test"}') <> (select v from t where k = 'other'), 'nowy link';
end $$;

-- Zgubiony link: nowy token, stary przestaje działać; nieznany e-mail – nic.
do $$
declare
  v_old text := (select v from t where k = 'edit');
  v_new text;
begin
  assert (select count(*) from renew_last_wish_links('nikt@example.test')) = 0, 'link dla nieznanego e-maila';
  select token into v_new from renew_last_wish_links('JAN@example.test');
  assert v_new ~ '^[a-f0-9]{48}$' and v_new <> v_old, 'nowy link';
  assert last_wish_by_token(v_old) is null, 'stary link działa';
  assert last_wish_by_token(v_new)->>'farewell' = 'Kocham Was.', 'nowy link bez planu';
  update t set v = v_new where k = 'edit';
end $$;

-- Usunięcie planu: znikają też linki zaufanych osób.
do $$
declare v_token text := (select v from t where k = 'edit');
begin
  perform delete_last_wish(v_token);
  assert last_wish_by_token(v_token) is null, 'plan po usunięciu';
  assert last_wish_view((select v from t where k = 'view')) is null, 'wgląd po usunięciu planu';
  assert not exists (select 1 from last_wish_contacts where view_token = (select v from t where k = 'view')), 'zaufane osoby po usunięciu';
end $$;
rollback;
