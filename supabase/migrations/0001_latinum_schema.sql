-- Latinum: single-user schema with row level security.
-- All user data is scoped to auth.uid(); text content stays static JSON in the repo.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

create table if not exists public.reading_progress (
  user_id uuid not null references auth.users on delete cascade,
  text_id text not null,
  last_sentence integer not null default 0,
  percent integer not null default 0 check (percent between 0 and 100),
  finished boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, text_id)
);

create table if not exists public.word_list (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  text_id text not null,
  text_title text,
  level text,
  sentence_id text not null,
  sentence_idx integer not null,
  token_index integer not null,
  form text not null,
  lemma text not null,
  pos text,
  gloss text,
  sentence_text text,
  created_at timestamptz not null default now(),
  unique (user_id, text_id, sentence_id, token_index)
);

create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  text_id text not null,
  sentence_id text not null,
  sentence_idx integer not null,
  sentence_text text,
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, text_id, sentence_id)
);

create table if not exists public.settings (
  user_id uuid primary key references auth.users on delete cascade,
  macrons boolean not null default false,
  parallel boolean not null default false,
  connected boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.reading_progress enable row level security;
alter table public.word_list enable row level security;
alter table public.bookmarks enable row level security;
alter table public.settings enable row level security;

create policy "profiles select own" on public.profiles for select using (auth.uid() = id);
create policy "profiles insert own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "reading_progress select own" on public.reading_progress for select using (auth.uid() = user_id);
create policy "reading_progress insert own" on public.reading_progress for insert with check (auth.uid() = user_id);
create policy "reading_progress update own" on public.reading_progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "reading_progress delete own" on public.reading_progress for delete using (auth.uid() = user_id);

create policy "word_list select own" on public.word_list for select using (auth.uid() = user_id);
create policy "word_list insert own" on public.word_list for insert with check (auth.uid() = user_id);
create policy "word_list update own" on public.word_list for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "word_list delete own" on public.word_list for delete using (auth.uid() = user_id);

create policy "bookmarks select own" on public.bookmarks for select using (auth.uid() = user_id);
create policy "bookmarks insert own" on public.bookmarks for insert with check (auth.uid() = user_id);
create policy "bookmarks update own" on public.bookmarks for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "bookmarks delete own" on public.bookmarks for delete using (auth.uid() = user_id);

create policy "settings select own" on public.settings for select using (auth.uid() = user_id);
create policy "settings insert own" on public.settings for insert with check (auth.uid() = user_id);
create policy "settings update own" on public.settings for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "settings delete own" on public.settings for delete using (auth.uid() = user_id);

-- Create a profile row automatically for each new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
