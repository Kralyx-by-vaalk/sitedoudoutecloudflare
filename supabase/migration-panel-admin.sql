-- À coller dans Supabase > SQL Editor > Run (une seule fois, rejouable sans risque).
-- Ajoute les remboursements et les notes clients. Rien n'est supprimé.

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

