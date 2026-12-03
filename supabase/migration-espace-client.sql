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
