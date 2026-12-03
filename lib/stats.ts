// Chiffres du tableau de bord, calculés à partir des commandes déjà chargées. Aucun import serveur : utilisable côté navigateur.
import type { AdminOrder } from "./orders";

export type Range = "7j" | "30j" | "90j" | "12m" | "tout";
export const RANGES: { k: Range; label: string }[] = [
  { k: "7j", label: "7 jours" },
  { k: "30j", label: "30 jours" },
  { k: "90j", label: "3 mois" },
  { k: "12m", label: "12 mois" },
  { k: "tout", label: "Tout" },
];

/** Commande « qui compte » : payée et ni annulée ni remboursée en totalité. Les commandes de test (simulation) ne comptent jamais. */
export const counts = (o: AdminOrder) => o.source !== "simulation" && ["paid", "preparing", "shipped", "delivered"].includes(o.status);
/** Ce que la commande a vraiment rapporté (après remboursements partiels). */
export const net = (o: AdminOrder) => Math.max(0, o.total - o.refunded);

export type Kpi = { revenue: number; count: number; avg: number; refunded: number; refundCount: number; customers: number; newCustomers: number };

const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const key = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const mkey = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}`;
const when = (o: AdminOrder) => new Date(o.paidAt ?? o.createdAt);

function bounds(range: Range, now: Date): { from: Date | null; prevFrom: Date | null } {
  const today = day(now);
  if (range === "tout") return { from: null, prevFrom: null };
  if (range === "12m") return { from: new Date(today.getFullYear() - 1, today.getMonth() + 1, 1), prevFrom: new Date(today.getFullYear() - 2, today.getMonth() + 1, 1) };
  const n = range === "7j" ? 7 : range === "30j" ? 30 : 90;
  return { from: addDays(today, -(n - 1)), prevFrom: addDays(today, -(2 * n - 1)) };
}

/** Début de la période choisie, en millisecondes (null = depuis toujours). */
export const rangeStart = (range: Range, now = new Date()): number | null => bounds(range, now).from?.getTime() ?? null;

function kpi(list: AdminOrder[], all: AdminOrder[], from: Date | null, to: Date | null): Kpi {
  const inR = (o: AdminOrder) => (!from || when(o) >= from) && (!to || when(o) < to);
  const valid = list.filter((o) => counts(o) && inR(o));
  const revenue = valid.reduce((s, o) => s + net(o), 0);
  const refundedOrders = all.filter((o) => o.source !== "simulation" && o.refunded > 0 && inR(o));
  const who = (o: AdminOrder) => o.email.toLowerCase() || `anon:${o.id}`;
  const first = new Map<string, number>();
  for (const o of all.filter(counts)) first.set(who(o), Math.min(first.get(who(o)) ?? Infinity, when(o).getTime()));
  const customers = new Set(valid.map(who));
  const newCustomers = [...customers].filter((c) => { const t = first.get(c) ?? 0; return (!from || t >= from.getTime()) && (!to || t < to.getTime()); }).length;
  return {
    revenue, count: valid.length, avg: valid.length ? revenue / valid.length : 0,
    refunded: refundedOrders.reduce((s, o) => s + o.refunded, 0), refundCount: refundedOrders.length, customers: customers.size, newCustomers,
  };
}

export type Bar = { label: string; full: string; value: number; orders: number };

export type Stats = {
  cur: Kpi;
  prev: Kpi | null;
  bars: Bar[];
  top: { name: string; qty: number; revenue: number }[];
  todo: { fresh: number; preparing: number; shipped: number };
  testOrders: number;
};

const MONTH = new Intl.DateTimeFormat("fr-FR", { month: "short" });
const MONTH_FULL = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });
const DAY_SHORT = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const DAY_FULL = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

export function computeStats(orders: AdminOrder[], range: Range, now = new Date()): Stats {
  const { from, prevFrom } = bounds(range, now);
  const cur = kpi(orders, orders, from, null);
  const prev = from && prevFrom ? kpi(orders, orders, prevFrom, from) : null;

  const valid = orders.filter((o) => counts(o) && (!from || when(o) >= from));
  const monthly = range === "12m" || range === "tout";
  const bars: Bar[] = [];
  const idx = new Map<string, Bar>();
  if (!monthly && from) {
    for (let d = from; d <= day(now); d = addDays(d, 1)) {
      const b = { label: DAY_SHORT.format(d), full: DAY_FULL.format(d), value: 0, orders: 0 };
      bars.push(b);
      idx.set(key(d), b);
    }
  } else {
    let start = from;
    if (!start) {
      const oldest = valid.reduce<Date | null>((m, o) => (!m || when(o) < m ? when(o) : m), null) ?? now;
      start = new Date(oldest.getFullYear(), oldest.getMonth(), 1);
      const cap = new Date(now.getFullYear(), now.getMonth() - 23, 1); // 24 mois maximum à l'écran
      if (start < cap) start = cap;
    }
    for (let d = new Date(start.getFullYear(), start.getMonth(), 1); d <= now; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const b = { label: MONTH.format(d).replace(".", ""), full: MONTH_FULL.format(d), value: 0, orders: 0 };
      bars.push(b);
      idx.set(mkey(d), b);
    }
  }
  for (const o of valid) {
    const b = idx.get(monthly ? mkey(when(o)) : key(day(when(o))));
    if (b) { b.value += net(o); b.orders += 1; }
  }

  const items = new Map<string, { qty: number; revenue: number }>();
  for (const o of valid) for (const i of o.items) {
    const e = items.get(i.name) ?? { qty: 0, revenue: 0 };
    e.qty += i.qty; e.revenue += i.unit * i.qty;
    items.set(i.name, e);
  }
  const top = [...items].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  const real = orders.filter((o) => o.source !== "simulation");
  return {
    cur, prev, bars, top,
    todo: { fresh: real.filter((o) => o.status === "paid").length, preparing: real.filter((o) => o.status === "preparing").length, shipped: real.filter((o) => o.status === "shipped").length },
    testOrders: orders.length - real.length,
  };
}

/** Évolution en % par rapport à la période précédente (null = pas de comparaison possible). */
export const delta = (cur: number, prev: number | undefined | null) => (prev == null || prev === 0 ? null : ((cur - prev) / prev) * 100);

// ---------- Clients ----------
export type Customer = {
  key: string;
  email: string;
  name: string;
  phone: string;
  orders: AdminOrder[];
  count: number;
  spent: number;
  avg: number;
  first: string | null;
  last: string | null;
  hasAccount: boolean;
  accountCreated: string | null;
};

export function buildCustomers(orders: AdminOrder[], accounts: { email: string; name: string; tel: string; createdAt: string }[]): Customer[] {
  const map = new Map<string, Customer>();
  const get = (email: string) => {
    let c = map.get(email);
    if (!c) { c = { key: email, email, name: "", phone: "", orders: [], count: 0, spent: 0, avg: 0, first: null, last: null, hasAccount: false, accountCreated: null }; map.set(email, c); }
    return c;
  };
  for (const o of orders) {
    const email = o.email.trim().toLowerCase();
    if (!email || o.source === "simulation") continue; // client supprimé (RGPD) ou commande de test : pas de fiche client
    const c = get(email);
    c.orders.push(o);
    c.name ||= o.name;
    c.phone ||= o.phone;
  }
  for (const a of accounts) {
    const c = get(a.email);
    c.hasAccount = true;
    c.accountCreated = a.createdAt;
    c.name ||= a.name;
    c.phone ||= a.tel;
  }
  for (const c of map.values()) {
    c.orders.sort((a, b) => (b.paidAt ?? b.createdAt).localeCompare(a.paidAt ?? a.createdAt));
    const good = c.orders.filter(counts);
    c.count = good.length;
    c.spent = good.reduce((s, o) => s + net(o), 0);
    c.avg = good.length ? c.spent / good.length : 0;
    const dates = c.orders.map((o) => o.paidAt ?? o.createdAt);
    c.last = dates[0] ?? null;
    c.first = dates[dates.length - 1] ?? null;
    c.name ||= c.email.split("@")[0];
  }
  return [...map.values()];
}
