-- Commerce-MVP Step 10 vertical slice: Catalog (PROD-001..PROD-007).
-- Scope: categories, products, product_categories, product_images, product_variants.
-- Read-only public storefront. Inventory/stock tables are a separate future slice
-- (see docs/05-data/README.md). No write grants are added yet: this slice has no
-- writer (admin) API, so admin RLS/GRANT is deferred to that future slice.

create table public.categories (
  category_id uuid primary key default gen_random_uuid(),
  parent_category_id uuid references public.categories(category_id) on delete restrict,
  name text not null,
  slug text not null unique,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_parent_not_self check (parent_category_id <> category_id)
);

create index categories_parent_category_id_idx on public.categories(parent_category_id);

create table public.products (
  product_id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  status text not null default 'DRAFT'
    check (status in ('DRAFT', 'ACTIVE', 'INACTIVE', 'DISCONTINUED')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_status_idx on public.products(status);

create table public.product_categories (
  product_id uuid not null references public.products(product_id) on delete cascade,
  category_id uuid not null references public.categories(category_id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (product_id, category_id)
);

create index product_categories_category_id_idx on public.product_categories(category_id);

create table public.product_images (
  product_image_id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(product_id) on delete cascade,
  url text not null,
  display_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index product_images_product_id_idx on public.product_images(product_id);

-- At most one primary image per product.
create unique index product_images_one_primary_per_product
  on public.product_images(product_id)
  where is_primary;

create table public.product_variants (
  variant_id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(product_id) on delete cascade,
  sku_code text not null unique,
  option_name text,
  price integer not null check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index product_variants_product_id_idx on public.product_variants(product_id);

-- Reuse the Step 9 foundation trigger function for updated_at bookkeeping.
create trigger categories_set_updated_at
before update on public.categories
for each row
execute function private.set_updated_at();

create trigger products_set_updated_at
before update on public.products
for each row
execute function private.set_updated_at();

create trigger product_images_set_updated_at
before update on public.product_images
for each row
execute function private.set_updated_at();

create trigger product_variants_set_updated_at
before update on public.product_variants
for each row
execute function private.set_updated_at();

-- RLS: public, read-only storefront. No INSERT/UPDATE/DELETE grants exist yet
-- because no writer (Admin catalog management) API exists in this slice.
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_categories enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;

grant select on public.categories to anon, authenticated;
grant select on public.products to anon, authenticated;
grant select on public.product_categories to anon, authenticated;
grant select on public.product_images to anon, authenticated;
grant select on public.product_variants to anon, authenticated;

create policy categories_select_all
on public.categories
for select
to anon, authenticated
using (true);

create policy products_select_active
on public.products
for select
to anon, authenticated
using (status = 'ACTIVE');

create policy product_categories_select_active_product
on public.product_categories
for select
to anon, authenticated
using (
  exists (
    select 1 from public.products p
    where p.product_id = product_categories.product_id
      and p.status = 'ACTIVE'
  )
);

create policy product_images_select_active_product
on public.product_images
for select
to anon, authenticated
using (
  exists (
    select 1 from public.products p
    where p.product_id = product_images.product_id
      and p.status = 'ACTIVE'
  )
);

create policy product_variants_select_active
on public.product_variants
for select
to anon, authenticated
using (
  is_active
  and exists (
    select 1 from public.products p
    where p.product_id = product_variants.product_id
      and p.status = 'ACTIVE'
  )
);

comment on table public.products is
  'Catalog product. Price is authoritative only at product_variants.price; never trust client-supplied price.';
comment on table public.product_variants is
  'SKU-level identity and price. Stock/inventory is intentionally not modeled here; see the future Inventory vertical slice.';
comment on column public.product_variants.price is
  'Integer KRW, server-authoritative. Order creation must revalidate against this value, never a client-supplied price.';
