-- =====================================================================
--  BASE DE DONNÉES — L'univers d'Eden (livrets & jeux pour enfants)
--  À coller dans Supabase > SQL Editor > New query > Run.
--  Rejouable sans risque : tout est "if not exists" / "on conflict do nothing".
--
--  Sécurité (RLS) :
--   - Les clients (anon) peuvent LIRE le catalogue, la livraison et les tarifs.
--   - Seuls les admins (table admin_users) peuvent modifier.
--   - Commandes et messages : lisibles par les admins uniquement.
--     Les écritures viennent du serveur Next.js avec SUPABASE_SERVICE_ROLE_KEY
--     (qui contourne la RLS) : webhook Stripe, formulaire de contact.
-- =====================================================================

-- ---------- 0. Outils ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- 1. Admins ----------
create table if not exists public.admin_users (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

-- security definer : lit admin_users sans être bloqué par sa propre RLS.
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()));
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

drop policy if exists "admin_users: lecture admin" on public.admin_users;
create policy "admin_users: lecture admin" on public.admin_users
  for select to authenticated using ((select public.is_admin()));
-- Aucune policy d'écriture : on ajoute un admin uniquement depuis le SQL Editor (voir fin du fichier).

-- ---------- 2. Produits (lib/catalog.ts → type Item, onglet « Articles ») ----------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name        text not null check (char_length(name) between 1 and 120),
  blurb       text not null default '' check (char_length(blurb) <= 300),
  description text check (char_length(description) <= 5000),
  price       numeric(8,2) not null check (price >= 0 and price <= 10000),   -- "from" dans le code
  old_price   numeric(8,2) check (old_price >= 0 and old_price <= 10000),
  weight_g    integer check (weight_g >= 0 and weight_g <= 100000),
  collection  text not null check (collection in ('livrets','jeux','accessoires')),
  grp         text check (char_length(grp) <= 60),                            -- "group" dans le code (mot réservé en SQL)
  ages        text[] not null default '{}' check (ages <@ array['1-2','3-4','5-6','7+']::text[]),
  topics      text[] not null default '{}' check (cardinality(topics) <= 12),
  images      text[] not null default '{}' check (cardinality(images) <= 8),  -- URLs Supabase Storage ; la 1re = image principale
  tint        text not null default 'sky'  check (tint in ('rose','mint','sky','butter','lavender','peach')),
  shape       text not null default 'star' check (shape in ('star','moon','cloud','heart','flower','drop','bolt','leaf')),
  published   boolean not null default true,
  featured    boolean not null default false,
  perso       boolean not null default false,   -- propose le prénom sur la couverture
  format      boolean not null default false,   -- propose « prêt à l'emploi »
  custom      boolean not null default false,   -- lié au configurateur : non supprimable
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists products_collection_idx on public.products (collection) where published;
create index if not exists products_sort_idx on public.products (sort_order);
drop trigger if exists products_updated_at on public.products;
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ---------- 3. Livraison (onglet « Livraison » : lib/shipping.ts) ----------
create table if not exists public.shipping_carriers (
  id         text primary key,                                   -- ex. 'mondial-relay'
  name       text not null check (char_length(name) between 1 and 60),
  delay      text not null default '' check (char_length(delay) <= 80),
  enabled    boolean not null default true,
  free_from  numeric(8,2) check (free_from >= 0 and free_from <= 100000),  -- null = jamais offerte
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
drop trigger if exists shipping_carriers_updated_at on public.shipping_carriers;
create trigger shipping_carriers_updated_at before update on public.shipping_carriers
  for each row execute function public.set_updated_at();

create table if not exists public.shipping_tiers (
  id         text primary key,
  carrier_id text not null references public.shipping_carriers(id) on delete cascade,
  max_kg     numeric(8,3) not null check (max_kg > 0 and max_kg <= 1000),  -- « jusqu'à X kg »
  price      numeric(8,2) not null check (price >= 0 and price <= 1000),
  unique (carrier_id, max_kg)
);
create index if not exists shipping_tiers_carrier_idx on public.shipping_tiers (carrier_id);

-- ---------- 4. Réglages généraux (une seule ligne) ----------
-- Regroupe : lib/settings.ts (supplément prêt à l'emploi, cadeau) + packagingG de lib/shipping.ts.
create table if not exists public.shop_settings (
  id                  integer primary key default 1 check (id = 1),
  ready_to_use_extra  numeric(8,2) not null default 4 check (ready_to_use_extra between 0 and 1000),
  gift_wrap_price     numeric(8,2) not null default 2 check (gift_wrap_price between 0 and 1000),
  packaging_g         integer not null default 0 check (packaging_g between 0 and 50000),
  updated_at          timestamptz not null default now()
);
drop trigger if exists shop_settings_updated_at on public.shop_settings;
create trigger shop_settings_updated_at before update on public.shop_settings
  for each row execute function public.set_updated_at();

-- Écarts de prix du configurateur (coverPrices / sheetPrices dans le code).
create table if not exists public.price_overrides (
  kind       text not null check (kind in ('cover','sheet')),
  item_id    text not null,
  price      numeric(8,2) not null check (price between 0 and 1000),
  updated_at timestamptz not null default now(),
  primary key (kind, item_id)
);
drop trigger if exists price_overrides_updated_at on public.price_overrides;
create trigger price_overrides_updated_at before update on public.price_overrides
  for each row execute function public.set_updated_at();

-- ---------- 5. Configurateur de livrets (lib/booklet.ts) ----------
-- Lues par le site (atelier) et gérées depuis /admin > Livrets. Le prix de chaque couverture / page est stocké ici.
create table if not exists public.booklet_covers (
  id          text primary key,
  name        text not null,
  gender      text not null check (gender in ('fille','garcon','mixte')),
  price       numeric(8,2) not null check (price between 0 and 1000),
  theme       text not null,
  name_pos    text not null default 'bottom' check (name_pos in ('top','bottom','center','none')),
  image       text,
  is_custom   boolean not null default false,   -- couverture « sur mesure » (le client décrit ce qu'il veut)
  description text,
  ask_theme   boolean not null default false,   -- sur mesure : demander un thème écrit au client
  published   boolean not null default true,
  sort_order  integer not null default 0,
  updated_at  timestamptz not null default now()
);
create table if not exists public.booklet_sheets (
  id           text primary key,
  name         text not null,
  category     text not null check (length(category) between 1 and 30),   -- libre : l'admin peut créer de nouvelles catégories
  gender       text not null check (gender in ('fille','garcon','mixte')),
  price        numeric(8,2) not null check (price between 0 and 1000),
  personalized boolean not null default false,
  name_pos     text not null default 'none' check (name_pos in ('top','bottom','center','none')),  -- où écrire le prénom sur l'image
  shape        text not null default 'star' check (shape in ('star','moon','cloud','heart','flower','drop','bolt','leaf')),
  image        text,
  published    boolean not null default true,
  sort_order   integer not null default 0,
  updated_at   timestamptz not null default now()
);
drop trigger if exists booklet_covers_updated_at on public.booklet_covers;
create trigger booklet_covers_updated_at before update on public.booklet_covers
  for each row execute function public.set_updated_at();
drop trigger if exists booklet_sheets_updated_at on public.booklet_sheets;
create trigger booklet_sheets_updated_at before update on public.booklet_sheets
  for each row execute function public.set_updated_at();

-- Mise à jour d'une base créée avec une version précédente de ce fichier (sans effet sur une installation neuve).
do $$
begin
  -- Couvertures sur mesure : la case « demander un thème » existe maintenant ; l'ancienne « sur-mesure » le demandait déjà.
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'booklet_covers' and column_name = 'ask_theme') then
    alter table public.booklet_covers add column ask_theme boolean not null default false;
    update public.booklet_covers set ask_theme = true where id = 'sur-mesure';
  end if;
end $$;

alter table public.booklet_sheets add column if not exists name_pos text not null default 'none';
alter table public.booklet_sheets drop constraint if exists booklet_sheets_name_pos_check;
alter table public.booklet_sheets add constraint booklet_sheets_name_pos_check check (name_pos in ('top','bottom','center','none'));
-- La catégorie d'une page n'est plus limitée à une liste fixe.
alter table public.booklet_sheets drop constraint if exists booklet_sheets_category_check;
alter table public.booklet_sheets drop constraint if exists booklet_sheets_category_length;
alter table public.booklet_sheets add constraint booklet_sheets_category_length check (length(category) between 1 and 30);

-- Dernière page du livret (réglable dans /admin > Réglages).
alter table public.shop_settings add column if not exists booklet_back_text text not null default 'Préparé à la main, avec amour.';
alter table public.shop_settings add column if not exists booklet_back_tint text not null default 'sky';
alter table public.shop_settings drop constraint if exists shop_settings_back_tint_check;
alter table public.shop_settings add constraint shop_settings_back_tint_check check (booklet_back_tint in ('rose','mint','sky','butter','lavender','peach'));

-- ---------- 6. Commandes (aujourd'hui : uniquement dans Stripe) ----------
-- Prévu pour être rempli par un webhook Stripe (checkout.session.completed) via la service role.
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique,                 -- ex. EDEN-ABC234
  stripe_session_id text unique,
  stripe_payment_intent text,
  status            text not null default 'paid'
                    check (status in ('pending','paid','preparing','shipped','delivered','cancelled','refunded')),
  customer_name     text,
  customer_email    text,
  customer_phone    text,
  shipping_address  jsonb,                                -- {line1, line2, postal_code, city, country}
  carrier           text,
  tracking_number   text,
  subtotal          numeric(10,2) not null check (subtotal >= 0),
  shipping          numeric(10,2) not null default 0 check (shipping >= 0),
  total             numeric(10,2) not null check (total >= 0),
  note              text check (char_length(note) <= 450),
  paid_at           timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_email_idx on public.orders (customer_email);
drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_slug text,                                      -- volontairement sans FK : l'historique survit à la suppression d'un article
  name         text not null,
  unit_price   numeric(8,2) not null check (unit_price >= 0),
  qty          integer not null check (qty between 1 and 20),
  details      text[] not null default '{}',              -- choix du client (couverture, fiches, prénom…)
  weight_g     integer not null default 0
);
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------- 6b. Suivi des commandes (panneau « Commandes » de l'admin) ----------
-- Rejouable. Statuts : pending (paiement non terminé, caché dans l'admin) → paid (« Nouvelle ») → preparing → shipped → delivered ; ou cancelled / refunded.
alter table public.orders add column if not exists source        text not null default 'stripe';
alter table public.orders add column if not exists preparing_at  timestamptz;
alter table public.orders add column if not exists shipped_at    timestamptz;
alter table public.orders add column if not exists delivered_at  timestamptz;
alter table public.orders add column if not exists internal_note text;
alter table public.orders add column if not exists tracking_url  text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_source_check') then
    alter table public.orders add constraint orders_source_check check (source in ('stripe','simulation'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_internal_note_check') then
    alter table public.orders add constraint orders_internal_note_check check (char_length(internal_note) <= 1000);
  end if;
end $$;

-- ---------- 6c. Carnet d'adresses des clients (points relais enregistrés, comme sur Amazon) ----------
-- Rejouable. Chaque client connecté a jusqu'à 10 points relais, dont un « par défaut ». Le site y ajoute automatiquement
-- le point relais de chaque commande payée. La RLS limite chacun à ses propres lignes.
alter table public.orders add column if not exists user_id uuid references auth.users(id) on delete set null;
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);

create table if not exists public.customer_addresses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  label        text not null default 'Mon point relais' check (char_length(label) between 1 and 40),
  relay_id     text not null default '',
  name         text not null check (char_length(name) between 1 and 80),
  address      text not null check (char_length(address) between 1 and 160),
  zip          text not null check (zip ~ '^[0-9]{5}$'),
  city         text not null check (char_length(city) between 1 and 60),
  country      text not null default 'FR',
  is_default   boolean not null default false,
  last_used_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists customer_addresses_user_idx on public.customer_addresses (user_id);
-- Un seul point relais « par défaut » par client, et pas de doublon.
create unique index if not exists customer_addresses_one_default on public.customer_addresses (user_id) where is_default;
create unique index if not exists customer_addresses_no_dup on public.customer_addresses (user_id, zip, lower(name), lower(address));
drop trigger if exists customer_addresses_updated_at on public.customer_addresses;
create trigger customer_addresses_updated_at before update on public.customer_addresses
  for each row execute function public.set_updated_at();

create or replace function public.limit_customer_addresses()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.customer_addresses where user_id = new.user_id) >= 10 then
    raise exception 'Maximum 10 adresses par compte' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger if exists customer_addresses_limit on public.customer_addresses;
create trigger customer_addresses_limit before insert on public.customer_addresses
  for each row execute function public.limit_customer_addresses();

-- Change l'adresse par défaut en une seule opération (appelée par le site avec la session du client).
create or replace function public.set_default_address(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.customer_addresses set is_default = false
    where user_id = (select auth.uid()) and is_default and id <> p_id;
  update public.customer_addresses set is_default = true
    where id = p_id and user_id = (select auth.uid());
end $$;
revoke all on function public.set_default_address(uuid) from public, anon;
grant execute on function public.set_default_address(uuid) to authenticated;

alter table public.customer_addresses enable row level security;
drop policy if exists "customer_addresses: propriétaire" on public.customer_addresses;
create policy "customer_addresses: propriétaire" on public.customer_addresses
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------- 6d. Remboursements + notes clients (panneau admin) ----------
-- Rejouable. Le remboursement se fait depuis /admin (Stripe est appelé par le serveur) ; ici on garde la trace.
alter table public.orders add column if not exists refunded_amount numeric(10,2) not null default 0;
alter table public.orders add column if not exists refunded_at     timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'orders_refunded_amount_check') then
    alter table public.orders add constraint orders_refunded_amount_check check (refunded_amount >= 0);
  end if;
end $$;

create table if not exists public.order_refunds (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders(id) on delete cascade,
  amount           numeric(10,2) not null check (amount > 0),
  reason           text not null default '' check (char_length(reason) <= 300),
  stripe_refund_id text,
  created_at       timestamptz not null default now()
);
create index if not exists order_refunds_order_idx on public.order_refunds (order_id);
alter table public.order_refunds enable row level security;
drop policy if exists "order_refunds: admin lit" on public.order_refunds;
create policy "order_refunds: admin lit" on public.order_refunds for select to authenticated using ((select public.is_admin()));

-- Note interne sur un client (clé = e-mail en minuscules). Visible uniquement par l'admin.
create table if not exists public.customer_notes (
  email      text primary key check (email = lower(email)),
  note       text not null default '' check (char_length(note) <= 2000),
  updated_at timestamptz not null default now()
);
alter table public.customer_notes enable row level security;
drop policy if exists "customer_notes: admin" on public.customer_notes;
create policy "customer_notes: admin" on public.customer_notes for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- 7. Messages du formulaire de contact (aujourd'hui : mailto) ----------
create table if not exists public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  email      text not null check (char_length(email) between 3 and 200),
  message    text not null check (char_length(message) between 1 and 5000),
  handled    boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);

-- ---------- 7b. Fonctions d'enregistrement (transactions) ----------
-- Appelées uniquement par le serveur (service role) : tout est remplacé d'un bloc, ou rien du tout.
create or replace function public.save_shipping(p_carriers jsonb, p_packaging integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  c jsonb;
  t jsonb;
  i integer := 0;
begin
  delete from public.shipping_carriers
   where id not in (select x ->> 'id' from jsonb_array_elements(p_carriers) x);

  for c in select * from jsonb_array_elements(p_carriers) loop
    insert into public.shipping_carriers (id, name, delay, enabled, free_from, sort_order)
    values (c ->> 'id', c ->> 'name', coalesce(c ->> 'delay', ''),
            coalesce((c ->> 'enabled')::boolean, true),
            nullif(c ->> 'freeFrom', '')::numeric, i)
    on conflict (id) do update
      set name = excluded.name, delay = excluded.delay, enabled = excluded.enabled,
          free_from = excluded.free_from, sort_order = excluded.sort_order;

    delete from public.shipping_tiers where carrier_id = c ->> 'id';
    for t in select * from jsonb_array_elements(coalesce(c -> 'tiers', '[]'::jsonb)) loop
      insert into public.shipping_tiers (id, carrier_id, max_kg, price)
      values (gen_random_uuid()::text, c ->> 'id', (t ->> 'maxKg')::numeric, (t ->> 'price')::numeric);
    end loop;
    i := i + 1;
  end loop;

  insert into public.shop_settings (id, packaging_g) values (1, p_packaging)
  on conflict (id) do update set packaging_g = excluded.packaging_g;
end $$;

create or replace function public.save_settings(p_ready numeric, p_gift numeric, p_overrides jsonb)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.shop_settings (id, ready_to_use_extra, gift_wrap_price) values (1, p_ready, p_gift)
  on conflict (id) do update
    set ready_to_use_extra = excluded.ready_to_use_extra, gift_wrap_price = excluded.gift_wrap_price;

  delete from public.price_overrides;
  insert into public.price_overrides (kind, item_id, price)
  select o ->> 'kind', o ->> 'item_id', (o ->> 'price')::numeric
  from jsonb_array_elements(coalesce(p_overrides, '[]'::jsonb)) o;
end $$;

revoke all on function public.save_shipping(jsonb, integer) from public, anon, authenticated;
revoke all on function public.save_settings(numeric, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.save_shipping(jsonb, integer) to service_role;
grant execute on function public.save_settings(numeric, numeric, jsonb) to service_role;

-- ---------- 8. RLS ----------
alter table public.products          enable row level security;
alter table public.shipping_carriers enable row level security;
alter table public.shipping_tiers    enable row level security;
alter table public.shop_settings     enable row level security;
alter table public.price_overrides   enable row level security;
alter table public.booklet_covers    enable row level security;
alter table public.booklet_sheets    enable row level security;
alter table public.orders            enable row level security;
alter table public.order_items       enable row level security;
alter table public.contact_messages  enable row level security;

-- Produits : le public voit les articles publiés, l'admin voit tout.
drop policy if exists "products: lecture" on public.products;
create policy "products: lecture" on public.products
  for select to anon, authenticated using (published or (select public.is_admin()));
drop policy if exists "products: admin écrit" on public.products;
create policy "products: admin écrit" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Tables en lecture publique + écriture admin (livraison, réglages, tarifs, configurateur).
do $$
declare t text;
begin
  foreach t in array array['shipping_carriers','shipping_tiers','shop_settings','price_overrides'] loop
    execute format('drop policy if exists "%1$s: lecture" on public.%1$I', t);
    execute format('create policy "%1$s: lecture" on public.%1$I for select to anon, authenticated using (true)', t);
    execute format('drop policy if exists "%1$s: admin écrit" on public.%1$I', t);
    execute format('create policy "%1$s: admin écrit" on public.%1$I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
  foreach t in array array['booklet_covers','booklet_sheets'] loop
    execute format('drop policy if exists "%1$s: lecture" on public.%1$I', t);
    execute format('create policy "%1$s: lecture" on public.%1$I for select to anon, authenticated using (published or (select public.is_admin()))', t);
    execute format('drop policy if exists "%1$s: admin écrit" on public.%1$I', t);
    execute format('create policy "%1$s: admin écrit" on public.%1$I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
  end loop;
end $$;

-- Commandes et messages : admin uniquement (lecture + mise à jour du statut). Pas d'accès anon.
drop policy if exists "orders: admin lit" on public.orders;
create policy "orders: admin lit" on public.orders for select to authenticated using ((select public.is_admin()));
drop policy if exists "orders: admin modifie" on public.orders;
create policy "orders: admin modifie" on public.orders for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "order_items: admin lit" on public.order_items;
create policy "order_items: admin lit" on public.order_items for select to authenticated using ((select public.is_admin()));
drop policy if exists "contact_messages: admin lit" on public.contact_messages;
create policy "contact_messages: admin lit" on public.contact_messages for select to authenticated using ((select public.is_admin()));
drop policy if exists "contact_messages: admin modifie" on public.contact_messages;
create policy "contact_messages: admin modifie" on public.contact_messages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "contact_messages: admin supprime" on public.contact_messages;
create policy "contact_messages: admin supprime" on public.contact_messages for delete to authenticated using ((select public.is_admin()));

-- ---------- 9. Storage ----------
-- product-images : public en lecture (photos du catalogue), écriture réservée aux admins. 6 Mo max, images uniquement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 6291456,
        array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- customer-photos : privé (photos d'enfants envoyées après commande). Aucune policy = accès serveur (service role) uniquement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-photos', 'customer-photos', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "product-images: admin ajoute" on storage.objects;
create policy "product-images: admin ajoute" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
drop policy if exists "product-images: admin modifie" on storage.objects;
create policy "product-images: admin modifie" on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()))
  with check (bucket_id = 'product-images' and (select public.is_admin()));
drop policy if exists "product-images: admin supprime" on storage.objects;
create policy "product-images: admin supprime" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

-- ---------- 10. Données de départ ----------
-- Réglages (valeurs de lib/site.ts)
insert into public.shop_settings (id, ready_to_use_extra, gift_wrap_price, packaging_g)
values (1, 4, 2, 0) on conflict (id) do nothing;

-- Transporteur par défaut (lib/shipping.ts → DEFAULT_SHIPPING)
insert into public.shipping_carriers (id, name, delay, enabled, free_from, sort_order)
values ('mondial-relay', 'Mondial Relay', '3 à 5 jours ouvrés', true, 70, 0) on conflict (id) do nothing;
insert into public.shipping_tiers (id, carrier_id, max_kg, price)
values ('t1', 'mondial-relay', 30, 5) on conflict (id) do nothing;

-- Catalogue, couvertures et fiches (générés depuis lib/catalog.ts et lib/booklet.ts)
insert into public.products (slug,name,blurb,description,price,old_price,weight_g,collection,grp,ages,topics,images,tint,shape,published,featured,perso,format,custom,sort_order) values
('livret-sur-mesure','Mon livret sur mesure','Choisissez la couverture, composez les pages une par une.',null,5,null,null,'livrets',null,array['1-2','3-4','5-6','7+']::text[],array['Animaux','Couleurs','Chiffres','Lettres','Émotions','Routines']::text[],'{}'::text[],'rose','heart',true,true,false,false,true,0),
('premier-livret','Le premier livret','Treize pages plastifiées à scratcher, pour éveiller en douceur.',null,26,null,null,'livrets',null,array['1-2','3-4']::text[],array['Couleurs','Chiffres','Lettres']::text[],'{}'::text[],'sky','cloud',true,true,true,true,false,1),
('livret-emotions','Le livret des émotions','Reconnaître, nommer et apprivoiser ce qu''on ressent.',null,14,null,null,'livrets',null,array['3-4','5-6','7+']::text[],array['Émotions']::text[],'{}'::text[],'lavender','heart',true,true,true,true,false,2),
('imagier-animaux','L''imagier des animaux','Trente pages d''animaux, au format poche A5.',null,14,null,null,'livrets',null,array['1-2','3-4']::text[],array['Animaux']::text[],'{}'::text[],'butter','flower',true,false,true,true,false,3),
('livret-bilingue','Le livret bilingue','Apprendre les mots d''une autre langue en jouant.',null,26,null,null,'livrets',null,array['5-6','7+']::text[],array['Langues']::text[],'{}'::text[],'mint','leaf',true,false,true,true,false,4),
('box-noel','La box magique de Noël','Quatre tomes et des petits cadeaux pour patienter jusqu''au 25.',null,63,null,null,'livrets',null,array['3-4','5-6']::text[],array['Noël']::text[],'{}'::text[],'peach','star',true,false,true,false,false,5),
('loto-couleurs','Le loto des couleurs','Associer, nommer, gagner.',null,20,null,null,'jeux','Les lotos',array['3-4','5-6']::text[],array['Couleurs']::text[],'{}'::text[],'rose','drop',true,true,false,false,false,6),
('loto-animaux','Le loto des animaux','Une ferme entière à retrouver.',null,18,null,null,'jeux','Les lotos',array['3-4','5-6']::text[],array['Animaux']::text[],'{}'::text[],'butter','flower',true,false,false,false,false,7),
('loto-aliments','Le loto des aliments','Fruits et légumes à reconnaître.',null,16,null,null,'jeux','Les lotos',array['3-4','5-6']::text[],array['Alimentation']::text[],'{}'::text[],'mint','leaf',true,false,false,false,false,8),
('aimants-couleurs','Les aimants des couleurs','Onze aimants à trier sur le frigo.',null,8,null,null,'jeux','Les aimants',array['1-2','3-4']::text[],array['Couleurs']::text[],'{}'::text[],'sky','drop',true,false,false,false,false,9),
('aimants-chiffres','Les chiffres aimantés','Découvrir les nombres de 1 à 10.',null,8,null,null,'jeux','Les aimants',array['3-4','5-6']::text[],array['Chiffres']::text[],'{}'::text[],'lavender','star',true,false,false,false,false,10),
('aimants-lettres','Les lettres aimantées','L''alphabet à portée de main.',null,17,null,null,'jeux','Les aimants',array['3-4','5-6','7+']::text[],array['Lettres']::text[],'{}'::text[],'peach','cloud',true,false,false,false,false,11),
('aimants-xxl','Les 20 aimants XXL','Grands, faciles à attraper, difficiles à perdre.',null,12,null,null,'jeux','Les aimants',array['1-2','3-4']::text[],array['Couleurs']::text[],'{}'::text[],'rose','heart',true,false,false,false,false,12),
('memo-chiffres','Le mémo des chiffres','Retrouver les paires de 1 à 10.',null,14,null,null,'jeux','Les jeux de cartes',array['3-4','5-6']::text[],array['Chiffres']::text[],'{}'::text[],'sky','star',true,false,false,false,false,13),
('memo-alphabet','Le mémo de l''alphabet','Les lettres s''apprennent en retournant des cartes.',null,19,null,null,'jeux','Les jeux de cartes',array['3-4','5-6','7+']::text[],array['Lettres']::text[],'{}'::text[],'butter','cloud',true,false,false,false,false,14),
('sept-familles-animaux','Les 7 familles des animaux','Le grand classique, côté ferme et forêt.',null,12,null,null,'jeux','Les jeux de cartes',array['3-4','5-6','7+']::text[],array['Animaux']::text[],'{}'::text[],'mint','flower',true,false,false,false,false,15),
('sept-familles-perso','Les 7 familles personnalisées','Les vraies familles, en cartes.',null,18,null,null,'jeux','Les jeux de cartes',array['3-4','5-6','7+']::text[],array['Famille']::text[],'{}'::text[],'lavender','heart',true,false,true,false,false,16),
('barbecue','Le barbecue éducatif','Faire griller, compter, deviner.',null,14,null,null,'jeux','Jouer à la dînette',array['3-4','5-6']::text[],array['Alimentation']::text[],'{}'::text[],'peach','bolt',true,false,false,false,false,17),
('brochettes-fruits','Les brochettes de fruits','Composer des brochettes colorées.',null,8,null,null,'jeux','Jouer à la dînette',array['1-2','3-4']::text[],array['Alimentation']::text[],'{}'::text[],'rose','drop',true,false,false,false,false,18),
('cartes-yoga','Les 23 cartes de yoga','Respirer et s''étirer comme un animal.',null,12,null,null,'jeux','Calme et routines',array['3-4','5-6','7+']::text[],array['Calme']::text[],'{}'::text[],'mint','leaf',true,true,false,false,false,19),
('affiche-routine','L''affiche « Ma routine »','Matin, midi, soir : on sait ce qui vient ensuite.',null,8,null,null,'jeux','Calme et routines',array['3-4','5-6']::text[],array['Routines']::text[],'{}'::text[],'butter','moon',true,false,false,false,false,20),
('affiche-meteo','L''affiche météo','Quel temps fait-il aujourd''hui ?',null,5,null,null,'jeux','Calme et routines',array['3-4','5-6']::text[],array['Météo']::text[],'{}'::text[],'sky','cloud',true,false,false,false,false,21),
('affiche-propre','L''affiche « Je deviens propre »','Un petit tableau d''encouragements.',null,5,null,null,'jeux','Calme et routines',array['1-2','3-4']::text[],array['Routines']::text[],'{}'::text[],'lavender','star',true,false,false,false,false,22),
('feutre-noir','Le feutre effaçable noir','Pour écrire, tracer, recommencer.',null,1,null,null,'accessoires',null,array['1-2','3-4','5-6','7+']::text[],'{}'::text[],'{}'::text[],'lavender','bolt',true,false,false,false,false,23),
('feutres-8','Les feutres effaçables, 8 couleurs','Une boîte d''arc-en-ciel.',null,3,null,null,'accessoires',null,array['1-2','3-4','5-6','7+']::text[],'{}'::text[],'{}'::text[],'rose','drop',true,false,false,false,false,24),
('pochette-livret','La pochette pour livret','Pour que le livret voyage sans se plier.',null,3,null,null,'accessoires',null,array['1-2','3-4','5-6','7+']::text[],'{}'::text[],'{}'::text[],'sky','cloud',true,false,false,false,false,25),
('pochette-scratch','La pochette de rangement des pièces','Toutes les petites pièces au même endroit.',null,2,null,null,'accessoires',null,array['1-2','3-4','5-6','7+']::text[],'{}'::text[],'{}'::text[],'mint','leaf',true,false,false,false,false,26)
on conflict (slug) do nothing;

-- Données de départ : seulement si la table est vide, pour ne pas ressusciter ce que l'admin a supprimé.
do $$
begin
  if not exists (select 1 from public.booklet_covers) then
    insert into public.booklet_covers (id,name,gender,price,theme,name_pos,is_custom,description,ask_theme,sort_order) values
    ('licorne','Licorne magique','fille',2,'licornes','bottom',false,null,false,0),
    ('princesse','Princesse des nuages','fille',2,'princesses','bottom',false,null,false,1),
    ('sirene','Petite sirène','fille',2,'sirenes','bottom',false,null,false,2),
    ('danse','Danseuse étoile','fille',2,'danse','bottom',false,null,false,3),
    ('robot','Robot rigolo','garcon',2,'robots','bottom',false,null,false,4),
    ('pompier','Petit pompier','garcon',2,'pompiers','bottom',false,null,false,5),
    ('espace','Voyage dans l''espace','garcon',2,'planetes','bottom',false,null,false,6),
    ('lionceau','Lionceau','mixte',2,'animaux','bottom',false,null,false,7),
    ('foret','Forêt enchantée','mixte',2,'nature','bottom',false,null,false,8),
    ('sur-mesure','Couverture à thème','mixte',3,'planetes','none',true,'Dessinée pour l''occasion : dites-nous le thème.',true,100),
    ('photo','À partir d''une photo','mixte',3,'danse','none',true,'Votre enfant en personnage illustré. La photo est demandée après la commande.',false,101)
    on conflict (id) do nothing;
  end if;
end $$;

-- Données de départ : seulement si la table est vide, pour ne pas ressusciter ce que l'admin a supprimé.
do $$
begin
  if not exists (select 1 from public.booklet_sheets) then
    insert into public.booklet_sheets (id,name,category,gender,price,personalized,shape,sort_order) values
    ('prenom','Mon prénom','Lettres','mixte',3,true,'star',0),
    ('nombres','Les nombres','Chiffres','mixte',2,false,'star',1),
    ('nombres-ballons','Les nombres en ballons','Chiffres','fille',2,false,'heart',2),
    ('alphabet','L''alphabet','Lettres','mixte',2,false,'cloud',3),
    ('formes','Complète les formes','Formes','mixte',2,false,'star',4),
    ('couleurs','Les couleurs','Couleurs','mixte',2,false,'drop',5),
    ('velos','Les couleurs en vélo','Couleurs','garcon',2,false,'bolt',6),
    ('emotions','Mes émotions','Émotions','mixte',2,false,'heart',7),
    ('meteo','La météo du jour','Météo','mixte',2,false,'cloud',8),
    ('routine','Ma routine du jour','Routines','mixte',2,false,'moon',9),
    ('ferme','Les animaux de la ferme','Animaux','mixte',2,false,'flower',10),
    ('savane','Les animaux de la savane','Animaux','garcon',2,false,'leaf',11),
    ('jours','Les jours de la semaine','Routines','mixte',2,false,'moon',12),
    ('hello','Dire bonjour dans le monde','Langues','mixte',2,false,'cloud',13)
    on conflict (id) do nothing;
  end if;
end $$;


-- Anciens écarts de prix (onglet « Tarifs » d'avant) : reportés sur les couvertures / pages, puis supprimés. Sans effet s'il n'y en a plus.
update public.booklet_covers c set price = o.price from public.price_overrides o where o.kind = 'cover' and o.item_id = c.id;
update public.booklet_sheets x set price = o.price from public.price_overrides o where o.kind = 'sheet' and o.item_id = x.id;
delete from public.price_overrides;

-- ---------- 11. Créer ton compte admin (À FAIRE UNE FOIS, après avoir créé ton utilisateur) ----------
-- 1) Supabase > Authentication > Users > Add user (e-mail + mot de passe, coche "Auto Confirm User").
-- 2) Remplace l'e-mail ci-dessous par le tien, décommente et lance :
--
-- insert into public.admin_users (user_id)
-- select id from auth.users where email = 'ton-email@exemple.fr'
-- on conflict do nothing;
--
-- 3) Authentication > Providers > Email : désactive "Allow new users to sign up" (personne d'autre ne doit pouvoir créer de compte).
-- Espace client : demandes (remboursement, rétractation, garantie, livraison, contact), modèles d'e-mails, lien client Stripe.
-- Rejouable : à coller dans Supabase > SQL Editor. Aucune donnée existante n'est modifiée.

-- ---------- Demandes des clients ----------
create table if not exists public.support_requests (
  id          uuid primary key default gen_random_uuid(),
  number      text not null unique,                                  -- ex. DEM-7K2QX9
  kind        text not null check (kind in ('contact','remboursement','retractation','garantie','livraison')),
  status      text not null default 'new' check (status in ('new','in_progress','resolved','rejected')),
  user_id     uuid references auth.users(id) on delete set null,
  order_id    uuid references public.orders(id) on delete set null,
  order_number text,
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200),
  reason      text not null default '' check (char_length(reason) <= 120),
  items       text[] not null default '{}',                          -- articles concernés
  message     text not null check (char_length(message) between 1 and 5000),
  internal_note text check (char_length(internal_note) <= 2000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists support_requests_created_idx on public.support_requests (created_at desc);
create index if not exists support_requests_user_idx on public.support_requests (user_id, created_at desc);
create index if not exists support_requests_status_idx on public.support_requests (status);
drop trigger if exists support_requests_updated_at on public.support_requests;
create trigger support_requests_updated_at before update on public.support_requests
  for each row execute function public.set_updated_at();

create table if not exists public.support_messages (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.support_requests(id) on delete cascade,
  author      text not null check (author in ('customer','admin')),
  body        text not null check (char_length(body) between 1 and 5000),
  created_at  timestamptz not null default now()
);
create index if not exists support_messages_request_idx on public.support_messages (request_id, created_at);

alter table public.support_requests enable row level security;
alter table public.support_messages enable row level security;
-- Les clients passent par le serveur (service role, filtré sur leur compte) : aucune lecture directe. L'admin lit depuis le panneau.
drop policy if exists "support_requests: admin" on public.support_requests;
create policy "support_requests: admin" on public.support_requests for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "support_messages: admin" on public.support_messages;
create policy "support_messages: admin" on public.support_messages for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Modèles d'e-mails (onglet « E-mails » de l'admin) ----------
-- key = 'contact' | 'remboursement' | 'retractation' | 'garantie' | 'livraison' (d'autres clés viendront : commande expédiée…).
create table if not exists public.email_templates (
  key            text primary key check (char_length(key) between 1 and 40),
  admin_to       text not null default '' check (char_length(admin_to) <= 300),   -- où recevoir les demandes de ce type (vide = adresse par défaut)
  notify_admin   boolean not null default true,
  send_customer  boolean not null default true,                                    -- confirmation envoyée au client
  subject        text not null default '' check (char_length(subject) <= 200),
  body           text not null default '' check (char_length(body) <= 4000),
  updated_at     timestamptz not null default now()
);
alter table public.email_templates enable row level security;
drop policy if exists "email_templates: admin" on public.email_templates;
create policy "email_templates: admin" on public.email_templates for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- ---------- Client Stripe (cartes enregistrées : seul l'identifiant est gardé ici, jamais de numéro de carte) ----------
create table if not exists public.customer_stripe (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text not null unique,
  created_at         timestamptz not null default now()
);
alter table public.customer_stripe enable row level security; -- aucune policy : serveur uniquement

-- ---------- Articles de commande : ce qu'il faut pour « Commander à nouveau » et pour la rétractation ----------
alter table public.order_items add column if not exists personalized boolean not null default false;

