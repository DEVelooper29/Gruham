-- Run this entire file in Supabase SQL Editor before starting the app.
create extension if not exists pgcrypto;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  unit text not null default 'kg',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  delivery_date date not null,
  remarks text not null default '',
  status text not null default 'Yet to Start'
    check (status in ('Yet to Start','Preparing','Prepared','Ready for Delivery','Delivered')),
  total_amount numeric(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  quantity numeric(12,3) not null check (quantity > 0),
  prepared_quantity numeric(12,3) not null default 0 check (prepared_quantity >= 0),
  unit text not null,
  unit_price numeric(12,2) not null check (unit_price >= 0),
  remarks text not null default '',
  created_at timestamptz not null default now(),
  check (prepared_quantity <= quantity)
);

create index if not exists orders_delivery_date_idx on public.orders(delivery_date);
create index if not exists order_items_order_id_idx on public.order_items(order_id);

-- Shared no-login mode.
-- IMPORTANT: Anyone who can access the app and its public Supabase key can read/write
-- these tables. Do not store sensitive customer/payment information in this setup.
alter table public.customers enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "team customers" on public.customers;
drop policy if exists "team menu" on public.menu_items;
drop policy if exists "team orders" on public.orders;
drop policy if exists "team order items" on public.order_items;

drop policy if exists "public shared customers" on public.customers;
create policy "public shared customers" on public.customers for all to anon, authenticated using (true) with check (true);
drop policy if exists "public shared menu" on public.menu_items;
create policy "public shared menu" on public.menu_items for all to anon, authenticated using (true) with check (true);
drop policy if exists "public shared orders" on public.orders;
create policy "public shared orders" on public.orders for all to anon, authenticated using (true) with check (true);
drop policy if exists "public shared order items" on public.order_items;
create policy "public shared order items" on public.order_items for all to anon, authenticated using (true) with check (true);

-- Enable realtime notifications for shared updates.
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when duplicate_object then null; when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.order_items;
exception when duplicate_object then null; when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.menu_items;
exception when duplicate_object then null; when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.customers;
exception when duplicate_object then null; when others then null; end $$;
