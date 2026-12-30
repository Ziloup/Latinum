-- Add optional username to profiles for username+password login.
-- Login remains entirely optional; all data stays local-first.

alter table public.profiles add column if not exists username text;

create unique index if not exists profiles_username_key
  on public.profiles (username) where username is not null;

-- Look up the account email for a given username so the client can
-- sign in with email+password under the hood. Security definer so it
-- works before the user is authenticated.
create or replace function public.get_email_by_username(p_username text)
returns text
language sql
security definer set search_path = public
as $$
  select email from public.profiles where username = p_username limit 1;
$$;

grant execute on function public.get_email_by_username(text) to anon, authenticated;

-- Also store username from signup metadata in the profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, username)
  values (new.id, new.email, new.raw_user_meta_data->>'username')
  on conflict (id) do nothing;
  return new;
end;
$$;
