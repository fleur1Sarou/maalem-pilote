-- ============================================================
-- Maalem — mise à jour n° 2 (à lancer UNE fois dans SQL Editor)
-- Ne supprime aucune donnée : comptes, demandes et messages sont conservés.
-- Ajoute : photo de profil, rayon d'intervention, statut « confirmé »,
-- attribution selon métier + disponibilité + distance, vérification d'identité par IA.
-- ============================================================

alter table profiles add column if not exists photo text;
alter table artisans add column if not exists radius_km int not null default 15;
alter table artisan_private add column if not exists kyc_session text;
alter table artisan_private add column if not exists kyc_status text;
alter table artisan_private add column if not exists kyc_result jsonb;

-- Nouveau statut « confirmed » : devis accepté par les deux parties, avant le déplacement
alter table requests drop constraint if exists requests_status_check;
alter table requests add constraint requests_status_check check (status in
  ('searching', 'assigned', 'quote', 'confirmed', 'enroute', 'arrived', 'working', 'done', 'closed', 'cancelled', 'refused'));

-- Distance en km entre deux points
create or replace function km_between(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 6371 * 2 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)));
$$;

-- Le créneau demandé tombe-t-il dans les disponibilités de l'artisan ?
-- Créneau = 'AAAA-MM-JJ|0' (matin), '|1' (après-midi), '|2' (soir) ou 'asap' (urgent)
create or replace function slot_fits(av jsonb, urgent boolean, slot text) returns boolean
language plpgsql immutable as $$
declare d date; p int; dow int;
begin
  if slot is null or slot = '' then return true; end if;
  if slot = 'asap' then return coalesce(urgent, true); end if;
  if slot !~ '^\d{4}-\d{2}-\d{2}\|[0-2]$' then return true; end if;
  d := split_part(slot, '|', 1)::date;
  p := split_part(slot, '|', 2)::int;
  dow := extract(isodow from d)::int - 1;
  if av is null then return true; end if;
  return coalesce((av -> dow ->> p)::int, 0) = 1;
end $$;

-- La demande correspond-elle à l'artisan connecté (métier, en ligne, distance, disponibilité) ?
create or replace function matches_me(rid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from requests r join artisans a on a.user_id = auth.uid()
    where r.id = rid and a.status = 'approved' and r.category = any (a.trades)
      and (r.target_id = a.user_id or (r.target_id is null and a.online
        and (a.lat is null or r.lat is null or km_between(a.lat, a.lng, r.lat, r.lng) <= a.radius_km)
        and slot_fits(a.avail, a.urgent, r.slot))));
$$;
grant execute on function matches_me(text), km_between(double precision, double precision, double precision, double precision), slot_fits(jsonb, boolean, text) to authenticated;

-- Les artisans ne voient que les demandes qui leur correspondent
drop policy if exists p_requests_select on requests;
create policy p_requests_select on requests for select using (
  client_id = auth.uid() or artisan_id = auth.uid() or is_admin()
  or (status = 'searching' and matches_me(id) and not (auth.uid() = any (declined))));

drop policy if exists p_profiles_select on profiles;
create policy p_profiles_select on profiles for select using (
  id = auth.uid() or is_admin()
  or exists (select 1 from artisans a where a.user_id = profiles.id and a.status = 'approved')
  or exists (select 1 from requests r where (r.client_id = auth.uid() and r.artisan_id = profiles.id)
                                       or (r.artisan_id = auth.uid() and r.client_id = profiles.id))
  or exists (select 1 from requests r where r.client_id = profiles.id and r.status = 'searching' and matches_me(r.id)));

-- Accepter une demande : seulement si elle correspond à l'artisan
create or replace function accept_request(rid text, dist double precision default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('maalem.rpc', '1', true);
  update requests set
    artisan_id = auth.uid(), status = 'assigned', status_at = now(), distance = dist,
    timeline = timeline || jsonb_build_array(jsonb_build_object('s', 'assigned', 'at', floor(extract(epoch from now()) * 1000)))
  where id = rid and status = 'searching' and artisan_id is null and matches_me(rid);
  if not found then raise exception 'already_taken'; end if;
  perform set_config('maalem.rpc', '', true);
end $$;

-- Le résultat de la vérification d'identité ne peut être écrit que par le serveur (fonctions kyc-start / kyc-check)
create or replace function guard_kyc() returns trigger language plpgsql as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    if new.kyc_session is not null or new.kyc_status is not null or new.kyc_result is not null then raise exception 'field_locked'; end if;
  elsif new.kyc_session is distinct from old.kyc_session or new.kyc_status is distinct from old.kyc_status or new.kyc_result is distinct from old.kyc_result then
    raise exception 'field_locked';
  end if;
  return new;
end $$;
drop trigger if exists t_guard_kyc on artisan_private;
create trigger t_guard_kyc before insert or update on artisan_private for each row execute function guard_kyc();
