"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Spinner from "./Spinner";
import AddressBook from "./AddressBook";
import AuthForm from "./AuthForm";
import CardsPanel from "./account/CardsPanel";
import OrdersPanel from "./account/OrdersPanel";
import RequestsPanel from "./account/RequestsPanel";
import { useAccountData } from "./account/useAccountData";
import { accountApi, useAuth } from "./AuthProvider";
import type { AccountUser } from "@/app/api/account/route";

type Tab = "commandes" | "demandes" | "adresses" | "cartes" | "profil";
const TABS: { k: Tab; label: string }[] = [
  { k: "commandes", label: "Mes commandes" },
  { k: "demandes", label: "Mes demandes" },
  { k: "adresses", label: "Adresses" },
  { k: "cartes", label: "Cartes" },
  { k: "profil", label: "Mes informations" },
];

export default function AccountPage() {
  const { user, ready, configured, setUser } = useAuth();
  const [tab, setTab] = useState<Tab>("commandes");
  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const data = useAccountData(Boolean(user));
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("onglet");
    if (TABS.some((x) => x.k === t)) setTab(t as Tab);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    setOpenOrder(null);
    const u = new URL(window.location.href);
    u.searchParams.set("onglet", t);
    u.searchParams.delete("carte");
    window.history.replaceState(null, "", u);
  };
  const [f, setF] = useState({ prenom: "", nom: "", tel: "" });
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pwd, setPwd] = useState("");
  const [pmsg, setPmsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState<"info" | "pwd" | "out" | null>(null);
  const [authErr, setAuthErr] = useState("");
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get("erreur");
    if (e) setAuthErr(e === "google" ? "La connexion avec Google a échoué. Réessayez, ou utilisez votre e-mail." : e === "lien" ? "Ce lien n'est plus valable (déjà utilisé ou expiré). Recommencez la connexion ou demandez un nouveau lien." : "Les comptes ne sont pas disponibles pour le moment.");
  }, []);
  useEffect(() => {
    if (user) setF({ prenom: user.prenom, nom: user.nom, tel: user.tel });
  }, [user]);

  if (!ready) return <p className="flex items-center justify-center gap-2 text-ink-soft" role="status"><Spinner />Chargement…</p>;
  if (!configured) return <p className="text-center">Les comptes ne sont pas disponibles pour le moment. <Link href="/contact" className="underline">Contactez-nous</Link> si besoin.</p>;

  if (!user)
    return (
      <div className="sticker blob-c mx-auto max-w-md bg-white p-6">
        <h2 className="mb-4 text-2xl font-bold">Mon compte</h2>
        {authErr && <p role="alert" className="mb-4 font-bold text-red-700">{authErr}</p>}
        <AuthForm idPrefix="cp" />
      </div>
    );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("info");
    setMsg(null);
    const { ok, data } = await accountApi<{ user?: AccountUser }>("update", f);
    if (ok && data.user) { setUser(data.user); setMsg({ ok: true, t: "Informations enregistrées." }); } else setMsg({ ok: false, t: data.error ?? "Enregistrement impossible." });
    setBusy(null);
  };
  const changePwd = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy("pwd");
    setPmsg(null);
    const { ok, data } = await accountApi("password", { password: pwd });
    if (ok) { setPwd(""); setPmsg({ ok: true, t: "Mot de passe modifié." }); } else setPmsg({ ok: false, t: data.error ?? "Changement impossible." });
    setBusy(null);
  };
  const logout = async () => {
    setBusy("out");
    await accountApi("logout");
    setUser(null);
    setBusy(null);
  };
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const note = (m: { ok: boolean; t: string } | null) => m && <p role={m.ok ? "status" : "alert"} className={`font-bold ${m.ok ? "text-green-800" : "text-red-700"}`}>{m.t}</p>;

  const openCount = data.requests?.filter((r) => r.status === "new" || r.status === "in_progress").length ?? 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xl font-bold">Bonjour {user.prenom || user.email.split("@")[0]} 👋</p>
        <button type="button" onClick={logout} aria-busy={busy === "out"} disabled={!!busy} className="min-h-[44px] font-bold underline underline-offset-4">{busy === "out" ? "Déconnexion…" : "Se déconnecter"}</button>
      </div>

      <nav className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1" aria-label="Mon compte">
        {TABS.map((t) => (
          <button key={t.k} type="button" className="chip shrink-0 whitespace-nowrap" aria-pressed={tab === t.k} onClick={() => go(t.k)}>
            {t.label}{t.k === "demandes" && openCount > 0 ? ` (${openCount})` : ""}
          </button>
        ))}
      </nav>

      {tab === "commandes" && <OrdersPanel data={data} openId={openOrder} onOpen={(id) => { setOpenOrder(id); window.scrollTo({ top: 0, behavior: "smooth" }); }} />}
      {tab === "demandes" && <RequestsPanel data={data} />}
      {tab === "adresses" && <AddressBook />}
      {tab === "cartes" && <CardsPanel />}
      {tab === "profil" && (
        <div className="grid gap-6 md:grid-cols-2">
          <form onSubmit={save} className="sticker blob-c space-y-4 bg-white p-6">
            <h2 className="text-2xl font-bold">Mes informations</h2>
            <div><label htmlFor="ac-mail" className="mb-1 block font-bold">E-mail</label><input id="ac-mail" className="field opacity-70" value={user.email} readOnly /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="ac-prenom" className="mb-1 block font-bold">Prénom</label><input id="ac-prenom" required className="field" value={f.prenom} onChange={set("prenom")} autoComplete="given-name" /></div>
              <div><label htmlFor="ac-nom" className="mb-1 block font-bold">Nom</label><input id="ac-nom" required className="field" value={f.nom} onChange={set("nom")} autoComplete="family-name" /></div>
            </div>
            <div><label htmlFor="ac-tel" className="mb-1 block font-bold">Téléphone</label><input id="ac-tel" type="tel" inputMode="tel" className="field" value={f.tel} onChange={set("tel")} autoComplete="tel" /></div>
            {note(msg)}
            <button type="submit" aria-busy={busy === "info"} disabled={!!busy} className="btn">{busy === "info" ? "Enregistrement…" : "Enregistrer"}</button>
          </form>
          <form onSubmit={changePwd} className="sticker blob-c space-y-4 bg-white p-6">
            <h2 className="text-2xl font-bold">Mot de passe</h2>
            <div><label htmlFor="ac-pwd" className="mb-1 block font-bold">Nouveau mot de passe (8 caractères minimum)</label><input id="ac-pwd" type="password" required minLength={8} className="field" value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="new-password" /></div>
            {note(pmsg)}
            <button type="submit" aria-busy={busy === "pwd"} disabled={!!busy} className="btn btn-soft">{busy === "pwd" ? "Modification…" : "Changer"}</button>
          </form>
        </div>
      )}
    </div>
  );
}
