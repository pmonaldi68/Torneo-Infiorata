-- Torneo dell'Infiorata — schema, vincoli e Row Level Security
-- Idempotente: può essere eseguito più volte dal SQL Editor di Supabase / supabase db push.
--
-- Principi di sicurezza:
--  * Lettura pubblica (anon) solo per dati di torneo e contenuti pubblicati
--    (comunicati con is_published = true, provvedimenti con published = true).
--  * Nessuna lettura pubblica di registrations (dati personali) e admins (allowlist).
--  * Inserimento pubblico in registrations solo con stato "pending", pagamento "unpaid",
--    note admin nulle, iscrizioni aperte e tutte le categorie selezionate attive
--    (una richiesta può riguardare più categorie tramite category_ids).
--  * Tutte le scritture di gestione sono riservate agli utenti presenti in public.admins.
--  * I loghi squadra sono caricati nel bucket pubblico Supabase Storage "team-logos"
--    (PNG/JPG/WEBP, max 2 MB); l'URL pubblico è salvato in registrations.logo_url e teams.logo_url.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Trigger: aggiornamento automatico di updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tabelle
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

-- Helper: verifica allowlist amministratori (SECURITY DEFINER per evitare ricorsione RLS)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.admins a
    where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.tournament_settings (
  id integer primary key check (id = 1),
  name text not null default 'Torneo dell''Infiorata',
  edition text not null default 'Edizione 2026',
  location text not null default 'Genzano di Roma (RM)',
  dates_label text not null default '6 - 8 Giugno 2026',
  organizer text not null default 'Academy Cynthia Genzano - Genzano di Roma (RM)',
  contact_email text not null default '',
  contact_phone text,
  registrations_open boolean not null default true,
  hero_note text,
  rules_summary text,
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  short_code text not null check (char_length(short_code) between 1 and 6),
  birth_years text,
  format text not null default 'CALCIO A 5'
    check (format in ('CALCIO A 5', 'CALCIO A 11')),
  match_duration_min integer not null default 40 check (match_duration_min >= 10),
  win_points integer not null default 3 check (win_points >= 0),
  draw_points integer not null default 1 check (draw_points >= 0),
  loss_points integer not null default 0 check (loss_points >= 0),
  yellow_cards_suspension integer not null default 2 check (yellow_cards_suspension >= 0),
  max_teams integer not null default 12 check (max_teams >= 2),
  sort_order integer not null default 1,
  is_active boolean not null default true,
  regulation_url text,
  created_at timestamptz not null default now()
);

-- Registration fee is now a fixed per-player contribution shown in the registration form.
alter table public.categories drop column if exists registration_fee;

-- Link al documento Google Docs del regolamento di categoria (usato per apertura e download PDF).
alter table public.categories add column if not exists regulation_url text;

create table if not exists public.pitches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  surface text,
  location text,
  maps_url text,
  notes text
);

-- Aggiunge il link Google Maps anche a database già esistenti.
alter table public.pitches add column if not exists maps_url text;

create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  category_id uuid not null references public.categories (id) on delete cascade,
  category_ids uuid[],
  club_name text not null check (char_length(club_name) between 2 and 150),
  team_name text check (team_name is null or char_length(team_name) between 2 and 150),
  city text not null check (char_length(city) between 2 and 120),
  colors text check (colors is null or char_length(colors) <= 120),
  logo_url text,
  contact_name text not null check (char_length(contact_name) between 2 and 150),
  contact_email text not null check (
    char_length(contact_email) <= 254 and contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  ),
  contact_phone text not null check (char_length(contact_phone) between 6 and 40),
  players_count integer check (players_count is null or players_count between 5 and 40),
  notes text check (notes is null or char_length(notes) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'waitlist', 'rejected')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'partial', 'paid')),
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  registration_id uuid references public.registrations (id) on delete set null,
  name text not null check (char_length(name) between 1 and 150),
  club_name text not null default '',
  city text,
  colors text,
  logo_url text,
  coach_name text,
  created_at timestamptz not null default now()
);

-- Aggiunge la colonna logo_url anche a database già esistenti.
alter table public.registrations add column if not exists logo_url text;
alter table public.teams add column if not exists logo_url text;

-- Multi-categoria: category_ids contiene tutte le categorie selezionate nella richiesta;
-- category_id resta valorizzato con la prima categoria per retrocompatibilità.
-- Il nome squadra nel torneo non è più richiesto (si usa la società sportiva).
alter table public.registrations add column if not exists category_ids uuid[];
alter table public.registrations alter column team_name drop not null;
update public.registrations
set category_ids = array[category_id]
where category_id is not null
  and (category_ids is null or cardinality(category_ids) = 0);

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  sort_order integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists public.group_teams (
  group_id uuid not null references public.groups (id) on delete cascade,
  team_id uuid not null references public.teams (id) on delete cascade,
  seed_order integer not null default 0,
  primary key (group_id, team_id)
);

-- Un team può appartenere a un solo girone (coerente con l'app).
create unique index if not exists group_teams_team_id_unique on public.group_teams (team_id);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  group_id uuid references public.groups (id) on delete cascade,
  round_name text not null default 'Giornata 1',
  round_number integer not null default 1 check (round_number >= 0),
  home_team_id uuid references public.teams (id) on delete set null,
  away_team_id uuid references public.teams (id) on delete set null,
  home_label text,
  away_label text,
  pitch_id uuid references public.pitches (id) on delete set null,
  kickoff_at timestamptz,
  home_score integer check (home_score is null or home_score >= 0),
  away_score integer check (away_score is null or away_score >= 0),
  home_penalties integer check (home_penalties is null or home_penalties >= 0),
  away_penalties integer check (away_penalties is null or away_penalties >= 0),
  status text not null default 'scheduled'
    check (status in ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
  referee_name text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matches_distinct_teams check (
    home_team_id is null or away_team_id is null or home_team_id <> away_team_id
  )
);

create table if not exists public.discipline_events (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  match_id uuid references public.matches (id) on delete set null,
  team_id uuid not null references public.teams (id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 150),
  shirt_number integer check (shirt_number is null or shirt_number between 0 and 99),
  role_type text not null default 'player' check (role_type in ('player', 'coach', 'staff')),
  card_type text not null check (card_type in ('yellow', 'double_yellow', 'red', 'warning')),
  minute integer check (minute is null or minute between 0 and 150),
  reason text,
  suspension_matches integer not null default 0 check (suspension_matches >= 0),
  suspension_served integer not null default 0 check (suspension_served >= 0),
  published boolean not null default true,
  event_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint discipline_served_within_matches check (suspension_served <= suspension_matches)
);

create table if not exists public.bulletins (
  id uuid primary key default gen_random_uuid(),
  number text not null,
  title text not null check (char_length(title) between 1 and 200),
  category_id uuid references public.categories (id) on delete set null,
  bulletin_type text not null default 'official'
    check (bulletin_type in ('official', 'disciplinary', 'schedule', 'notice', 'results')),
  body text not null,
  is_published boolean not null default false,
  is_pinned boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists registrations_category_idx on public.registrations (category_id);
create index if not exists registrations_category_ids_idx on public.registrations using gin (category_ids);
create index if not exists teams_category_idx on public.teams (category_id);
create index if not exists groups_category_idx on public.groups (category_id);
create index if not exists matches_category_idx on public.matches (category_id);
create index if not exists matches_group_idx on public.matches (group_id);
create index if not exists matches_kickoff_idx on public.matches (kickoff_at);
create index if not exists discipline_category_idx on public.discipline_events (category_id);
create index if not exists discipline_team_idx on public.discipline_events (team_id);
create index if not exists bulletins_published_idx on public.bulletins (is_published, published_at desc);

-- ---------------------------------------------------------------------------
-- Trigger updated_at
-- ---------------------------------------------------------------------------
drop trigger if exists tournament_settings_set_updated_at on public.tournament_settings;
create trigger tournament_settings_set_updated_at
  before update on public.tournament_settings
  for each row execute function public.set_updated_at();

drop trigger if exists registrations_set_updated_at on public.registrations;
create trigger registrations_set_updated_at
  before update on public.registrations
  for each row execute function public.set_updated_at();

drop trigger if exists matches_set_updated_at on public.matches;
create trigger matches_set_updated_at
  before update on public.matches
  for each row execute function public.set_updated_at();

drop trigger if exists bulletins_set_updated_at on public.bulletins;
create trigger bulletins_set_updated_at
  before update on public.bulletins
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.tournament_settings enable row level security;
alter table public.categories enable row level security;
alter table public.pitches enable row level security;
alter table public.registrations enable row level security;
alter table public.teams enable row level security;
alter table public.groups enable row level security;
alter table public.group_teams enable row level security;
alter table public.matches enable row level security;
alter table public.discipline_events enable row level security;
alter table public.bulletins enable row level security;

-- Lettura pubblica dei dati del torneo
drop policy if exists "tournament_settings_public_select" on public.tournament_settings;
create policy "tournament_settings_public_select"
  on public.tournament_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "categories_public_select" on public.categories;
create policy "categories_public_select"
  on public.categories for select
  to anon, authenticated
  using (true);

drop policy if exists "pitches_public_select" on public.pitches;
create policy "pitches_public_select"
  on public.pitches for select
  to anon, authenticated
  using (true);

drop policy if exists "teams_public_select" on public.teams;
create policy "teams_public_select"
  on public.teams for select
  to anon, authenticated
  using (true);

drop policy if exists "groups_public_select" on public.groups;
create policy "groups_public_select"
  on public.groups for select
  to anon, authenticated
  using (true);

drop policy if exists "group_teams_public_select" on public.group_teams;
create policy "group_teams_public_select"
  on public.group_teams for select
  to anon, authenticated
  using (true);

drop policy if exists "matches_public_select" on public.matches;
create policy "matches_public_select"
  on public.matches for select
  to anon, authenticated
  using (true);

-- Contenuti pubblicati: bozze visibili solo agli admin
drop policy if exists "discipline_events_public_select_published" on public.discipline_events;
create policy "discipline_events_public_select_published"
  on public.discipline_events for select
  to anon, authenticated
  using (published = true);

drop policy if exists "bulletins_public_select_published" on public.bulletins;
create policy "bulletins_public_select_published"
  on public.bulletins for select
  to anon, authenticated
  using (is_published = true);

-- Allowlist admin: ogni utente autenticato può verificare solo la propria riga
drop policy if exists "admins_select_own" on public.admins;
create policy "admins_select_own"
  on public.admins for select
  to authenticated
  using (user_id = auth.uid());

-- Iscrizioni: nessuna lettura pubblica (PII). Inserimento pubblico controllato.
drop policy if exists "registrations_public_insert" on public.registrations;
create policy "registrations_public_insert"
  on public.registrations for insert
  to anon, authenticated
  with check (
    status = 'pending'
    and payment_status = 'unpaid'
    and admin_notes is null
    and coalesce(
      (select ts.registrations_open from public.tournament_settings ts where ts.id = 1),
      true
    )
    and cardinality(category_ids) >= 1
    and category_id = category_ids[1]
    and exists (
      select 1
      from public.categories c
      where c.id = category_id and c.is_active = true
    )
    and not exists (
      select 1
      from unnest(category_ids) as selected(cid)
      where not exists (
        select 1
        from public.categories c
        where c.id = selected.cid and c.is_active = true
      )
    )
  );

-- Accesso completo di gestione solo agli admin (public.is_admin() è SECURITY DEFINER)
drop policy if exists "tournament_settings_admin_all" on public.tournament_settings;
create policy "tournament_settings_admin_all"
  on public.tournament_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "categories_admin_all" on public.categories;
create policy "categories_admin_all"
  on public.categories for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "pitches_admin_all" on public.pitches;
create policy "pitches_admin_all"
  on public.pitches for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "registrations_admin_all" on public.registrations;
create policy "registrations_admin_all"
  on public.registrations for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "teams_admin_all" on public.teams;
create policy "teams_admin_all"
  on public.teams for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "groups_admin_all" on public.groups;
create policy "groups_admin_all"
  on public.groups for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "group_teams_admin_all" on public.group_teams;
create policy "group_teams_admin_all"
  on public.group_teams for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "matches_admin_all" on public.matches;
create policy "matches_admin_all"
  on public.matches for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "discipline_events_admin_all" on public.discipline_events;
create policy "discipline_events_admin_all"
  on public.discipline_events for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "bulletins_admin_all" on public.bulletins;
create policy "bulletins_admin_all"
  on public.bulletins for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Supabase Storage: bucket pubblico "team-logos" per i loghi delle squadre
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'team-logos',
  'team-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Lettura pubblica e caricamento consentito anche dal modulo iscrizione anonimo.
drop policy if exists "team_logos_public_select" on storage.objects;
create policy "team_logos_public_select"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'team-logos');

drop policy if exists "team_logos_public_insert" on storage.objects;
create policy "team_logos_public_insert"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'team-logos');

-- Modifica e rimozione dei file riservate agli amministratori.
drop policy if exists "team_logos_admin_update" on storage.objects;
create policy "team_logos_admin_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'team-logos' and public.is_admin())
  with check (bucket_id = 'team-logos' and public.is_admin());

drop policy if exists "team_logos_admin_delete" on storage.objects;
create policy "team_logos_admin_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'team-logos' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Permessi SQL (RLS resta comunque applicata)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on
  public.tournament_settings,
  public.categories,
  public.pitches,
  public.teams,
  public.groups,
  public.group_teams,
  public.matches,
  public.discipline_events,
  public.bulletins
to anon, authenticated;

grant insert on public.registrations to anon, authenticated;

-- Gli utenti autenticati non-admin restano bloccati dalle policy RLS.
-- I permessi sono elencati esplicitamente per non toccare eventuali altre tabelle dello schema public.
grant select, insert, update, delete on
  public.tournament_settings,
  public.categories,
  public.pitches,
  public.registrations,
  public.teams,
  public.groups,
  public.group_teams,
  public.matches,
  public.discipline_events,
  public.bulletins
to authenticated;

grant select on public.admins to authenticated;

-- ---------------------------------------------------------------------------
-- Riga iniziale impostazioni torneo (facoltativa, non sovrascrive dati esistenti)
-- ---------------------------------------------------------------------------
insert into public.tournament_settings (id)
values (1)
on conflict (id) do nothing;
