"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Eye, LifeBuoy, Loader2, X } from "lucide-react";
import { viderLesEtatsDuCompte } from "@/lib/identite/vider-le-navigateur";
import { diffuserSession } from "@/lib/auth/session-channel";

/**
 * **Voir comme** (chantier 0.16), côté navigateur.
 *
 * - dans le menu de l'avatar : *Voir comme › Élève · Professeur · Colleur*,
 *   pour le superStaff et l'admin ;
 * - le bandeau, tant qu'on regarde : qui l'on voit, et *Terminer*.
 *
 * Entrer et sortir changent le compte de la session : la page se recharge,
 * vidée d'abord des états du compte précédent.
 */
type Vue = "eleve" | "prof" | "colleur" | "scolarite";

interface Etat {
  regarde: { adresse: string; nom: string; demonstration: boolean; finLe: string } | null;
  offres: Vue[];
}

const ACCUEIL: Record<Vue, string> = { eleve: "/fr/sis", prof: "/fr/lms", colleur: "/fr/lms/colles", scolarite: "/fr/sis/colloscope" };

/** L'état, lu une fois par page : le compte d'une page ne change qu'en la rechargeant. */
let etatDeLaPage: Promise<Etat | null> | null = null;
function lireLEtat(): Promise<Etat | null> {
  etatDeLaPage ??= fetch("/api/identite/voir-comme/etat", { credentials: "same-origin" })
    .then(async (r) => {
      if (r.ok) return (await r.json()) as Etat;
      // Plus de session : une session « voir comme » échue, peut-être. La
      // session gardée de qui regardait lui est rendue, et la page repart.
      if (r.status === 401) {
        const s = await fetch("/api/identite/voir-comme/sortir", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
        if (s?.ok && ((await s.json().catch(() => ({}))) as { rendue?: boolean }).rendue) {
          viderLesEtatsDuCompte();
          window.location.reload();
        }
      }
      return null;
    })
    .catch(() => null);
  return etatDeLaPage;
}

/** Vrai dans une session « voir comme » : le rail n'offre que le SIS et le LMS. */
export function useEnVue(): boolean {
  const [enVue, setEnVue] = useState(false);
  useEffect(() => {
    void lireLEtat().then((e) => setEnVue(!!e?.regarde));
  }, []);
  return enVue;
}

/**
 * Le compte de la page change : ses états persistés partent **avant** de
 * quitter la page, et les autres onglets — qui partagent le cookie — le
 * savent et se rechargent (0.15.1).
 */
function recharger(chemin: string) {
  viderLesEtatsDuCompte();
  diffuserSession({ type: "identite", scope: "all" });
  window.location.replace(chemin);
}

export function MenuVoirComme({ onChoix }: { onChoix: () => void }) {
  const t = useTranslations("sidebar");
  const [offres, setOffres] = useState<Vue[]>([]);
  const [enCours, setEnCours] = useState<Vue | null>(null);

  useEffect(() => {
    void lireLEtat().then((e) => setOffres(e?.offres ?? []));
  }, []);

  if (!offres.length) return null;

  const entrer = async (vue: Vue) => {
    setEnCours(vue);
    const r = await fetch("/api/identite/voir-comme/entrer", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ demonstration: vue }),
    }).catch(() => null);
    if (!r?.ok) return setEnCours(null);
    onChoix();
    recharger(ACCUEIL[vue]);
  };

  return (
    <div className="border-t border-border px-3 py-2">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground" title={t("voir_comme_aide")}>
        <Eye className="h-3.5 w-3.5" />
        {t("voir_comme")}
      </div>
      <div className="flex flex-wrap gap-1">
        {offres.map((v) => (
          <button
            key={v}
            type="button"
            role="menuitem"
            disabled={!!enCours}
            onClick={() => void entrer(v)}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50"
          >
            {enCours === v && <Loader2 className="h-3 w-3 animate-spin" />}
            {t(`voir_comme_${v}`)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function BandeauVoirComme() {
  const t = useTranslations("sidebar");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [sortie, setSortie] = useState(false);

  useEffect(() => {
    void lireLEtat().then(setEtat);
  }, []);

  if (!etat?.regarde) return null;

  const terminer = async () => {
    setSortie(true);
    // Better Auth exige un corps JSON, même vide.
    await fetch("/api/identite/voir-comme/sortir", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
    recharger("/fr/sis");
  };

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-[70] mx-auto flex w-fit max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-amber-500/60 bg-amber-100 px-3 py-1.5 text-sm text-amber-950 shadow-lg md:bottom-4 dark:bg-amber-950 dark:text-amber-100"
    >
      <Eye className="h-4 w-4 flex-none" />
      <span className="min-w-0 truncate" title={etat.regarde.adresse}>
        {t(etat.regarde.demonstration ? "voir_comme_demonstration" : "voir_comme_assistance", { nom: etat.regarde.nom })}
      </span>
      <button type="button" onClick={() => void terminer()} disabled={sortie} className="inline-flex flex-none items-center gap-1 rounded-full bg-amber-950/10 px-2 py-0.5 text-xs font-medium hover:bg-amber-950/20 disabled:opacity-50 dark:bg-amber-100/10">
        {sortie ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
        {t("voir_comme_terminer")}
      </button>
    </div>
  );
}

/**
 * **L'accord d'assistance** (lot 6), dans le menu de compte : la personne
 * ouvre l'accès pour une durée, voit son échéance, le retire.
 */
export function MenuAssistance() {
  const t = useTranslations("sidebar");
  const [etat, setEtat] = useState<{ possible: boolean; echeance: string | null } | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    void fetch("/api/identite/assistance/etat", { credentials: "same-origin" })
      .then(async (r) => (r.ok ? setEtat(await r.json()) : null))
      .catch(() => null);
  }, []);

  if (!etat?.possible) return null;

  const agir = async (chemin: string, corps?: object) => {
    setEnCours(true);
    const r = await fetch(`/api/identite/assistance/${chemin}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corps ?? {}),
    }).catch(() => null);
    if (r?.ok) {
      const j = (await r.json()) as { echeance?: string };
      setEtat({ possible: true, echeance: j.echeance ?? null });
    }
    setEnCours(false);
  };

  const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)} ${mural.slice(11, 16)}`;

  return (
    <div className="border-t border-border px-3 py-2">
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground" title={t("assistance_aide")}>
        <LifeBuoy className="h-3.5 w-3.5" />
        {etat.echeance ? t("assistance_jusqua", { quand: quand(etat.echeance) }) : t("assistance")}
      </div>
      <div className="flex flex-wrap gap-1">
        {etat.echeance ? (
          <button type="button" role="menuitem" disabled={enCours} onClick={() => void agir("retirer")} className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-50">
            {t("assistance_retirer")}
          </button>
        ) : (
          [1, 4, 24].map((h) => (
            <button key={h} type="button" role="menuitem" disabled={enCours} onClick={() => void agir("ouvrir", { heures: h })} className="rounded-md border border-border px-2 py-1 text-xs tabular-nums hover:bg-muted disabled:opacity-50">
              {t("assistance_heures", { n: h })}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/**
 * **Voir comme une personne** (lot 7), sur sa fiche : à l'admin, tant que la
 * personne a ouvert l'accès. Sinon, rien ne s'affiche.
 */
export function BoutonVoirCommeLaPersonne({ adresse }: { adresse: string }) {
  const t = useTranslations("sidebar");
  const [echeance, setEcheance] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    void fetch(`/api/identite/voir-comme/accord?adresse=${encodeURIComponent(adresse)}`, { credentials: "same-origin" })
      .then(async (r) => (r.ok ? setEcheance(((await r.json()) as { echeance: string | null }).echeance) : null))
      .catch(() => null);
  }, [adresse]);

  if (!echeance) return null;

  const entrer = async () => {
    setEnCours(true);
    const r = await fetch("/api/identite/voir-comme/entrer", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ adresse }),
    }).catch(() => null);
    if (!r?.ok) return setEnCours(false);
    recharger("/fr/sis");
  };

  return (
    <button
      type="button"
      onClick={() => void entrer()}
      disabled={enCours}
      title={t("assistance_jusqua", { quand: `${echeance.slice(8, 10)}/${echeance.slice(5, 7)} ${echeance.slice(11, 16)}` })}
      className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/60 px-2 py-1 text-sm hover:bg-muted disabled:opacity-50"
    >
      {enCours ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
      {t("voir_comme")}
    </button>
  );
}

/**
 * **Les sessions ouvertes sur mon compte** (lot 8), dans *Ma fiche* — quand,
 * par qui. Rien, s'il n'y en a jamais eu.
 */
export function HistoriqueAssistance() {
  const t = useTranslations("sidebar");
  const [sessions, setSessions] = useState<Array<{ quand: string | null; par: string | null; fermee: boolean }>>([]);

  useEffect(() => {
    void fetch("/api/identite/assistance/historique", { credentials: "same-origin" })
      .then(async (r) => (r.ok ? setSessions(((await r.json()) as { sessions: typeof sessions }).sessions) : null))
      .catch(() => null);
  }, []);

  if (!sessions.length) return null;

  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <LifeBuoy className="h-4 w-4 text-muted-foreground" />
        {t("assistance_historique")}
      </h3>
      <ul className="space-y-0.5 text-sm">
        {sessions.map((s, i) => (
          <li key={i} className="flex flex-wrap gap-x-3">
            <span className="tabular-nums text-muted-foreground">{s.quand ? `${s.quand.slice(8, 10)}/${s.quand.slice(5, 7)} ${s.quand.slice(11, 16)}` : "—"}</span>
            <span>{s.par}</span>
            <span className="text-muted-foreground">{t(s.fermee ? "assistance_fermee" : "assistance_ouverte")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
