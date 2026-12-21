-- ============================================================
-- Maalem — mise à jour n° 3 (à lancer UNE fois dans SQL Editor, après la n° 2)
-- Ne supprime aucune donnée.
-- Ajoute : motifs d'annulation et de refus, questionnaire de fin de mission,
-- journal des e-mails envoyés (anti-doublons) et choix des maalems à prévenir.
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
