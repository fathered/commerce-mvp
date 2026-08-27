-- Commerce-MVP Step 9 foundation.
-- Scope: identity/roles + private helper functions + baseline RLS.
-- Domain tables are added by vertical-slice migrations from Step 10 onward.

create extension if not exists pgcrypto;
create extension if not exists pgtap with schema extensions;

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;
grant usage on schema private to authenticated;

create table public.users (
  user_id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  email text,
  display_name text,
  phone text,
  status text not null default 'ACTIVE'
    check (status in ('ACTIVE', 'SUSPENDED', 'WITHDRAWN')),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_withdrawn_state_consistent check (
    (status = 'WITHDRAWN' and withdrawn_at is not null)
    or (status <> 'WITHDRAWN')
  )
);

create table public.roles (
  role_id uuid primary key default gen_random_uuid(),
  role_code text not null unique
    check (role_code in ('CUSTOMER', 'ADMIN')),
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.users(user_id) on delete cascade,
  role_id uuid not null references public.roles(role_id) on delete restrict,
  assigned_at timestamptz not null default now(),
  assigned_by uuid references public.users(user_id) on delete set null,
  primary key (user_id, role_id)
);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger users_set_updated_at
before update on public.users
for each row
execute function private.set_updated_at();

create or replace function private.current_commerce_user_id()
returns uuid
language sql
stable
security invoker
set search_path = ''
as $$
  select u.user_id
  from public.users as u
  where u.auth_user_id = auth.uid()
    and u.status = 'ACTIVE'
  limit 1
$$;

create or replace function private.has_role(required_role text)
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.roles r on r.role_id = ur.role_id
    where ur.user_id = private.current_commerce_user_id()
      and r.role_code = required_role
  )
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.current_commerce_user_id() from public, anon;
revoke all on function private.has_role(text) from public, anon;
grant execute on function private.current_commerce_user_id() to authenticated;
grant execute on function private.has_role(text) to authenticated;

alter table public.users enable row level security;
alter table public.roles enable row level security;
alter table public.user_roles enable row level security;

revoke all on table public.users from anon, authenticated;
revoke all on table public.roles from anon, authenticated;
revoke all on table public.user_roles from anon, authenticated;

grant select (user_id, auth_user_id, email, display_name, phone, status, withdrawn_at, created_at, updated_at)
  on public.users to authenticated;
grant update (display_name, phone)
  on public.users to authenticated;

create policy users_select_self
on public.users
for select
to authenticated
using (auth.uid() = auth_user_id);

create policy users_update_self
on public.users
for update
to authenticated
using (auth.uid() = auth_user_id)
with check (auth.uid() = auth_user_id);

-- Roles remain server-managed. A safe role projection should be returned by the Commerce API.
-- No direct authenticated grants are provided for roles/user_roles.

comment on table public.users is
  'Commerce identity. Authentication identity remains in auth.users; commerce transactions reference users.user_id.';
comment on schema private is
  'Non-exposed helper functions. Do not add private to Supabase Data API exposed schemas.';
