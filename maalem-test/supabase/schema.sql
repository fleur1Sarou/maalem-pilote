-- ============================================================
-- Maalem — base de données pour le test avec de vrais utilisateurs
-- À coller en entier dans Supabase > SQL Editor > New query, puis « Run ».
-- La base démarre vide : aucun artisan, aucune demande.
-- ============================================================

-- Remise à zéro si vous relancez ce fichier (efface toutes les données du test)
drop table if exists ads, live_positions, reviews, messages, requests, services, artisan_private, artisans, profiles cascade;
drop function if exists is_admin, is_approved_artisan, phone_taken, accept_request, decline_request, public_stats, admin_delete_user, guard_profiles, guard_artisans, guard_requests cascade;

-- ---------- Profils : un par compte (connexion par code reçu par e-mail) ----------
create table profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  role text not null default 'client' check (role in ('client', 'artisan', 'admin')),
  email text,
  phone text not null,
  first_name text not null,
  last_name text,
  city text,
  quarter text,
  address text,
  hint text,
  lat double precision,
  lng double precision,
  terms_at timestamptz not null default now(),   -- acceptation des conditions et responsabilités
  created_at timestamptz not null default now()
);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- Artisans (fiche publique) ----------
create table artisans (
  user_id uuid primary key default auth.uid() references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  trades text[] not null default '{}',
  zones text[] not null default '{}',
  experience text,
  bio text,
  online boolean not null default false,
  urgent boolean not null default true,
  lat double precision,
  lng double precision,
  avail jsonb,
  works jsonb not null default '[]',
  reject_reason text,
  commission_settled int not null default 0,
  created_at timestamptz not null default now()
);

create or replace function is_approved_artisan(cat text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from artisans where user_id = auth.uid() and status = 'approved' and (cat is null or cat = any (trades)));
$$;

-- ---------- Pièces d'identité : visibles seulement par l'artisan et l'administration ----------
create table artisan_private (
  user_id uuid primary key default auth.uid() references artisans(user_id) on delete cascade,
  cni_number text,
  cni_expiry text,
  cni_front text,
  cni_back text,
  selfie text,
  created_at timestamptz not null default now()
);

-- ---------- Prestations publiées ----------
create table services (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null default auth.uid() references artisans(user_id) on delete cascade,
  title text not null,
  description text,
  price int not null check (price >= 0),
  photo text,
  created_at timestamptz not null default now()
);

-- ---------- Demandes ----------
create table requests (
  id text primary key,
  client_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  target_id uuid references profiles(id) on delete set null,
  artisan_id uuid references profiles(id) on delete set null,
  category text not null,
  problems text[] not null default '{}',
  description text,
  photos jsonb not null default '[]',
  address text,
  lat double precision,
  lng double precision,
  slot text,
  event_date text,
  guests int,
  service jsonb,
  status text not null default 'searching'
    check (status in ('searching', 'assigned', 'enroute', 'arrived', 'quote', 'working', 'done', 'closed', 'cancelled', 'refused')),
  status_at timestamptz not null default now(),
  enroute_at timestamptz,
  timeline jsonb not null default '[]',
  quote jsonb,
  deposit int not null default 0,
  paid_rest int not null default 0,
  pay_method text,
  after_photo text,
  declined uuid[] not null default '{}',
  distance double precision,
  created_at timestamptz not null default now()
);
create index requests_status_idx on requests (status);

-- ---------- Messages ----------
create table messages (
  id uuid primary key default gen_random_uuid(),
  request_id text not null references requests(id) on delete cascade,
  from_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  to_id uuid not null references profiles(id) on delete cascade,
  body text not null,
  kind text not null default 'text',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Avis ----------
create table reviews (
  id uuid primary key default gen_random_uuid(),
  request_id text not null unique references requests(id) on delete cascade,
  artisan_id uuid not null references profiles(id) on delete cascade,
  client_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  client_name text,
  stars int not null check (stars between 1 and 5),
  tags text[] not null default '{}',
  body text,
  tip int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Publicités du carrousel d'accueil (gérées par l'administration) ----------
create table ads (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  image text,
  link text,
  color text default '#0E5A4A',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------- Position GPS de l'artisan pendant le trajet ----------
create table live_positions (
  request_id text primary key references requests(id) on delete cascade,
  artisan_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  updated_at timestamptz not null default now()
);

-- ============================================================
-- Garde-fous : ce qu'un utilisateur n'a pas le droit de changer lui-même
-- (l'éditeur SQL de Supabase et l'administration ne sont pas bloqués)
-- ============================================================
create or replace function guard_profiles() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.role not in ('client', 'artisan') then raise exception 'role_forbidden'; end if;
    if new.id <> auth.uid() then raise exception 'not_yours'; end if;
  else
    if new.role <> old.role or new.id <> old.id then raise exception 'field_locked'; end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before insert or update on profiles for each row execute function guard_profiles();

create or replace function guard_artisans() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.commission_settled <> 0 then raise exception 'field_locked'; end if;
  else
    if new.status <> old.status or new.commission_settled <> old.commission_settled
       or new.reject_reason is distinct from old.reject_reason or new.user_id <> old.user_id then
      raise exception 'field_locked';
    end if;
  end if;
  return new;
end $$;
create trigger artisans_guard before insert or update on artisans for each row execute function guard_artisans();

create or replace function guard_requests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_admin() or coalesce(current_setting('maalem.rpc', true), '') = '1' then return new; end if;
  if new.id <> old.id or new.client_id <> old.client_id
     or new.artisan_id is distinct from old.artisan_id or new.declined <> old.declined then
    raise exception 'field_locked';
  end if;
  return new;
end $$;
create trigger requests_guard before update on requests for each row execute function guard_requests();

-- ============================================================
-- Fonctions appelées par l'application
-- ============================================================

-- Un artisan validé prend une demande (le premier qui accepte l'obtient)
create or replace function accept_request(rid text, dist double precision default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('maalem.rpc', '1', true);
  update requests set
    artisan_id = auth.uid(), status = 'assigned', status_at = now(), distance = dist,
    timeline = timeline || jsonb_build_array(jsonb_build_object('s', 'assigned', 'at', floor(extract(epoch from now()) * 1000)))
  where id = rid and status = 'searching' and artisan_id is null
    and (target_id is null or target_id = auth.uid())
    and is_approved_artisan(category);
  if not found then raise exception 'already_taken'; end if;
  perform set_config('maalem.rpc', '', true);
end $$;

-- Un artisan refuse une demande : elle ne lui est plus proposée
create or replace function decline_request(rid text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('maalem.rpc', '1', true);
  update requests set declined = array_append(declined, auth.uid())
  where id = rid and status = 'searching' and not (auth.uid() = any (declined)) and is_approved_artisan(category);
  perform set_config('maalem.rpc', '', true);
end $$;

-- Chiffres publics des artisans (missions terminées, demandes prises, demandes refusées)
create or replace function public_stats() returns table (artisan_id uuid, missions int, taken int, declined int)
language sql stable security definer set search_path = public as $$
  select a.user_id,
    (select count(*)::int from requests r where r.artisan_id = a.user_id and r.status = 'closed'),
    (select count(*)::int from requests r where r.artisan_id = a.user_id),
    (select count(*)::int from requests r where a.user_id = any (r.declined))
  from artisans a where a.status = 'approved' or a.user_id = auth.uid() or is_admin();
$$;

-- L'administration supprime un compte (libère aussi le numéro de téléphone)
create or replace function admin_delete_user(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'admin_only'; end if;
  delete from profiles where id = uid;
end $$;

-- ============================================================
-- Sécurité ligne par ligne : chacun ne voit que ce qui le concerne
-- ============================================================
alter table profiles enable row level security;
alter table artisans enable row level security;
alter table artisan_private enable row level security;
alter table services enable row level security;
alter table requests enable row level security;
alter table messages enable row level security;
alter table reviews enable row level security;
alter table live_positions enable row level security;
alter table ads enable row level security;

-- Profils : le sien, ceux des artisans validés, ceux des personnes avec qui on a une demande
create policy p_profiles_select on profiles for select using (
  id = auth.uid() or is_admin()
  or exists (select 1 from artisans a where a.user_id = profiles.id and a.status = 'approved')
  or exists (select 1 from requests r where (r.client_id = auth.uid() and r.artisan_id = profiles.id)
                                       or (r.artisan_id = auth.uid() and r.client_id = profiles.id))
  or exists (select 1 from requests r where r.client_id = profiles.id and r.status = 'searching'
               and is_approved_artisan(r.category) and (r.target_id is null or r.target_id = auth.uid())));
create policy p_profiles_insert on profiles for insert with check (id = auth.uid());
create policy p_profiles_update on profiles for update using (id = auth.uid() or is_admin());

create policy p_artisans_select on artisans for select using (status = 'approved' or user_id = auth.uid() or is_admin());
create policy p_artisans_insert on artisans for insert with check (user_id = auth.uid());
create policy p_artisans_update on artisans for update using (user_id = auth.uid() or is_admin());

create policy p_private_select on artisan_private for select using (user_id = auth.uid() or is_admin());
create policy p_private_insert on artisan_private for insert with check (user_id = auth.uid());
create policy p_private_update on artisan_private for update using (user_id = auth.uid());

create policy p_services_select on services for select using (true);
create policy p_services_insert on services for insert with check (artisan_id = auth.uid());
create policy p_services_delete on services for delete using (artisan_id = auth.uid() or is_admin());

create policy p_requests_select on requests for select using (
  client_id = auth.uid() or artisan_id = auth.uid() or is_admin()
  or (status = 'searching' and is_approved_artisan(category)
      and (target_id is null or target_id = auth.uid()) and not (auth.uid() = any (declined))));
create policy p_requests_insert on requests for insert with check (client_id = auth.uid() and status = 'searching' and artisan_id is null);
create policy p_requests_update on requests for update using (client_id = auth.uid() or artisan_id = auth.uid() or is_admin());

create policy p_messages_select on messages for select using (from_id = auth.uid() or to_id = auth.uid() or is_admin());
create policy p_messages_insert on messages for insert with check (
  from_id = auth.uid() and exists (select 1 from requests r where r.id = request_id
    and ((r.client_id = auth.uid() and (r.artisan_id = to_id or r.target_id = to_id)) or (r.artisan_id = auth.uid() and r.client_id = to_id))));
create policy p_messages_update on messages for update using (to_id = auth.uid());

create policy p_reviews_select on reviews for select using (true);
create policy p_reviews_insert on reviews for insert with check (
  client_id = auth.uid() and exists (select 1 from requests r where r.id = request_id and r.client_id = auth.uid() and r.artisan_id = reviews.artisan_id));

create policy p_live_select on live_positions for select using (
  exists (select 1 from requests r where r.id = request_id and (r.client_id = auth.uid() or r.artisan_id = auth.uid())));
create policy p_live_insert on live_positions for insert with check (
  artisan_id = auth.uid() and exists (select 1 from requests r where r.id = request_id and r.artisan_id = auth.uid()));
create policy p_live_update on live_positions for update using (artisan_id = auth.uid());

create policy p_ads_select on ads for select using (active or is_admin());
create policy p_ads_insert on ads for insert with check (is_admin());
create policy p_ads_update on ads for update using (is_admin());
create policy p_ads_delete on ads for delete using (is_admin());

-- Droits d'accès pour les utilisateurs connectés (la sécurité ci-dessus s'applique)
grant usage on schema public to authenticated;
grant select, insert, update, delete on profiles, artisans, artisan_private, services, requests, messages, reviews, live_positions, ads to authenticated;
grant execute on function accept_request(text, double precision), decline_request(text), public_stats(), admin_delete_user(uuid), is_admin(), is_approved_artisan(text) to authenticated;
revoke all on profiles, artisans, artisan_private, services, requests, messages, reviews, live_positions, ads from anon;

-- Mises à jour en direct (suivi sur la carte, messages, nouvelles demandes)
do $$
declare t text;
begin
  foreach t in array array['profiles', 'artisans', 'services', 'requests', 'messages', 'reviews', 'live_positions', 'ads'] loop
    begin
      execute format('alter publication supabase_realtime add table %I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ============================================================
-- Ajouts de la mise à jour n° 2 (photo, IA, appariement, statut « confirmé »)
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

-- ============================================================
-- APRÈS votre première inscription dans l'application, devenez administratrice :
-- remplacez l'e-mail par le vôtre, sélectionnez seulement cette ligne
-- (sans les deux tirets du début) et lancez-la.
--   update profiles set role = 'admin' where email = 'vous@exemple.com';
-- ============================================================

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

-- ============================================================
-- (Contenu de la mise à jour n° 3, déjà inclus pour une base neuve)
-- ============================================================
-- Motifs d'annulation et de refus de devis
alter table requests add column if not exists cancel_reason text;
alter table requests add column if not exists cancelled_by uuid;
alter table requests add column if not exists refuse_reason text;

-- Questionnaire de fin de mission (client et maalem)
create table if not exists feedback (
  id uuid primary key default gen_random_uuid(),
  request_id text references requests(id) on delete cascade,
  user_id uuid not null default auth.uid() references profiles(id) on delete cascade,
  role text not null check (role in ('client', 'artisan')),
  nps int check (nps between 0 and 10),
  body text,
  created_at timestamptz not null default now(),
  unique (request_id, user_id)
);
alter table feedback enable row level security;
drop policy if exists p_feedback_select on feedback;
drop policy if exists p_feedback_insert on feedback;
create policy p_feedback_select on feedback for select using (user_id = auth.uid() or is_admin());
create policy p_feedback_insert on feedback for insert with check (
  user_id = auth.uid()
  and (request_id is null or exists (select 1 from requests r where r.id = request_id and (r.client_id = auth.uid() or r.artisan_id = auth.uid()))));
grant select, insert on feedback to authenticated;
revoke all on feedback from anon;

-- Journal des e-mails : lu et écrit seulement par le serveur
create table if not exists mail_log (
  id bigserial primary key,
  request_id text,
  event text not null,
  recipient text not null,
  ok boolean not null default true,
  detail text,
  created_at timestamptz not null default now(),
  unique (request_id, event, recipient)
);
alter table mail_log enable row level security;
revoke all on mail_log from anon, authenticated;
grant select on mail_log to authenticated;
drop policy if exists p_mail_log_admin on mail_log;
create policy p_mail_log_admin on mail_log for select using (is_admin());

-- Maalems à prévenir pour une nouvelle demande (mêmes règles que matches_me)
create or replace function matching_artisans(rid text) returns table (user_id uuid, email text, first_name text)
language sql stable security definer set search_path = public as $$
  select a.user_id, p.email, p.first_name
  from requests r
  join artisans a on a.status = 'approved' and r.category = any (a.trades)
  join profiles p on p.id = a.user_id
  where r.id = rid and r.status = 'searching' and not (a.user_id = any (r.declined))
    and (r.target_id = a.user_id or (r.target_id is null and a.online
      and (a.lat is null or r.lat is null or km_between(a.lat, a.lng, r.lat, r.lng) <= a.radius_km)
      and slot_fits(a.avail, a.urgent, r.slot)));
$$;
revoke execute on function matching_artisans(text) from public, anon, authenticated;
grant execute on function matching_artisans(text) to service_role;
