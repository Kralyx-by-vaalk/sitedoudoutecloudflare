"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_TEMPLATES, fillTemplate, KIND_HINT, KIND_LABEL, KINDS, VARIABLES, type EmailTemplate, type Kind } from "@/lib/support-types";
import Spinner from "../Spinner";
import { Card, Check } from "./ui";

type Data = { templates: Record<Kind, EmailTemplate>; mailConfigured: boolean; fallbackTo: string };
const SAMPLE = { prenom: "Camille", numero: "DEM-7K2QX9", commande: "EDEN-ABC234", type: "", site: "votre boutique" };

function Editor({ kind, t, fallbackTo, mailOk, onSaved, say }: { kind: Kind; t: EmailTemplate; fallbackTo: string; mailOk: boolean; onSaved: (t: EmailTemplate) => void; say: (ok: boolean, t: string) => void }) {
  const [f, setF] = useState(t);
  const [testTo, setTestTo] = useState(t.adminTo.split(",")[0].trim() || fallbackTo);
  const [busy, setBusy] = useState<"" | "save" | "test">("");
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLTextAreaElement>(null);
  const dirty = JSON.stringify(f) !== JSON.stringify(t);
  // L'adresse a pu être changée pour tous les types d'un coup : on la reprend ici.
  useEffect(() => { setF((cur) => (cur.adminTo === t.adminTo ? cur : { ...cur, adminTo: t.adminTo })); }, [t.adminTo]);

  const insert = (v: string) => {
    const el = body.current;
    const at = el?.selectionStart ?? f.body.length;
    const end = el?.selectionEnd ?? at;
    setF({ ...f, body: f.body.slice(0, at) + v + f.body.slice(end) });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + v.length, at + v.length); });
  };
  const call = async (method: "PUT" | "POST", payload: Record<string, unknown>) => {
    const r = await fetch("/api/admin/emails", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error ?? "Une erreur est survenue.");
    return d;
  };
  const save = async () => {
    setBusy("save");
    try { const d = await call("PUT", { ...f, key: kind }); onSaved(d.template); setF(d.template); say(true, "E-mails enregistrés ✓"); } catch (e) { say(false, (e as Error).message); }
    setBusy("");
  };
  const test = async () => {
    setBusy("test");
    try { if (dirty) await save(); await call("POST", { key: kind, to: testTo }); say(true, `E-mail de test envoyé à ${testTo} ✓`); } catch (e) { say(false, (e as Error).message); }
    setBusy("");
  };
  const vars = { ...SAMPLE, type: KIND_LABEL[kind].toLowerCase() };

  return (
    <Card title={KIND_LABEL[kind]} hint={KIND_HINT[kind]} action={<button type="button" className="min-h-[44px] font-bold underline underline-offset-4" aria-expanded={open} onClick={() => setOpen((o) => !o)}>{open ? "Replier" : "Modifier"}</button>}>
      <p className="text-sm text-ink-soft">
        Reçue sur : <strong className="text-ink">{f.notifyAdmin ? f.adminTo || `${fallbackTo || "—"} (par défaut)` : "pas d'e-mail (visible seulement dans Demandes)"}</strong> · Confirmation client : <strong className="text-ink">{f.sendCustomer ? "oui" : "non"}</strong>
      </p>
      {open && (
        <div className="mt-4 space-y-4 border-t border-ink/10 pt-4">
          <div>
            <label htmlFor={`to-${kind}`} className="mb-1 block font-bold">À quelle adresse recevoir ces demandes ?</label>
            <input id={`to-${kind}`} type="text" inputMode="email" className="field" value={f.adminTo} onChange={(e) => setF({ ...f, adminTo: e.target.value })} placeholder={fallbackTo || "vous@exemple.fr"} />
            <p className="mt-1 text-sm text-ink-soft">Laissez vide pour l&rsquo;adresse par défaut{fallbackTo ? ` (${fallbackTo})` : ""}. Plusieurs adresses : séparez-les par une virgule.</p>
          </div>
          <Check checked={f.notifyAdmin} onChange={(v) => setF({ ...f, notifyAdmin: v })} title="Me prévenir par e-mail" hint="Un e-mail arrive à cette adresse à chaque demande de ce type. Répondre à cet e-mail écrit directement au client." />
          <Check checked={f.sendCustomer} onChange={(v) => setF({ ...f, sendCustomer: v })} title="Envoyer une confirmation au client" hint="Message automatique envoyé dès que le client fait sa demande." />
          {f.sendCustomer && (
            <div className="space-y-3 rounded-2xl bg-lavender/40 p-3">
              <div>
                <label htmlFor={`sub-${kind}`} className="mb-1 block font-bold">Objet</label>
                <input id={`sub-${kind}`} className="field" value={f.subject} maxLength={200} onChange={(e) => setF({ ...f, subject: e.target.value })} />
              </div>
              <div>
                <label htmlFor={`body-${kind}`} className="mb-1 block font-bold">Message</label>
                <textarea id={`body-${kind}`} ref={body} rows={9} className="field !rounded-2xl" value={f.body} maxLength={4000} onChange={(e) => setF({ ...f, body: e.target.value })} />
                <div className="mt-2 flex flex-wrap gap-2" aria-label="Insérer une variable">
                  {VARIABLES.map((v) => <button key={v.k} type="button" title={v.d} className="chip !min-h-[36px] !px-3 !text-sm" onClick={() => insert(v.k)}>{v.k}</button>)}
                </div>
              </div>
              <div className="rounded-2xl border border-ink/10 bg-white p-3">
                <p className="mb-1 text-xs font-bold text-ink-soft">Aperçu avec un exemple</p>
                <p className="font-bold">{fillTemplate(f.subject, vars)}</p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{fillTemplate(f.body, vars)}</p>
              </div>
              <button type="button" className="min-h-[44px] text-sm font-bold underline underline-offset-4" onClick={() => setF({ ...f, subject: DEFAULT_TEMPLATES[kind].subject, body: DEFAULT_TEMPLATES[kind].body })}>Rétablir le texte d&rsquo;origine</button>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <button type="button" className="btn btn-mint !min-h-[44px]" disabled={!dirty || !!busy} aria-busy={busy === "save"} onClick={() => void save()}>{busy === "save" ? "Enregistrement…" : "Enregistrer"}</button>
            <div className="flex flex-wrap items-center gap-2">
              <input type="email" className="field !w-64" value={testTo} onChange={(e) => setTestTo(e.target.value)} aria-label="Envoyer un test à" placeholder="Envoyer un test à…" />
              <button type="button" className="btn btn-soft !min-h-[44px] !px-4 !text-sm" disabled={!!busy || !testTo || !mailOk} aria-busy={busy === "test"} onClick={() => void test()}>{busy === "test" ? "Envoi…" : "Envoyer un test"}</button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

/** Onglet « E-mails » : pour chaque type de demande, où elle arrive et quel message automatique le client reçoit. */
function DefaultAddress({ current, fallbackTo, onApplied, say }: { current: string; fallbackTo: string; onApplied: (t: Record<Kind, EmailTemplate>) => void; say: (ok: boolean, t: string) => void }) {
  const [v, setV] = useState(current);
  const [busy, setBusy] = useState(false);
  const apply = async () => {
    if (v.trim() && !window.confirm(`Recevoir TOUTES les demandes (${KINDS.length} types) sur « ${v.trim()} » ? Les adresses choisies une par une seront remplacées.`)) return;
    setBusy(true);
    try {
      const r = await fetch("/api/admin/emails", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ adminTo: v }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error ?? "Une erreur est survenue.");
      onApplied(d.templates);
      setV(d.templates[KINDS[0]].adminTo);
      say(true, v.trim() ? "Adresse appliquée à tous les types ✓" : "Retour à l'adresse par défaut du serveur ✓");
    } catch (e) { say(false, (e as Error).message); }
    setBusy(false);
  };
  return (
    <Card title="Adresse de réception pour tout" hint="Une seule adresse pour recevoir toutes les demandes, sans les régler une par une.">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="all-to" className="mb-1 block font-bold">Adresse(s) e-mail</label>
          <input id="all-to" type="text" inputMode="email" className="field" value={v} onChange={(e) => setV(e.target.value)} placeholder={fallbackTo || "vous@exemple.fr"} />
        </div>
        <button type="button" className="btn btn-mint !min-h-[44px]" disabled={busy} aria-busy={busy} onClick={() => void apply()}>{busy ? "Application…" : "Appliquer à tous"}</button>
      </div>
      <p className="mt-2 text-sm text-ink-soft">Plusieurs adresses : séparez-les par une virgule. Champ vide + « Appliquer à tous » = retour à l&rsquo;adresse du serveur{fallbackTo ? ` (${fallbackTo})` : ""}. Vous pouvez ensuite changer un type en particulier dans sa carte ci-dessous.</p>
    </Card>
  );
}

export default function EmailsAdmin({ say }: { say: (ok: boolean, t: string) => void }) {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let live = true;
    fetch("/api/admin/emails", { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) }))
      .then(({ ok, j }) => { if (!live) return; if (!ok) setErr(j.error ?? "Impossible de charger les réglages."); else setD(j); })
      .catch(() => live && setErr("Impossible de charger les réglages."));
    return () => { live = false; };
  }, []);

  if (!d) return err ? <p className="rounded-2xl bg-rose p-4 font-bold">{err}</p> : <p className="flex items-center justify-center gap-2 py-16 text-ink-soft"><Spinner />Chargement…</p>;

  return (
    <div className="space-y-4">
      <p className={`rounded-2xl p-3 text-sm font-bold ${d.mailConfigured ? "bg-mint" : "bg-butter"}`}>
        {d.mailConfigured ? `Envoi d'e-mails actif. Adresse par défaut pour recevoir les demandes : ${d.fallbackTo || "non définie"}.` : "L'envoi d'e-mails n'est pas encore configuré (SMTP_HOST, SMTP_USER et SMTP_PASS dans Vercel). Les demandes restent visibles dans l'onglet Demandes, mais aucun e-mail ne part."}
      </p>
      <p className="text-ink-soft">Choisissez, pour chaque type de demande, l&rsquo;adresse qui la reçoit et le message de confirmation envoyé automatiquement au client.</p>
      <DefaultAddress current={d.templates[KINDS[0]].adminTo} fallbackTo={d.fallbackTo} onApplied={(templates) => setD((cur) => (cur ? { ...cur, templates } : cur))} say={say} />
      {KINDS.map((k) => (
        <Editor key={k} kind={k} t={d.templates[k]} fallbackTo={d.fallbackTo} mailOk={d.mailConfigured} onSaved={(t) => setD((cur) => (cur ? { ...cur, templates: { ...cur.templates, [k]: t } } : cur))} say={say} />
      ))}
      <Card title="À venir : e-mails de commande" hint="Commande expédiée, livrée… : on les ajoutera ici, au même endroit, quand tu voudras." >
        <p className="text-sm text-ink-soft">Rien à faire pour l&rsquo;instant.</p>
      </Card>
    </div>
  );
}
