-- Personal restaurant and dish tracker: initial schema and access policies.

create extension if not exists pgcrypto;

create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  area text,
  cuisine text,
  price_tier smallint check (price_tier between 1 and 4),
  status text not null default 'wishlist' check (status in ('wishlist', 'visited')),
  reference_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  visited_on date not null default current_date,
  total_spent numeric(8, 2) check (total_spent >= 0),
  rating smallint check (rating between 1 and 5),
  notes text,
  created_at timestamptz not null default now()
);

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  visit_id uuid references public.visits (id) on delete set null,
  name text not null,
  price numeric(8, 2) check (price >= 0),
  rating smallint check (rating between 1 and 5),
  would_reorder boolean not null default true,
  photo_path text,
  notes text,
  created_at timestamptz not null default now()
);

create index places_user_id_idx on public.places (user_id);
create index visits_user_id_idx on public.visits (user_id);
create index visits_place_id_idx on public.visits (place_id);
create index dishes_user_id_idx on public.dishes (user_id);
create index dishes_place_id_idx on public.dishes (place_id);
create index dishes_visit_id_idx on public.dishes (visit_id);

alter table public.places enable row level security;
alter table public.visits enable row level security;
alter table public.dishes enable row level security;

create policy "Owners can select their places"
  on public.places for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owners can insert their places"
  on public.places for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owners can update their places"
  on public.places for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners can delete their places"
  on public.places for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Owners can select their visits"
  on public.visits for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owners can insert their visits"
  on public.visits for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owners can update their visits"
  on public.visits for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners can delete their visits"
  on public.visits for delete to authenticated
  using ((select auth.uid()) = user_id);

create policy "Owners can select their dishes"
  on public.dishes for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Owners can insert their dishes"
  on public.dishes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Owners can update their dishes"
  on public.dishes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners can delete their dishes"
  on public.dishes for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.places to authenticated;
grant select, insert, update, delete on public.visits to authenticated;
grant select, insert, update, delete on public.dishes to authenticated;

insert into storage.buckets (id, name, public)
values ('dish-photos', 'dish-photos', false);

create policy "Owners can view their dish photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'dish-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owners can upload their dish photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'dish-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owners can update their dish photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'dish-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'dish-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "Owners can delete their dish photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'dish-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
