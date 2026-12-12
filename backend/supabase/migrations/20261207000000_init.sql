-- WearWise: skema awal database (Supabase / Postgres 15+)
-- Jalankan di Supabase Dashboard > SQL Editor, atau `supabase db push`.
-- Nilai enum HARUS sama dengan ml/pasin_ml/labels.py.

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now()
);

-- Buat baris profiles otomatis saat pengguna mendaftar.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- consents
-- Riwayat persetujuan: setiap perubahan = baris baru (tidak ditimpa).
create table if not exists public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  body_photo  boolean not null,
  face_photo  boolean not null,
  research    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists consents_user_created_idx on public.consents (user_id, created_at desc);

-- ---------------------------------------------------------------- body_profiles
create table if not exists public.body_profiles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique references auth.users (id) on delete cascade,
  height_cm        int  not null check (height_cm between 120 and 220),
  body_shape       text not null check (body_shape in ('hourglass','pear','rectangle','apple','inverted_triangle')),
  body_conf        real not null check (body_conf between 0 and 1),
  body_probs       jsonb not null default '{}'::jsonb,
  measurements     jsonb not null default '{}'::jsonb,
  undertone        text not null check (undertone in ('warm','neutral','cool')),
  undertone_conf   real not null check (undertone_conf between 0 and 1),
  skin_lab         jsonb not null default '{}'::jsonb,
  body_photo_path  text,
  face_photo_path  text,
  model_versions   jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------- clothes
create table if not exists public.clothes (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  name              text check (char_length(name) <= 80),
  source            text not null check (source in ('wardrobe','ecommerce')),
  category          text not null check (category in (
                      'kaos','kemeja','hoodie_sweater','jaket_outer',
                      'celana_panjang','celana_pendek','rok','terusan')),
  category_top3     jsonb not null default '[]'::jsonb,
  style             text not null check (style in ('kasual','formal','sporty')),
  pattern           text not null check (pattern in ('polos','garis','kotak')),
  silhouette        text not null check (silhouette in ('pas_badan','longgar','a_line','lurus','peplum')),
  neckline          text check (neckline in ('bulat','v','kerah','sabrina','turtleneck')),
  colors            jsonb not null default '[]'::jsonb,
  anchors           jsonb,
  image_path        text not null,
  image_no_bg_path  text,
  confidence        jsonb not null default '{}'::jsonb,
  corrected         boolean not null default false,
  model_version     text,
  created_at        timestamptz not null default now()
);
create index if not exists clothes_user_idx on public.clothes (user_id, created_at desc);

-- ---------------------------------------------------------------- outfits
-- Cache skor. bottom_id NULL = terusan (satu item).
create table if not exists public.outfits (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  top_id          uuid not null references public.clothes (id) on delete cascade,
  bottom_id       uuid references public.clothes (id) on delete cascade,
  score           real not null check (score between 0 and 100),
  components      jsonb not null,
  reasons         jsonb not null default '[]'::jsonb,
  style           text,
  scorer_version  text,
  created_at      timestamptz not null default now(),
  unique nulls not distinct (user_id, top_id, bottom_id)
);
create index if not exists outfits_user_score_idx on public.outfits (user_id, score desc);

-- ---------------------------------------------------------------- tryon_history
create table if not exists public.tryon_history (
  id           uuid primary key default gen_random_uuid(),   -- = job_id
  user_id      uuid not null references auth.users (id) on delete cascade,
  trigger      text not null default 'user' check (trigger in ('user','prerender')),
  outfit_id    uuid references public.outfits (id) on delete set null,
  top_id       uuid references public.clothes (id) on delete set null,
  bottom_id    uuid references public.clothes (id) on delete set null,
  clothes_id   uuid references public.clothes (id) on delete set null,
  person_path  text not null,
  category     text,
  status       text not null default 'queued' check (status in ('queued','running','done','failed')),
  result_path  text,
  model        text check (model in ('idm_vton','ootd','sd_lora','stub')),
  duration_s   real,
  error        text,
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz
);
create index if not exists tryon_queue_idx on public.tryon_history (status, trigger, created_at);
create index if not exists tryon_user_idx  on public.tryon_history (user_id, created_at desc);

-- ---------------------------------------------------------------- feedback
create table if not exists public.feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  tryon_id    uuid references public.tryon_history (id) on delete set null,
  outfit_id   uuid references public.outfits (id) on delete set null,
  detail      int check (detail between 1 and 5),
  color       int check (color between 1 and 5),
  "natural"   int check ("natural" between 1 and 5),   -- dikutip: NATURAL kata kunci SQL
  chosen      boolean,
  comment     text,
  created_at  timestamptz not null default now(),
  check (tryon_id is not null or outfit_id is not null)
);

-- ---------------------------------------------------------------- Row Level Security
do $$
declare t text;
begin
  foreach t in array array['profiles','consents','body_profiles','clothes','outfits','tryon_history','feedback'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_rows on public.%I', t);
    execute format(
      'create policy own_rows on public.%I for all to authenticated
         using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- Hak akses Data API
-- Project yang dibuat tanpa "Grant API access to new tables automatically"
-- tidak memberi akses tabel baru ke API. Diberikan eksplisit di sini:
-- pengguna login (authenticated) boleh CRUD, tapi RLS di atas tetap membatasi
-- hanya ke barisnya sendiri. Pengunjung anonim (anon) tidak diberi akses tabel.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on
  public.profiles, public.consents, public.body_profiles, public.clothes,
  public.outfits, public.tryon_history, public.feedback
  to authenticated;
grant all on
  public.profiles, public.consents, public.body_profiles, public.clothes,
  public.outfits, public.tryon_history, public.feedback
  to service_role;

-- ---------------------------------------------------------------- Atomic queue claim (dipakai worker, service role)
create or replace function public.claim_tryon_job()
returns setof public.tryon_history language sql security definer set search_path = public as $$
  update public.tryon_history t
     set status = 'running', started_at = now()
   where t.id = (
     select id from public.tryon_history
      where status = 'queued'
      order by (trigger = 'prerender'), created_at   -- job 'user' didahulukan
      limit 1
      for update skip locked)
  returning t.*;
$$;
revoke all on function public.claim_tryon_job() from public, anon, authenticated;
grant execute on function public.claim_tryon_job() to service_role;   -- hanya worker

-- ---------------------------------------------------------------- Storage: bucket privat photos/{user_id}/...
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists photos_own_select on storage.objects;
drop policy if exists photos_own_insert on storage.objects;
drop policy if exists photos_own_update on storage.objects;
drop policy if exists photos_own_delete on storage.objects;

create policy photos_own_select on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_own_update on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy photos_own_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
