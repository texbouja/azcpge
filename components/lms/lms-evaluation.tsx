"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, ClipboardCheck, Download, Info, Loader2, Lock, LockOpen, Mail, MessageSquare, ScrollText, Send, type LucideIcon } from "lucide-react";
import { OeilPdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { PlancheHtml, type DepotLisible } from "@/components/lms/planche-html";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { FenetreDeLEleve } from "@/components/sis/fenetre-de-l-eleve";
import { Fil } from "@/components/fils/fil";

/**
 * **L'évaluation d'une colle** (chantier 0.22, lot 7) — un carrousel, une
 * fiche par élève : l'absence, ou une note par rubrique de la grille, et les
 * observations. **L'absence est l'appel de la séance** (Sadik, 30 sept.) :
 * la case l'écrit dans *Absences* du SIS, où elle se justifie et se compte ;
 * un absent n'est pas évalué. On passe d'une fiche à l'autre par les flèches, les noms, ou
 * d'un glissé sur téléphone ; un seul Enregistrer pour toutes les fiches
 * changées. La note est la somme des rubriques : elle se montre, elle ne se
 * saisit pas.
 *
 * **Le rapport** (lot 8) : celui de l'élève affiché, en PDF, et l'envoi de
 * ceux qui ne sont jamais partis ou ont changé depuis — de l'adresse du
 * colleur à celle de chaque élève.
 */
interface Rubrique {
  id: string;
  libelle: string;
  maximum: number;
}

interface Eleve {
  id: string;
  nom: string;
  /** Absent à l'appel de la séance. */
  absent: boolean;
  evaluation: { observations: string | null; notes: Record<string, number>; note: number | null; entiere: boolean; rapportEnvoyeLe: string | null; rapportAEnvoyer: boolean } | null;
}

/** Ce que la zone « Informations » montre. */
interface Infos {
  matiere: string;
  colleur: string;
  creneau: string;
  salle: string | null;
  groupe: string | null;
  programme: string | null;
}

type ZoneId = "infos" | "enonce" | "evaluation" | "fil";

/**
 * **Une zone pliable** de la fiche (lot 7.2, sur le modèle d'AZprose) : son
 * en-tête se clique pour la plier ; ce qu'elle résume (l'état, le total) reste
 * dans l'en-tête, pliée ou non.
 */
/**
 * Une zone de la modale. `actions` : des boutons de la barre de titre, hors
 * du bouton qui la plie — un bouton ne se pose pas dans un bouton.
 * `affleurant` : le contenu porte sa propre marge (l'énoncé composé) ; la
 * zone n'en ajoute pas sur un petit écran.
 */
function Zone({
  titre,
  icone: Icone,
  pliee,
  onBasculer,
  droite,
  actions,
  affleurant,
  children,
}: {
  titre: string;
  icone: LucideIcon;
  pliee: boolean;
  onBasculer: () => void;
  droite?: React.ReactNode;
  actions?: React.ReactNode;
  affleurant?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-border">
      <div className="flex items-center bg-muted/40">
        <button type="button" onClick={onBasculer} aria-expanded={!pliee} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-start hover:bg-muted">
          <Icone className="w-4 h-4 shrink-0 text-primary" />
          <span className="text-sm font-semibold">{titre}</span>
          <span className="ms-auto flex items-center gap-2">{droite}</span>
          <ChevronDown className={cn("w-4 h-4 shrink-0 text-muted-foreground transition-transform", pliee && "-rotate-90")} />
        </button>
        {actions && !pliee && <div className="flex shrink-0 items-center gap-0.5 border-s border-border px-1">{actions}</div>}
      </div>
      {!pliee && <div className={cn("border-t border-border", affleurant ? "p-0 sm:p-3" : "p-3")}>{children}</div>}
    </section>
  );
}

/** Ce que `GET /api/lms/colles/planches/enonces` rend (0.19). */
interface PlancheEnregistree {
  texte: string;
  depots: DepotLisible[];
  lmsId: string | null;
}

interface Reponse {
  infos: Infos;
  /** `a_venir`, `ouverte` (du début du créneau à la clôture), `close`. */
  etat: "a_venir" | "ouverte" | "close";
  ouverte: boolean;
  /** Close, son colleur ou la direction la rouvre pour la corriger (0.22.18). */
  rouvrable?: boolean;
  /** La direction, sur la colle d'un autre. */
  parLaDirection?: boolean;
  /** Avant la mise en service : ni appel, ni fiche exigée de chacun pour clore. */
  avantLaMiseEnService?: boolean;
  /** La voie du colleur (0.22.2) : publier à la clôture, ou à son geste. */
  voie: "intention" | "fin_de_semaine";
  /** Faux : le colleur ne joint pas ses énoncés — la case envoie les PDF, sans énoncé (11 nov. 2026). */
  enonces?: boolean;
  publication: { publieLe: string; enonceALEcran: boolean } | null;
  /** L'heure murale où elle se ferme d'elle-même (24 h après la fin). */
  /** Aucune tant que le délai de clôture est suspendu. */
  echeance: string | null;
  appelFait: boolean;
  /** La séance de la colle, dont l'appel porte les absences. */
  seanceId: string;
  bareme: number;
  grille: Rubrique[];
  /** Les grilles de la matière, et celle de la colle (0.22.12) — choisie par colle, figée à la clôture. */
  grilles: Array<{ id: string; nom: string | null; parDefaut: boolean; bareme: number }>;
  grilleId: string | null;
  eleves: Eleve[];
}

/** Ce que le colleur a sous les yeux pour un élève : les notes telles que tapées. */
interface Fiche {
  absent: boolean;
  notes: Record<string, string>;
  observations: string;
  change: boolean;
  enregistree: boolean;
}

/** Une note tapée, virgule ou point, **par quarts de point** — nulle sinon. */
const lire = (v: string | undefined) => {
  const t = (v ?? "").trim().replace(",", ".");
  return t === "" || !/^\d+(\.(0|00|25|5|50|75))?$/.test(t) ? null : Number(t);
};

const noteValide = (v: string | undefined, r: Rubrique) => {
  const n = lire(v);
  return n !== null && n <= r.maximum;
};

const entiere = (f: Fiche, grille: Rubrique[]) => f.absent || grille.every((r) => noteValide(f.notes[r.id], r));

/** Une note tapée hors des quarts de point ou du barème : le brouillon attend qu'on la corrige. */
const fautive = (f: Fiche, grille: Rubrique[]) => grille.some((r) => (f.notes[r.id] ?? "").trim() !== "" && !noteValide(f.notes[r.id], r));

export function LmsEvaluation({
  creneauId,
  semaine,
  entete,
  onFerme,
}: {
  creneauId: string;
  semaine: string;
  /** La barre de l'écran de travail (0.22.5) : elle reçoit de quoi partir sans rien perdre. */
  entete: (partir: (suite: () => void) => void) => React.ReactNode;
  onFerme: () => void;
}) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [fiches, setFiches] = useState<Record<string, Fiche>>({});
  const [rang, setRang] = useState(0);
  /** La carte de l'élève, ouverte sur son nom (0.04.10). */
  const [carte, setCarte] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState<{ envoyes: number; echecs: number } | null>(null);
  /** La case de la publication : l’énoncé à l’écran de l’élève — et le rapport complet (0.22.2). */
  const [enonce, setEnonce] = useState(false);
  // Gardé d'un élève à l'autre : le colleur choisit sa lecture une fois.
  const depart = useRef<number | null>(null);
  /** Les zones pliées : elles le restent d'un élève à l'autre. */
  const [pliees, setPliees] = useState<Record<ZoneId, boolean>>({ infos: false, enonce: false, evaluation: false, fil: true });
  const basculer = (z: ZoneId) => setPliees((p) => ({ ...p, [z]: !p[z] }));
  /** Les énoncés de chaque élève, composés une fois : une image, ou pourquoi il n'y en a pas. */
  /** La planche enregistrée de chaque élève, à rendre en HTML (0.19) ; ou ce qui manque. */
  const [enonces, setEnonces] = useState<Record<string, { lu?: PlancheEnregistree; manque?: string }>>({});

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/colles/evaluations?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return setErreur("indisponible");
    const corps = (await r.json()) as Reponse;
    setEtat(corps);
    setFiches(
      Object.fromEntries(
        corps.eleves.map((e) => [
          e.id,
          {
            absent: e.absent,
            notes: Object.fromEntries(Object.entries(e.evaluation?.notes ?? {}).map(([k, v]) => [k, nombre(v)])),
            observations: e.evaluation?.observations ?? "",
            change: false,
            enregistree: !!e.evaluation,
          },
        ])
      )
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `nombre` ne dépend que de la langue
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  /** Relit la colle sans toucher aux fiches : la saisie en cours reste à l'écran. */
  const rafraichir = useCallback(async () => {
    const r = await apiFetch(`/api/lms/colles/evaluations?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) setEtat((await r.json()) as Reponse);
  }, [creneauId, semaine]);

  /**
   * **Les fiches sont des brouillons** (Sadik, 30 sept.) : elles s'enregistrent
   * une seconde et demie après la dernière frappe, même incomplètes. L'acte,
   * c'est *Clore*. Ce qui part est photographié à l'envoi.
   */
  const enVol = useRef<Promise<boolean> | null>(null);
  const enregistrerRef = useRef<() => Promise<boolean>>(async () => true);
  const aSauver = !!etat && Object.values(fiches).some((f) => f.change && !f.absent && !fautive(f, etat.grille));
  useEffect(() => {
    if (!aSauver || enCours || erreur) return;
    const minuteur = window.setTimeout(() => void enregistrerRef.current(), 1500);
    return () => window.clearTimeout(minuteur);
  }, [aSauver, enCours, erreur, fiches]);

  // L'onglet de l'élève affiché se voit en entier, même au bout de la rangée.
  const onglets = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onglets.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [rang, etat]);

  // Les images des énoncés se libèrent quand la modale se ferme.

  const eleveCourant = etat?.eleves[rang]?.id ?? null;
  useEffect(() => {
    if (!eleveCourant || pliees.enonce || enonces[eleveCourant]) return;
    let vivant = true;
    (async () => {
      const r = await apiFetch(`/api/lms/colles/planches/enonces?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}&eleve=${encodeURIComponent(eleveCourant)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      if (!vivant) return;
      if (!r?.ok) {
        const corps = (await r?.json().catch(() => ({}))) as { error?: string } | undefined;
        return setEnonces((e) => ({ ...e, [eleveCourant]: { manque: corps?.error ?? "indisponible" } }));
      }
      const lu = (await r.json()) as PlancheEnregistree;
      setEnonces((e) => ({ ...e, [eleveCourant]: { lu } }));
    })();
    return () => {
      vivant = false;
    };
  }, [eleveCourant, pliees.enonce, enonces, creneauId, semaine]);

  if (!etat) {
    return (
      <div className="flex h-full min-h-0 w-full flex-col bg-background">
        {entete((suite) => suite())}
        <div className="flex flex-1 items-center justify-center p-8">
          {erreur ? <p className="text-sm text-muted-foreground">{t("erreur_indisponible")}</p> : <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />}
        </div>
      </div>
    );
  }

  const { grille, eleves } = etat;
  const eleve = eleves[rang];
  const fiche = (eleve && fiches[eleve.id]) || null;
  const modifier = (changement: Partial<Fiche>) => {
    if (!eleve) return;
    setFiches((tous) => ({ ...tous, [eleve.id]: { ...tous[eleve.id], ...changement, change: true } }));
    setErreur(null);
  };
  const aller = (pas: number) => setRang((r) => Math.min(eleves.length - 1, Math.max(0, r + pas)));
  const changees = Object.entries(fiches).filter(([, f]) => f.change && !f.absent);
  /** Les fiches pas encore entières des présents : *Clore* les attend. */
  const vide = (f: Fiche) => !f.observations.trim() && Object.values(f.notes).every((v) => !(v ?? "").trim());
  const incompletes = eleves
    .filter((e) => fiches[e.id] && !fiches[e.id].absent && !entiere(fiches[e.id], grille) && !(etat?.avantLaMiseEnService && vide(fiches[e.id])))
    .map((e) => e.id);
  const fautives = eleves.filter((e) => fiches[e.id] && fautive(fiches[e.id], grille)).map((e) => e.id);
  const noteDe = (f: Fiche) => (f.absent || !grille.length || !entiere(f, grille) ? null : grille.reduce((s, r) => s + (lire(f.notes[r.id]) ?? 0), 0));

  const enregistrer = async (): Promise<boolean> => {
    if (enVol.current) return enVol.current;
    const envoyees = Object.fromEntries(changees.filter(([, f]) => !fautive(f, grille)));
    if (!Object.keys(envoyees).length) return true;
    enVol.current = (async () => {
      setEnCours(true);
      setErreur(null);
      try {
        const r = await apiFetch("/api/lms/colles/evaluations", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({
            creneauId,
            semaine,
            grilleId: etat.grilleId,
            evaluations: Object.entries(envoyees).map(([eleveId, f]) => ({
              eleveId,
              observations: f.observations,
              notes: Object.fromEntries(grille.map((rb) => [rb.id, lire(f.notes[rb.id])])),
            })),
          }),
        });
        if (!r.ok) {
          const corps = (await r.json().catch(() => ({}))) as { error?: string; eleveId?: string };
          setErreur(corps.error ?? "indisponible");
          return false;
        }
        // N'est enregistré que ce qui n'a pas bougé depuis l'envoi.
        setFiches((tous) => Object.fromEntries(Object.entries(tous).map(([id, f]) => [id, envoyees[id] && f === envoyees[id] ? { ...f, change: false, enregistree: true } : f])));
        void rafraichir();
        return true;
      } catch {
        setErreur("indisponible");
        return false;
      } finally {
        setEnCours(false);
        enVol.current = null;
      }
    })();
    return enVol.current;
  };
  enregistrerRef.current = enregistrer;

  /**
   * **Changer de grille** (0.22.12) : pour toute la colle. Les notes déjà
   * saisies appartiennent à l'autre grille et s'effacent — après confirmation.
   */
  const changerDeGrille = async (grilleId: string) => {
    if (grilleId === etat.grilleId) return;
    const notees = Object.values(fiches).some((f) => Object.values(f.notes).some((v) => v.trim() !== ""));
    if (notees && !window.confirm(t("evaluation_grille_confirmer"))) return;
    if (enVol.current) await enVol.current;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch("/api/lms/colles/evaluations", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, grilleId, evaluations: [] }),
      });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        return setErreur(corps.error ?? "indisponible");
      }
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  /** **L'absence est un acte** : la case écrit l'appel de la séance sur-le-champ. */
  const declarerAbsent = async (absent: boolean) => {
    if (!eleve) return;
    const id = eleve.id;
    setFiches((tous) => ({ ...tous, [id]: { ...tous[id], absent } }));
    const absents = eleves.filter((e) => (e.id === id ? absent : fiches[e.id]?.absent)).map((e) => e.id);
    const r = await apiFetch(`/api/sis/appel/${etat.seanceId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      // Toutes ses séances sœurs : un rattrapage de plusieurs classes est une colle (0.22.16, lot 4).
      body: JSON.stringify({ absents, ensemble: true }),
    }).catch(() => null);
    if (!r?.ok) {
      setFiches((tous) => ({ ...tous, [id]: { ...tous[id], absent: !absent } }));
      return setErreur("appel_refuse");
    }
    void rafraichir();
  };

  /** Partir attend l'enregistrement : rien ne se perd en revenant, ni en passant à la planche. */
  const fermer = async (suite: () => void = onFerme) => {
    if (enVol.current) await enVol.current;
    if (changees.some(([, f]) => !fautive(f, grille)) && !(await enregistrer())) return;
    suite();
  };

  const aEnvoyer = eleves.filter((e) => e.evaluation?.rapportAEnvoyer).length;
  /** Publiée : par le geste du colleur, ou par la clôture dans la voie de fin de semaine. */
  const publiee = !!etat?.publication || (etat?.voie === "fin_de_semaine" && etat?.etat === "close");
  const complete = publiee && aEnvoyer === 0;

  /** Le rapport de l'élève, composé : lu dans la liseuse (0.37.3) ou téléchargé. */
  const nomDuRapport = eleve ? `rapport-${semaine}-${eleve.nom.replace(/\s+/g, "-")}.pdf` : "rapport.pdf";
  const blobDuRapport = async () => {
    if (!eleve) throw new Error("sans_eleve");
    setErreur(null);
    const r = await apiFetch(`/api/lms/colles/rapports?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}&eleve=${encodeURIComponent(eleve.id)}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur(corps.error ?? "indisponible");
      throw new Error("rapport");
    }
    return r.blob();
  };
  const telechargerLeRapport = async () => {
    const blob = await blobDuRapport().catch(() => null);
    if (blob) enregistrerLeBlob(blob, nomDuRapport);
  };

  /**
   * **Clore** : le rapport est complet — chaque élève évalué ou absent. L'appel
   * se fait au passage s'il ne l'est pas encore : sans absent, il reste à
   * dire que tous étaient là.
   */
  /** Rouvrir une colle close, pour la corriger (0.22.18). */
  const rouvrir = async () => {
    if (!window.confirm(t("evaluation_rouvrir_confirmer"))) return;
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch("/api/lms/colles/evaluations/reouverture", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine }),
      });
      if (!r.ok) return setErreur(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible");
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const clore = async () => {
    if (!window.confirm(t("evaluation_clore_confirmer"))) return;
    setEnCours(true);
    setErreur(null);
    try {
      if (!etat.appelFait && !etat.avantLaMiseEnService) {
        const a = await apiFetch(`/api/sis/appel/${etat.seanceId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ absents: eleves.filter((e) => e.absent).map((e) => e.id), ensemble: true }),
        });
        if (!a.ok) return setErreur("appel_refuse");
      }
      const r = await apiFetch("/api/lms/colles/evaluations/cloture", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, enonce }),
      });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string; eleveId?: string };
        setErreur(corps.error ?? "indisponible");
        const i = eleves.findIndex((e) => e.id === corps.eleveId);
        if (i >= 0) setRang(i);
        return;
      }
      const fait = (await r.json().catch(() => ({}))) as { completion?: { envoyes: string[]; echecs: unknown[] } | null };
      if (fait.completion) setEnvoi({ envoyes: fait.completion.envoyes.length, echecs: fait.completion.echecs.length });
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  /** **Publier** (voie de l'intention) : la colle close ; la case cochée, le rapport est complet. */
  const publierLaColle = async () => {
    if (!window.confirm(t(enonce ? (etat.enonces === false ? "publication_pdf_confirmer" : "publication_complete_confirmer") : "publication_confirmer"))) return;
    setEnCours(true);
    setErreur(null);
    setEnvoi(null);
    try {
      const r = await apiFetch("/api/lms/colles/publication", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, enonce }),
      });
      if (!r.ok) return setErreur("indisponible");
      const corps = (await r.json()) as { completion: { envoyes: string[]; echecs: unknown[] } | null };
      if (corps.completion) setEnvoi({ envoyes: corps.completion.envoyes.length, echecs: corps.completion.echecs.length });
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;
  const note = fiche ? noteDe(fiche) : null;

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
        {entete((suite) => void fermer(suite))}

        <div ref={onglets} role="tablist" aria-label={t("planche_eleves")} className="flex gap-1 overflow-x-auto border-b border-border px-4 py-2">
          {eleves.map((e, i) => {
            const f = fiches[e.id];
            const n = f ? noteDe(f) : null;
            return (
              <button
                key={e.id}
                type="button"
                role="tab"
                aria-selected={rang === i}
                onClick={() => setRang(i)}
                title={incompletes.includes(e.id) ? t("evaluation_incomplete") : undefined}
                className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm", rang === i ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-muted")}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full", fautives.includes(e.id) ? "bg-red-500" : incompletes.includes(e.id) ? "bg-amber-500" : f?.enregistree || f?.change ? "bg-primary" : "bg-muted-foreground/30")} />
                {e.nom}
                {f?.absent ? <span className="text-xs text-muted-foreground">{t("evaluation_abs")}</span> : n !== null && <span className="text-xs tabular-nums text-muted-foreground">{nombre(n)}</span>}
                {f?.change && <span aria-hidden>*</span>}
                {e.evaluation?.rapportEnvoyeLe && !e.evaluation.rapportAEnvoyer && !f?.change && (
                  <Mail className="w-3 h-3 text-muted-foreground" aria-label={t("rapport_envoye")}>
                    <title>{t("rapport_envoye")}</title>
                  </Mail>
                )}
              </button>
            );
          })}
        </div>

        {eleve && fiche ? (
          <div
            className="flex-1 space-y-3 overflow-y-auto p-3 touch-pan-y sm:p-4"
            onPointerDown={(e) => (depart.current = e.pointerType === "touch" ? e.clientX : null)}
            onPointerUp={(e) => {
              if (depart.current === null) return;
              const dx = e.clientX - depart.current;
              depart.current = null;
              if (Math.abs(dx) > 60) aller(dx < 0 ? 1 : -1);
            }}
          >
            {/* **L'élève, en tête**, hors de tout cadre (Sadik, 30 sept.) : son nom
                est ce que la fiche dit d'abord ; la matière dessous. */}
            <div className="flex items-center gap-1 pb-1">
              <button type="button" onClick={() => aller(-1)} disabled={rang === 0} aria-label={t("evaluation_precedent")} title={t("evaluation_precedent")} className="shrink-0 rounded-md p-1.5 hover:bg-muted disabled:opacity-30">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => setCarte(eleve.id)} title={t("colles_carte_de_l_eleve")} className="block max-w-full truncate text-start text-2xl font-bold leading-tight tracking-tight hover:underline sm:text-3xl">{eleve.nom}</button>
                {carte && <FenetreDeLEleve personneId={carte} onFerme={() => setCarte(null)} />}
                <span className="mt-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">{etat.infos.matiere}</span>
              </div>
              <button type="button" onClick={() => aller(1)} disabled={rang === eleves.length - 1} aria-label={t("evaluation_suivant")} title={t("evaluation_suivant")} className="shrink-0 rounded-md p-1.5 hover:bg-muted disabled:opacity-30">
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* **Au large, deux colonnes** (0.22.5) : l'énoncé à gauche, tenu à
                l'écran pendant qu'on note ; à droite, la colle, la note, le fil.
                Plus étroit, l'ordre reste celui de la lecture. */}
            <div className="mx-auto max-w-3xl space-y-3 xl:grid xl:max-w-none xl:grid-cols-2 xl:items-start xl:gap-x-4 xl:gap-y-3 xl:space-y-0 xl:[grid-auto-flow:dense]">
            <div className="xl:col-start-2">
            <Zone
              titre={t("evaluation_zone_infos")}
              icone={Info}
              pliee={pliees.infos}
              onBasculer={() => basculer("infos")}
              droite={
                /* L'état, comme une donnée : à venir, ouverte jusqu'à son échéance, close. */
                <span className="text-xs tabular-nums text-muted-foreground">
                  {etat.etat === "a_venir"
                    ? t("evaluation_a_venir")
                    : etat.etat === "close"
                      ? t("evaluation_close")
                      : etat.echeance
                        ? t("evaluation_ouverte_jusqu", { quand: `${etat.echeance.slice(8, 10)}/${etat.echeance.slice(5, 7)} ${etat.echeance.slice(11, 16)}` })
                        : t("evaluation_ouverte")}
                </span>
              }
            >
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                {(
                  [
                    ["programme", etat.infos.programme],
                    ["colleur", etat.infos.colleur],
                    ["creneau", etat.infos.creneau],
                    ["salle", etat.infos.salle],
                    ["groupe", etat.infos.groupe],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([cle, v]) => (
                    <div key={cle} className={cn("min-w-0", cle === "programme" && "col-span-2 sm:col-span-3")}>
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{t(`evaluation_info_${cle}`)}</dt>
                      <dd className="truncate">{v}</dd>
                    </div>
                  ))}
              </dl>
            </Zone>

            </div>
            <div className="xl:sticky xl:top-0 xl:col-start-1 xl:row-span-3 xl:row-start-1">
            <Zone
              titre={t("evaluation_zone_enonce")}
              icone={ScrollText}
              pliee={pliees.enonce}
              onBasculer={() => basculer("enonce")}
              affleurant
            >
              {enonces[eleve.id]?.lu ? (
                <PlancheHtml texte={enonces[eleve.id].lu!.texte} depots={enonces[eleve.id].lu!.depots} compte={enonces[eleve.id].lu!.lmsId} className="px-1" />
              ) : enonces[eleve.id]?.manque ? (
                <p className="text-sm text-muted-foreground">{t(enonces[eleve.id].manque === "sans_planche" ? "evaluation_sans_planche" : "erreur_indisponible")}</p>
              ) : (
                <Loader2 className="mx-auto w-5 h-5 animate-spin text-muted-foreground" />
              )}
            </Zone>

            </div>
            <div className="xl:col-start-2">
            <Zone
              titre={t("evaluation_zone_evaluation")}
              icone={ClipboardCheck}
              pliee={pliees.evaluation}
              onBasculer={() => basculer("evaluation")}
              droite={
                fiche.absent ? (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">{t("evaluation_abs")}</span>
                ) : grille.length > 0 ? (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-primary">
                    {note === null ? "—" : nombre(note)} / {nombre(etat.bareme)}
                  </span>
                ) : null
              }
            >
              <fieldset disabled={!etat.ouverte} className="space-y-3">
                {etat.grilles.length > 1 && (
                  <select
                    value={etat.grilleId ?? ""}
                    onChange={(e) => void changerDeGrille(e.target.value)}
                    disabled={enCours}
                    aria-label={t("evaluation_grille")}
                    title={t("evaluation_grille")}
                    className="w-full max-w-xs rounded-md border border-border bg-background px-2 py-1 text-sm"
                  >
                    {etat.grilles.map((g, i) => (
                      <option key={g.id} value={g.id}>
                        {`${g.nom || `${t("evaluation_grille")} ${i + 1}`} · /${nombre(g.bareme)}`}
                      </option>
                    ))}
                  </select>
                )}

                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={fiche.absent} onChange={(e) => void declarerAbsent(e.target.checked)} className="h-4 w-4" />
                  {t("evaluation_absent")}
                </label>

                {!fiche.absent && grille.length === 0 && <p className="text-sm text-muted-foreground">{t("evaluation_sans_grille")}</p>}

                {/* **Compacte** : trois rubriques par ligne ; au téléphone, le
                    libellé passe au-dessus de sa note pour se lire en entier. */}
                {!fiche.absent && grille.length > 0 && (
                  <div className="grid grid-cols-3 gap-x-3 gap-y-2 sm:gap-x-4">
                    {grille.map((r) => {
                      const v = fiche.notes[r.id] ?? "";
                      const faute = v.trim() !== "" && !noteValide(v, r);
                      return (
                        <label key={r.id} className="flex min-w-0 flex-col gap-0.5 text-sm sm:flex-row sm:items-center sm:gap-1.5">
                          <span className="min-w-0 text-xs leading-tight text-muted-foreground sm:flex-1 sm:truncate sm:text-sm sm:text-foreground" title={r.libelle}>{r.libelle}</span>
                          <span className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={v}
                            onChange={(e) => modifier({ notes: { ...fiche.notes, [r.id]: e.target.value } })}
                            aria-invalid={faute}
                            className={cn("w-12 rounded-md border bg-background px-1.5 py-1 text-end tabular-nums", faute ? "border-red-500" : "border-border")}
                          />
                          <span className="w-6 text-xs tabular-nums text-muted-foreground">/{nombre(r.maximum)}</span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("evaluation_observations")}</span>
                  <textarea dir="auto" value={fiche.observations} disabled={fiche.absent} onChange={(e) => modifier({ observations: e.target.value })} rows={3} maxLength={4000} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
                </label>
              </fieldset>
            </Zone>

            </div>
            <div className="xl:col-start-2">
            {/* **Le fil de l'élève** (0.22.2, lot 5) : ce qu'il écrit sous sa colle. */}
            <Zone titre={t("fil_de_colle")} icone={MessageSquare} pliee={pliees.fil} onBasculer={() => basculer("fil")}>
              <Fil key={eleve.id} adresse={`/api/lms/colles/fil/${encodeURIComponent(etat.seanceId)}?eleve=${encodeURIComponent(eleve.id)}`} />
            </Zone>
            </div>
            </div>
          </div>
        ) : (
          <p className="p-6 text-sm text-muted-foreground">{t("colles_aucune_semaine")}</p>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {etat.ouverte && etat.voie === "fin_de_semaine" && !etat.parLaDirection && (
            <label className="inline-flex items-center gap-1.5 text-sm" title={t(etat.enonces === false ? "publication_pdf_titre" : "publication_enonce_titre")}>
              <input type="checkbox" checked={enonce} onChange={(e) => setEnonce(e.target.checked)} disabled={enCours} />
              {t(etat.enonces === false ? "publication_pdf" : "publication_enonce")}
            </label>
          )}
          {etat.ouverte && (
            <button
              type="button"
              onClick={clore}
              disabled={enCours || aSauver || incompletes.length > 0}
              title={t("evaluation_clore_titre")}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
            >
              <Lock className="w-4 h-4" />
              {t("evaluation_clore")}
            </button>
          )}
          {etat.rouvrable && (
            <button
              type="button"
              onClick={() => void rouvrir()}
              disabled={enCours}
              title={t("evaluation_rouvrir_titre")}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
            >
              <LockOpen className="w-4 h-4" />
              {t("evaluation_rouvrir")}
            </button>
          )}
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          {!cleErreur && !envoi && (enCours || aSauver) && (
            <span className="me-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t("planche_enregistrement")}
            </span>
          )}
          {!cleErreur && envoi && (
            <span className="me-auto text-xs tabular-nums text-muted-foreground">
              {t("rapports_envoyes", { n: envoi.envoyes })}
              {envoi.echecs > 0 && <span className="text-red-500"> · {t("rapports_echecs", { n: envoi.echecs })}</span>}
            </span>
          )}
          {eleve && (
            <OeilPdf
              titre={t("rapport_titre")}
              cle={`rapport:${creneauId}:${semaine}:${eleve.id}`}
              nomDuFichier={nomDuRapport}
              charger={blobDuRapport}
              disabled={!eleve.evaluation?.entiere || !!fiche?.change || !!fiche?.absent}
              className="border border-border p-2"
            />
          )}
          <button
            type="button"
            onClick={telechargerLeRapport}
            disabled={!eleve?.evaluation?.entiere || !!fiche?.change || !!fiche?.absent}
            title={t("rapport_titre")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            {t("rapport")}
          </button>
          {etat.etat === "close" && etat.voie === "intention" && !complete && !etat.parLaDirection && (
            <>
              <label className="inline-flex items-center gap-1.5 text-sm" title={t(etat.enonces === false ? "publication_pdf_titre" : "publication_enonce_titre")}>
                <input type="checkbox" checked={enonce} onChange={(e) => setEnonce(e.target.checked)} disabled={enCours} />
                {t(etat.enonces === false ? "publication_pdf" : "publication_enonce")}
              </label>
              <button
                type="button"
                onClick={publierLaColle}
                disabled={enCours || aSauver || aEnvoyer === 0}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
                {t("publier")}
              </button>
            </>
          )}
          {publiee && <span className="text-xs text-muted-foreground">{t(complete ? "publication_complete" : "publication_faite")}</span>}
          {cleErreur && (
            <button type="button" onClick={() => { setErreur(null); void enregistrer(); }} disabled={enCours} className="ms-auto rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
              {t("reessayer")}
            </button>
          )}
        </footer>
    </div>
  );
}
