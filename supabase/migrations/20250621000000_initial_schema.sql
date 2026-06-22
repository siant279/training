-- Training Plan schema — run in Supabase SQL editor.

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  created_at timestamptz default now()
);

create table if not exists strava_connections (
  user_id uuid primary key references auth.users on delete cascade,
  strava_athlete_id bigint not null,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  last_sync_at timestamptz,
  sync_cursor bigint,
  created_at timestamptz default now()
);

create table if not exists activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  strava_id bigint not null,
  sport text not null check (sport in ('bike','run','swim','strength','other')),
  name text,
  started_at timestamptz not null,
  duration_s integer not null default 0,
  distance_m numeric,
  elevation_m numeric,
  avg_hr numeric,
  max_hr numeric,
  avg_power numeric,
  load_points numeric not null default 0,
  raw jsonb,
  created_at timestamptz default now(),
  unique (user_id, strava_id)
);

create index if not exists activities_user_started on activities (user_id, started_at desc);

create table if not exists load_daily (
  user_id uuid not null references auth.users on delete cascade,
  date date not null,
  daily_load numeric not null default 0,
  base numeric not null default 0,
  wear numeric not null default 0,
  readiness numeric not null default 0,
  primary key (user_id, date)
);

create table if not exists athlete_profiles (
  user_id uuid primary key references auth.users on delete cascade,
  computed_at timestamptz not null default now(),
  snapshot jsonb not null default '{}'::jsonb
);

create table if not exists user_settings (
  user_id uuid primary key references auth.users on delete cascade,
  weekly_hours_min numeric default 8,
  weekly_hours_max numeric default 10,
  sport_mix jsonb default '{"bike":40,"run":35,"strength":15,"swim":10}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists availability (
  user_id uuid not null references auth.users on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  max_minutes integer not null default 60,
  primary key (user_id, day_of_week)
);

create table if not exists races (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  race_date date not null,
  race_type text not null check (race_type in ('mtb','gravel','trail_run','offroad_tri')),
  priority text not null default 'B' check (priority in ('A','B','C')),
  notes text,
  created_at timestamptz default now()
);

create table if not exists planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  workout_date date not null,
  sport text not null check (sport in ('bike','run','swim','strength','rest')),
  duration_min integer not null default 60,
  intensity text default 'Z2',
  description text,
  status text not null default 'planned' check (status in ('suggested','planned','completed','dismissed')),
  source text not null default 'manual' check (source in ('engine','manual','strava')),
  created_at timestamptz default now()
);

create index if not exists planned_workouts_user_date on planned_workouts (user_id, workout_date);

alter table profiles enable row level security;
alter table strava_connections enable row level security;
alter table activities enable row level security;
alter table load_daily enable row level security;
alter table athlete_profiles enable row level security;
alter table user_settings enable row level security;
alter table availability enable row level security;
alter table races enable row level security;
alter table planned_workouts enable row level security;

create policy "own profiles" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own strava" on strava_connections for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own activities" on activities for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own load_daily" on load_daily for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own athlete_profiles" on athlete_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own user_settings" on user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own availability" on availability for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own races" on races for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own planned_workouts" on planned_workouts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id);
  insert into public.user_settings (user_id) values (new.id);
  insert into public.availability (user_id, day_of_week, max_minutes) values
    (new.id, 0, 45), (new.id, 1, 75), (new.id, 2, 75), (new.id, 3, 75),
    (new.id, 4, 75), (new.id, 5, 60), (new.id, 6, 45);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();
