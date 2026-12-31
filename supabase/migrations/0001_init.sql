-- BeatVault: initial schema, storage bucket and row level security policies.
-- Run this in the Supabase SQL editor (or via `supabase db push`) on a fresh project.

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  producer_tag text not null,
  avatar_url text,
  created_at timestamptz not null default now(),
  constraint producer_tag_length check (char_length(producer_tag) between 2 and 32)
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by their owner"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Profiles are insertable by their owner"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Profiles are updatable by their owner"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Profiles are deletable by their owner"
  on public.profiles for delete
  using (auth.uid() = id);

-- Automatically create a profile row when a new auth user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, producer_tag)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'producer_tag', 'producer_' || substr(new.id::text, 1, 8))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- beats
-- ---------------------------------------------------------------------------
create table if not exists public.beats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  bpm numeric(6, 2),
  key text,
  genre text,
  file_path text not null,
  file_type text not null check (file_type in ('audio', 'project')),
  duration numeric(10, 2),
  file_size bigint not null check (file_size >= 0),
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists beats_user_id_idx on public.beats (user_id);
create index if not exists beats_is_public_idx on public.beats (is_public) where is_public = true;

alter table public.beats enable row level security;

create policy "Beats are viewable by their owner"
  on public.beats for select
  using (auth.uid() = user_id);

create policy "Public beats are viewable by anyone"
  on public.beats for select
  using (is_public = true);

create policy "Beats are insertable by their owner"
  on public.beats for insert
  with check (auth.uid() = user_id);

create policy "Beats are updatable by their owner"
  on public.beats for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Beats are deletable by their owner"
  on public.beats for delete
  using (auth.uid() = user_id);

-- Public profiles are readable by anyone when at least one of their beats is
-- public, so a shared beat link can show the producer tag without exposing
-- anything else. This has to come after public.beats exists, since the
-- policy references it.
create policy "Profiles of public beats are viewable by anyone"
  on public.profiles for select
  using (
    exists (
      select 1 from public.beats
      where public.beats.user_id = public.profiles.id
        and public.beats.is_public = true
    )
  );

-- ---------------------------------------------------------------------------
-- storage: private "beats" bucket, files stored under {user_id}/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('beats', 'beats', false)
on conflict (id) do nothing;

create policy "Users can read their own beat files"
  on storage.objects for select
  using (
    bucket_id = 'beats'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can upload their own beat files"
  on storage.objects for insert
  with check (
    bucket_id = 'beats'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can update their own beat files"
  on storage.objects for update
  using (
    bucket_id = 'beats'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can delete their own beat files"
  on storage.objects for delete
  using (
    bucket_id = 'beats'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- A beat the owner marked `is_public` can be streamed by anyone (via a
-- signed URL generated on the shared-beat page), even while logged out or
-- logged in as someone else, without exposing the owner's private beats.
create policy "Public beat files are readable by anyone"
  on storage.objects for select
  using (
    bucket_id = 'beats'
    and exists (
      select 1 from public.beats
      where public.beats.file_path = storage.objects.name
        and public.beats.is_public = true
    )
  );

-- ---------------------------------------------------------------------------
-- quota helper: total bytes used per user (used by the client to show
-- "x of 1 GB used" before/while uploading)
-- ---------------------------------------------------------------------------
create or replace function public.beats_storage_used(p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(sum(file_size), 0)::bigint
  from public.beats
  where user_id = p_user_id;
$$;

grant execute on function public.beats_storage_used(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- account deletion: the client first removes its own storage objects and
-- beat rows, then calls this RPC to remove the auth user itself. Beats and
-- the profile row cascade-delete automatically via their foreign keys.
-- security definer lets an authenticated user delete their own auth.users
-- row, which they cannot otherwise do directly.
-- ---------------------------------------------------------------------------
create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  delete from auth.users where id = auth.uid();
end;
$$;

grant execute on function public.delete_own_account() to authenticated;
