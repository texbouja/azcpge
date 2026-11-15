"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, CalendarSync, ChevronLeft, ChevronRight, Loader2, Plus, Redo2, Undo2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { enColonnes, minutesDeLHeure } from "@/lib/sis/edt-colonnes";
import { useNaturesDuTemps } from "@/hooks/use-natures-du-temps";
import { ModaleRegle, type GesteDeRegle, type RegleExistante } from "@/components/sis/modale-regle";
import { ModaleColle, type CreneauLibere } from "@/components/sis/modale-colle";
import { NATURE_DE_LA_COLLE } from "@/lib/sis/natures";
import { JOURS_RRULE } from "@/lib/sis/recurrence";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **L'emploi du temps — au format d'un calendrier.**
 *
 * Une grille d'heures et de jours, comme le module Calendrier, et pour la même
 * raison : un emploi du temps se lit à la position, pas à la ligne. On y voit
 * d'un coup d'œil un trou de deux heures le mardi, ce qu'une liste ne montre
 * jamais.
 *
 * **Il ne porte que le temps de travail**, et c'est ce qui le distingue du
 * calendrier personnel de chacun, où d'autres choses vivent.
 *
 * **Les heures y restent murales.** Elles sortent de la base telles qu'elles y
 * sont et se découpent au caractère — un seul `new Date(debut)` suffirait à
 * rendre l'année dans le fuseau du navigateur, et le décalage ne se verrait
 * qu'au changement d'heure.
 */
interface Seance {
  id: string;
  type: string;
  debut: string;
  fin: string;
  salle: string | null;
  groupe: string | null;
  classe: string | null;
  classeId: string;
  matiere: string | null;
  matiereCourt: string | null;
  /** Le nom de la période dont elle descend — un DS, des vacances, un conseil. */
  libellePeriode: string | null;
  professeur: string | null;
  remplace: boolean;
  appelFait: boolean;
  /** La règle qui l'a engendrée — ce qu'on ouvre pour la corriger. */
  regleId: string | null;
}

interface Classe {
  id: string;
  nom: string;
}

/** Les mesures du calendrier, reprises telles quelles pour que ça s'y confonde. */
const HAUTEUR_HEURE = 60;

/**
 * **La dernière classe ouverte, retenue par le navigateur.**
 *
 * Une scolarité travaille sur une classe pendant des heures ; rouvrir l'écran
 * sur la première de la liste lui coûte un geste à chaque fois. C'est un
 * confort par poste, pas une donnée : il vit dans le navigateur, il ne
 * voyage pas, et son absence ne change rien — on retombe alors sur la
 * première classe, comme avant.
 */
const MEMOIRE_CLASSE = "azcpge.sis.edt.classe";

const minutes = minutesDeLHeure;
const jourDe = (mural: string) => mural.slice(0, 10);

/** Les jours, du lundi au dimanche — l'ordre de la semaine du centre. */
const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];

/** Le rang d'un jour dans la semaine, lundi valant zéro. Arithmétique pure. */
function rangDuJour(iso: string): number {
  const [a, m, j] = iso.split("-").map(Number);
  return (new Date(Date.UTC(a, m - 1, j)).getUTCDay() + 6) % 7;
}
const heureDe = (mural: string) => mural.slice(11, 16);

/** Le jour décalé, en arithmétique de calendrier pure — aucun instant. */
function decale(iso: string, jours: number): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}

function lundiDe(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Le premier lundi de la grille d'un mois — celui qui porte le 1er. */
function debutDuMois(iso: string): string {
  return lundiDe(`${iso.slice(0, 7)}-01`);
}

/** Le mois décalé, en gardant le quantième dans les bornes du mois visé. */
function moisDecale(iso: string, mois: number): string {
  const [a, m] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1 + mois, 1)).toISOString().slice(0, 10);
}

/**
 * Un geste défaisable : ce qu'il a produit, et de quoi le refaire.
 *
 * Une règle retirée puis reposée **change d'identifiant** — la base n'a pas de
 * mémoire des morts. L'annulation rétablit donc la règle, pas son identité :
 * c'est ce que l'utilisateur voit, et c'est ce qui compte pour lui.
 */
type Geste = GesteDeRegle;

export interface EmploiDuTempsProps {
  classeId: string | null;
  titre: string;
}

export function EmploiDuTemps({ classeId, titre }: EmploiDuTempsProps) {
  const t = useTranslations("sis");
  // La vue et la date regardées vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [vueLue, setVue] = useEtatDeLEcran("vue", "semaine");
  const vue = (["jour", "semaine", "mois"] as const).find((v) => v === vueLue) ?? "semaine";
  const [aujourdhui] = useState(() => new Date().toISOString().slice(0, 10));
  const [ancre, setAncre] = useEtatDeLEcran("jour", aujourdhui);
  const [seances, setSeances] = useState<Seance[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  /**
   * **Les classes viennent avec la grille**, et non de l'annuaire : ni un
   * professeur ni un élève n'a le droit de lire les inscriptions, et leur
   * menu restait donc vide — avec l'emploi du temps derrière.
   */
  const [classes, setClasses] = useState<Classe[]>([]);
  /** Vrai pour un élève : une seule classe le regarde, le menu n'a rien à offrir. */
  const [porteeUnique, setPorteeUnique] = useState(false);
  // Le staff regarde une classe à la fois : c'est lui qui pose les grilles.
  const [classeVue, setClasseVue] = useState<string>("");
  /**
   * Ce que le navigateur a retenu. `undefined` = pas encore lu ; `null` =
   * aucun choix n'a jamais été fait. La nuance compte : « Mes séances » est
   * un choix, et se distingue par là de l'absence de choix, qui, elle, ouvre
   * sur une classe.
   */
  const [choixRetenu, setChoixRetenu] = useState<string | null | undefined>(undefined);
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [regles, setRegles] = useState<RegleExistante[]>([]);
  // `null` = poser une règle neuve ; une règle = la corriger.
  const [edite, setEdite] = useState<{ regle: RegleExistante | null; jour?: string; classeId?: string; modele?: CreneauLibere } | null>(null);
  /** Une colle ouverte (0.03.9) : le colloscope la reprogramme. */
  const [colleOuverte, setColleOuverte] = useState<Seance | null>(null);
  const [rechargement, setRechargement] = useState(0);
  /**
   * **L'histoire des gestes, pour pouvoir les défaire.**
   *
   * Poser une règle n'est pas un geste rapide — une fausse manœuvre coûte
   * plusieurs minutes de ressaisie, et décourage d'essayer. Chaque geste est
   * donc enregistré avec **son inverse** : poser se défait en retirant,
   * retirer se défait en reposant.
   *
   * L'histoire vit dans l'onglet et ne survit pas à sa fermeture. C'est
   * assumé : elle sert à rattraper une maladresse dans la minute qui suit,
   * pas à remonter le temps d'une scolarité. Ce qui doit survivre est dans
   * les traces.
   */
  const [pile, setPile] = useState<{ faites: Geste[]; defaites: Geste[] }>({ faites: [], defaites: [] });
  const [enCoursHistoire, setEnCoursHistoire] = useState(false);
  /**
   * **La synchronisation ne part jamais toute seule.**
   *
   * Poser une règle engendre trente séances ; les publier à chaque geste
   * ferait sonner deux cents téléphones trente fois, et autant de fois qu'on
   * se corrige. Le bouton rassemble une matinée de remaniements en une seule
   * publication — c'est le même raisonnement que la validation de l'appel.
   */
  const [synchro, setSynchro] = useState<{ etat: "en_cours" } | { etat: "fait"; dit: string } | { etat: "refus"; code: string } | null>(null);

  const cible = classeId ?? classeVue;

  /**
   * **Le nom d'une séance dans la grille.** Sa matière d'abord ; sinon le
   * libellé de la période dont elle descend — un DS, des vacances, un
   * conseil n'ont pas de matière ; sinon sa nature, faute de mieux. La case
   * portait « — » jusqu'au 20 sept. pour tout ce qui venait de l'agenda.
   */
  // Les mots des natures, ceux de la direction (0.03.10).
  const { libelle: libelleDeLaNature } = useNaturesDuTemps();
  const nomDe = useCallback(
    (s: Seance) => s.matiereCourt ?? s.matiere ?? s.libellePeriode ?? libelleDeLaNature(s.type),
    [libelleDeLaNature]
  );
  // La grille d'un mois déborde sur ses voisins : elle commence au lundi qui
  // porte le premier, et tient six semaines pleines.
  const du = vue === "jour" ? ancre : vue === "semaine" ? lundiDe(ancre) : debutDuMois(ancre);
  const au = vue === "jour" ? ancre : vue === "semaine" ? decale(lundiDe(ancre), 6) : decale(debutDuMois(ancre), 41);

  /**
   * La lecture se fait dans un effet, pas à l'initialisation de l'état : le
   * rendu du serveur n'a pas de `localStorage`, et partir d'une valeur que
   * lui ignore ferait diverger l'hydratation.
   */
  useEffect(() => {
    try {
      const retenue = localStorage.getItem(MEMOIRE_CLASSE);
      setChoixRetenu(retenue);
      // Noter le choix ne suffit pas : il faut le **poser**. La première
      // version ne faisait que le lire, et l'écran rouvrait sur la première
      // classe en ayant la bonne réponse sous la main.
      if (retenue) setClasseVue(retenue);
    } catch {
      // Stockage fermé — navigation privée, cookies refusés. On ouvre comme
      // avant, sur la première classe : le confort manque, rien ne casse.
      setChoixRetenu(null);
    }
  }, []);

  useEffect(() => {
    if (choixRetenu === undefined || classeId) return;
    try {
      localStorage.setItem(MEMOIRE_CLASSE, classeVue);
    } catch {
      /* Rien à faire : c'est un confort, pas une donnée. */
    }
  }, [classeVue, choixRetenu, classeId]);

  useEffect(() => {
    let vivant = true;

    (async () => {
      setSeances(null);
      setErreur(null);

      const p = new URLSearchParams({ du, au });
      if (cible) p.set("classe", cible);
      else p.set("prof", "moi");

      try {
        const r = await apiFetch(`/api/sis/edt?${p}`, { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          /**
           * **Une classe retenue hors de la portée s'oublie.** La mémoire
           * appartient au navigateur, pas au compte : une classe ouverte sous
           * un compte du staff restait retenue pour un professeur, la route
           * la refusait, et la grille restait vide sans jamais revenir à ses
           * séances.
           */
          if (r.status === 404 && !classeId && classeVue) {
            try {
              localStorage.removeItem(MEMOIRE_CLASSE);
            } catch {
              /* Stockage fermé : l'état suffit. */
            }
            setChoixRetenu(null);
            setClasseVue("");
            return;
          }
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as {
          seances: Seance[];
          aUneFiche?: boolean;
          peutEcrire?: boolean;
          classes?: Classe[];
          porteeUnique?: boolean;
        };
        setSeances(corps.seances ?? []);
        setPeutEcrire(!!corps.peutEcrire);
        setClasses(corps.classes ?? []);
        setPorteeUnique(!!corps.porteeUnique);

        /**
         * **Qui pose les grilles ne s'y trouve pas.** « Mes séances » n'a de
         * sens que pour qui enseigne : l'administration applicative n'a pas de
         * fiche, et le staff comme la direction en ont une sans y figurer.
         * Leur ouvrir une grille vide, c'est leur montrer ce qui ressemble à
         * une panne alors que tout va bien.
         *
         * On ouvre donc sur une classe dès que le compte peut écrire — ce sont
         * exactement les responsables du temps — ou qu'il n'a pas de fiche du
         * tout. Un professeur, lui, garde ses séances.
         */
        const poseLesGrilles = !!corps.peutEcrire || corps.aUneFiche === false;

        // **Ce que le navigateur a retenu l'emporte sur la première classe**,
        // « Mes séances » compris — c'est un choix, pas une absence de choix.
        // Tant que la mémoire n'est pas lue, on ne choisit rien : ouvrir sur
        // la première classe puis sauter sur une autre ferait clignoter la
        // grille et partirait chercher deux semaines au lieu d'une.
        const memoireLue = choixRetenu !== undefined;
        const jamaisChoisi = choixRetenu === null;

        const aChoisir = corps.classes ?? [];

        if (poseLesGrilles && !classeId && memoireLue && jamaisChoisi && !classeVue && aChoisir.length > 0) {
          setClasseVue(aChoisir[0].id);
        }
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
    // `classes` n'est pas ici : cet effet la **pose**, et une liste neuve à
    // chaque réponse le relancerait sans fin. Ce qu'il lui faut voyage dans
    // la réponse (`corps.classes`).
  }, [du, au, cible, classeId, classeVue, choixRetenu, rechargement]);

  /**
   * **Une classe retenue qui n'existe plus ne bloque pas l'écran.** L'année
   * change, une classe disparaît, et le navigateur garde son identifiant :
   * sans ce garde-fou, la grille resterait vide sans rien dire.
   */
  useEffect(() => {
    if (classeId || !classeVue || classes.length === 0) return;
    if (!classes.some((c) => c.id === classeVue)) setClasseVue(classes[0].id);
  }, [classeVue, classes, classeId]);

  // Les règles de la classe regardée : c'est elles qu'on corrige, pas les
  // séances — corriger une séance ne corrigerait qu'un mardi sur trente.
  useEffect(() => {
    if (!cible || !peutEcrire) return;

    (async () => {
      const r = await apiFetch(`/api/sis/regles?classe=${cible}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const c = (await r.json()) as { regles: RegleExistante[] };
      setRegles(c.regles ?? []);
    })();
  }, [cible, peutEcrire, rechargement]);

  /** Pose une règle et rend son identifiant, ou `null` si le serveur refuse. */
  const poser = useCallback(async (corps: Record<string, unknown>): Promise<string | null> => {
    const r = await apiFetch("/api/sis/regles", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    });
    if (!r.ok) return null;
    const c = (await r.json()) as { id: string };
    return c.id;
  }, []);

  /** Repose une règle telle qu'un corps la dit : défaire ou refaire une correction (0.03.2). */
  const corriger = useCallback(async (id: string, corps: Record<string, unknown>): Promise<boolean> => {
    const r = await apiFetch(`/api/sis/regles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    });
    return r.ok;
  }, []);

  const retirer = useCallback(async (id: string): Promise<boolean> => {
    const r = await apiFetch(`/api/sis/regles?id=${id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
    return r.ok;
  }, []);

  /** Défait le dernier geste, et le range dans ce qui pourra se refaire. */
  const annuler = useCallback(async () => {
    const geste = pile.faites[pile.faites.length - 1];
    if (!geste) return;

    setEnCoursHistoire(true);

    try {
      // Une correction se défait en reposant la règle d'avant ; elle se refait de même.
      if (geste.quoi === "correction") {
        if (!geste.id || !geste.avant || !(await corriger(geste.id, geste.avant))) return;
        setPile((p) => ({ faites: p.faites.slice(0, -1), defaites: [...p.defaites, geste] }));
        setRechargement((n) => n + 1);
        return;
      }
      // L'inverse d'une pose est un retrait, et réciproquement.
      const inverse: Geste =
        geste.quoi === "pose"
          ? { quoi: "retrait", id: null, corps: geste.corps }
          : { quoi: "pose", id: null, corps: geste.corps };

      if (geste.quoi === "pose") {
        if (!geste.id || !(await retirer(geste.id))) return;
      } else {
        const id = await poser(geste.corps);
        if (!id) return;
        inverse.id = id;
      }

      setPile((p) => ({ faites: p.faites.slice(0, -1), defaites: [...p.defaites, inverse] }));
      setRechargement((n) => n + 1);
    } finally {
      setEnCoursHistoire(false);
    }
  }, [pile, poser, retirer, corriger]);

  const retablir = useCallback(async () => {
    const geste = pile.defaites[pile.defaites.length - 1];
    if (!geste) return;

    setEnCoursHistoire(true);

    try {
      if (geste.quoi === "correction") {
        if (!geste.id || !(await corriger(geste.id, geste.corps))) return;
        setPile((p) => ({ faites: [...p.faites, geste], defaites: p.defaites.slice(0, -1) }));
        setRechargement((n) => n + 1);
        return;
      }
      const inverse: Geste =
        geste.quoi === "pose"
          ? { quoi: "pose", id: null, corps: geste.corps }
          : { quoi: "retrait", id: null, corps: geste.corps };

      if (geste.quoi === "pose") {
        const id = await poser(geste.corps);
        if (!id) return;
        inverse.id = id;
      } else {
        if (!geste.id || !(await retirer(geste.id))) return;
      }

      setPile((p) => ({ faites: [...p.faites, inverse], defaites: p.defaites.slice(0, -1) }));
      setRechargement((n) => n + 1);
    } finally {
      setEnCoursHistoire(false);
    }
  }, [pile, poser, retirer, corriger]);

  /** Changer de classe vide l'histoire : on ne défait pas ailleurs. */
  useEffect(() => {
    setPile({ faites: [], defaites: [] });
    setSynchro(null);
  }, [cible]);

  /**
   * Publie l'emploi du temps de la classe dans le calendrier de son groupe.
   *
   * Ce qui part est **l'année**, pas la semaine regardée : un calendrier à
   * moitié rempli a l'air juste, ce qui est pire que vide. La route est
   * rejouable, donc reprendre après chaque correction ne coûte que ce qui a
   * changé.
   */
  const synchroniser = useCallback(async () => {
    if (!cible) return;

    setSynchro({ etat: "en_cours" });

    try {
      const r = await apiFetch(`/api/sis/calendriers/${cible}`, {
        method: "POST",
        headers: getActiveAccountSlotHeaders(),
      });

      const corps = (await r.json().catch(() => ({}))) as {
        posees?: number;
        corrigees?: number;
        retirees?: number;
        code?: string;
      };

      if (!r.ok) {
        setSynchro({ etat: "refus", code: corps.code ?? "indisponible" });
        return;
      }

      setSynchro({
        etat: "fait",
        dit: t("edt_synchro_faite", {
          posees: corps.posees ?? 0,
          corrigees: corps.corrigees ?? 0,
          retirees: corps.retirees ?? 0,
        }),
      });
    } catch {
      setSynchro({ etat: "refus", code: "indisponible" });
    }
  }, [cible, t]);

  const jours = useMemo(
    () => (vue === "jour" ? [ancre] : [...Array(7)].map((_, i) => decale(lundiDe(ancre), i))),
    [vue, ancre]
  );

  /** Les six semaines de la grille du mois, lundi en tête. */
  const semainesDuMois = useMemo(
    () => [...Array(6)].map((_, w) => [...Array(7)].map((_, d) => decale(debutDuMois(ancre), w * 7 + d))),
    [ancre]
  );

  // La grille ne montre que les heures ouvrées de la semaine regardée : une
  // journée de vingt-quatre lignes pour six heures de cours se parcourt mal.
  const [premiere, derniere] = useMemo(() => {
    if (!seances || seances.length === 0) return [8, 18];
    const debuts = seances.map((s) => Math.floor(minutes(s.debut) / 60));
    const fins = seances.map((s) => Math.ceil(minutes(s.fin) / 60));
    return [Math.min(...debuts), Math.max(...fins)];
  }, [seances]);

  const heures = useMemo(
    () => [...Array(Math.max(1, derniere - premiere))].map((_, i) => premiere + i),
    [premiere, derniere]
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* **L'écran dit déjà ce qu'il est** : un titre « Emploi du temps »
          au-dessus d'une grille d'emploi du temps ne renseigne personne.

          Trois zones, et chacune répond à une question différente : **quelle
          classe** à gauche, **quand** au centre, **que faire** à droite. Le
          centre est ce qu'on manipule le plus — on avance de semaine en
          semaine bien plus souvent qu'on ne pose une règle — et le centre est
          l'endroit où la main revient sans chercher.

          Sur écran étroit les trois zones s'empilent : trois groupes de
          boutons sur 375 px ne tiennent pas sur une ligne. */}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {/* **Un menu d'une seule ligne n'est pas un choix.** Un élève n'a
            qu'une classe ; lui proposer de la choisir — ou de choisir entre
            elle et « mes séances », qui pour lui désignent la même chose —
            est une question sans réponse alternative. */}
        {!classeId && classes.length > 0 && !porteeUnique ? (
          <select
            value={classeVue}
            onChange={(e) => setClasseVue(e.target.value)}
            aria-label={t("champ_classe")}
            className="w-full sm:w-auto rounded-md border border-border bg-background px-2 py-2 text-sm"
          >
            <option value="">{t("edt_mes_seances")}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>{c.nom}</option>
            ))}
          </select>
        ) : (
          <span className="text-base font-semibold">
            {classeId || !porteeUnique ? titre : (classes[0]?.nom ?? titre)}
          </span>
        )}

        {/* Le centre : où l'on est, et à quelle échelle on regarde. */}
        <div className="flex flex-wrap items-center justify-center gap-2 w-full sm:w-auto sm:flex-1">
          <div className="flex items-center gap-1">
            <button
              onClick={() => setAncre(vue === "mois" ? moisDecale(ancre, -1) : decale(ancre, vue === "jour" ? -1 : -7))}
              title={t("semaine_precedente")}
              aria-label={t("semaine_precedente")}
              className="rounded-md border border-border p-2 hover:bg-muted"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-1 text-sm tabular-nums">
              {vue === "mois" ? ancre.slice(0, 7) : vue === "jour" ? ancre : du}
            </span>
            <button
              onClick={() => setAncre(vue === "mois" ? moisDecale(ancre, 1) : decale(ancre, vue === "jour" ? 1 : 7))}
              title={t("semaine_suivante")}
              aria-label={t("semaine_suivante")}
              className="rounded-md border border-border p-2 hover:bg-muted"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex rounded-md border border-border overflow-hidden">
            {(["jour", "semaine", "mois"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setVue(v)}
                className={cn("px-3 py-2 text-sm", vue === v ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted")}
              >
                {t(`vue_${v}`)}
              </button>
            ))}
          </div>
        </div>

        {/* **La droite : les gestes, en icônes.** Quatre boutons libellés
            poussaient le centre hors de l'écran ; leur mot revient au survol
            et reste lisible aux lecteurs d'écran (`aria-label`).

            **Publier est le dernier, tout à droite.** C'est le seul qui sorte
            de l'application — il fait sonner deux cents téléphones — et la
            place la plus à l'écart est celle où l'on ne clique pas par
            mégarde en visant son voisin. */}
        {peutEcrire && cible && (
          <div className="flex items-center gap-1 w-full justify-end sm:w-auto">
            <button
              onClick={() => setEdite({ regle: null })}
              title={t("regle_poser")}
              aria-label={t("regle_poser")}
              className="rounded-md bg-primary p-2 text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* Annuler et rétablir : poser une séance n'est pas un geste
                rapide, et une fausse manœuvre qu'on ne peut pas défaire coûte
                plusieurs minutes de ressaisie — donc décourage d'essayer. */}
            <button
              onClick={annuler}
              disabled={pile.faites.length === 0 || enCoursHistoire}
              title={t("annuler_action")}
              aria-label={t("annuler_action")}
              className="rounded-md border border-border p-2 hover:bg-muted disabled:opacity-40"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={retablir}
              disabled={pile.defaites.length === 0 || enCoursHistoire}
              title={t("retablir_action")}
              aria-label={t("retablir_action")}
              className="rounded-md border border-border p-2 hover:bg-muted disabled:opacity-40"
            >
              <Redo2 className="w-4 h-4" />
            </button>

            <button
              onClick={synchroniser}
              disabled={synchro?.etat === "en_cours"}
              title={t("edt_synchroniser")}
              aria-label={t("edt_synchroniser")}
              className="rounded-md border border-border p-2 hover:bg-muted disabled:opacity-60"
            >
              {synchro?.etat === "en_cours" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CalendarSync className="w-4 h-4" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Ce que la publication a fait, en une ligne. Un bouton qui ne dit rien
          laisse croire qu'il n'a rien fait — et on le represse. */}
      {synchro && synchro.etat !== "en_cours" && (
        <p
          role="status"
          className={cn(
            "px-4 pt-2 text-xs",
            synchro.etat === "refus" ? "text-red-500" : "text-muted-foreground"
          )}
        >
          {synchro.etat === "fait" ? synchro.dit : t(`erreur_${synchro.code}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide message={erreur === "sans_acces" ? t("edt_vide") : t("indisponible")} />
        ) : seances === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : vue === "mois" ? (
          /* **Un mois liste, il ne positionne pas.** Une case de mois fait
             quelques dizaines de pixels : y placer une séance à l'heure la
             rendrait illisible. On y lit ce qu'il y a, pas quand exactement —
             la semaine et le jour sont là pour ça. */
          <div className="min-w-[560px]">
            <div className="grid grid-cols-7 border-b border-border">
              {["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((j) => (
                <div key={j} className="px-1 py-1.5 text-center text-xs font-medium text-muted-foreground">
                  {j}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7">
              {semainesDuMois.flat().map((j) => {
                const duJour = seances.filter((s) => jourDe(s.debut) === j);
                const horsMois = j.slice(0, 7) !== ancre.slice(0, 7);

                return (
                  <div
                    key={j}
                    className={cn(
                      "min-h-[92px] border-b border-s border-border p-1 space-y-0.5",
                      horsMois && "bg-muted/30"
                    )}
                  >
                    <div className={cn("text-xs tabular-nums", horsMois ? "text-muted-foreground/60" : "text-muted-foreground")}>
                      {Number(j.slice(8))}
                    </div>
                    {duJour.map((s) => (
                      <div
                        key={s.id}
                        title={`${nomDe(s)} ${heureDe(s.debut)}–${heureDe(s.fin)}`}
                        className={cn(
                          "truncate rounded px-1 py-0.5 text-[11px] leading-tight",
                          s.appelFait ? "bg-primary/10 text-primary" : "bg-muted"
                        )}
                      >
                        <span className="tabular-nums">{heureDe(s.debut)}</span> {nomDe(s)}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="min-w-[640px]">
            {/* L'en-tête des jours, collant : on garde ses repères en défilant. */}
            <div className="flex sticky top-0 z-10 bg-background border-b border-border">
              <div className="w-14 flex-shrink-0" />
              {/* **Le nom du jour, et sa date.** Une colonne « 09-16 » oblige
                  à compter sur ses doigts pour savoir si c'est un mercredi. */}
              {jours.map((j) => (
                <div key={j} className="flex-1 px-1 py-1.5 text-center">
                  <div className="text-xs font-medium">{t(JOURS[rangDuJour(j)])}</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">{j.slice(8)}/{j.slice(5, 7)}</div>
                </div>
              ))}
            </div>

            <div className="flex">
              <div className="w-14 flex-shrink-0">
                {heures.map((h) => (
                  <div
                    key={h}
                    style={{ height: HAUTEUR_HEURE }}
                    className="pe-2 text-end text-xs text-muted-foreground tabular-nums -translate-y-2"
                  >
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>

              {jours.map((j) => (
                <div key={j} className="flex-1 relative border-s border-border">
                  {heures.map((h) => (
                    <div key={h} style={{ height: HAUTEUR_HEURE }} className="border-b border-border/60" />
                  ))}

                  {enColonnes(seances.filter((s) => jourDe(s.debut) === j)).map(({ seance: s, colonne, colonnes }) => {
                      const haut = ((minutes(s.debut) - premiere * 60) / 60) * HAUTEUR_HEURE;
                      const hauteur = ((minutes(s.fin) - minutes(s.debut)) / 60) * HAUTEUR_HEURE;

                      return (
                        <article
                          key={s.id}
                          style={{
                            top: haut,
                            height: Math.max(hauteur, 22),
                            left: `calc(${(colonne / colonnes) * 100}% + 2px)`,
                            width: `calc(${100 / colonnes}% - 4px)`
                          }}
                          className={cn(
                            "absolute rounded-md border px-1.5 py-1 overflow-hidden text-xs",
                            peutEcrire && (s.regleId || s.type === NATURE_DE_LA_COLLE) && "cursor-pointer hover:ring-1 hover:ring-primary",
                            s.appelFait ? "border-primary/40 bg-primary/10" : "border-border bg-muted/60"
                          )}
                          title={`${nomDe(s)} ${heureDe(s.debut)}–${heureDe(s.fin)}${s.salle ? ` · ${s.salle}` : ""}`}
                          onClick={
                            peutEcrire && s.regleId
                              ? () => {
                                  const r = regles.find((x) => x.id === s.regleId);
                                  if (r) setEdite({ regle: r, jour: s.debut.slice(0, 10) });
                                }
                              : peutEcrire && s.type === NATURE_DE_LA_COLLE
                                ? () => setColleOuverte(s)
                                : undefined
                          }
                          role={peutEcrire && (s.regleId || s.type === NATURE_DE_LA_COLLE) ? "button" : undefined}
                          tabIndex={peutEcrire && (s.regleId || s.type === NATURE_DE_LA_COLLE) ? 0 : undefined}
                        >
                          {/* **Les heures ne sont pas écrites ici** : la case
                              commence où la séance commence et s'arrête où
                              elle s'arrête — le dessin les dit déjà, et les
                              répéter mangeait la place du reste. Elles
                              restent au survol, pour qui veut la minute. */}
                          <div className="font-medium truncate">{nomDe(s)}</div>
                          {s.groupe && <div className="text-muted-foreground truncate">{s.groupe}</div>}
                          {!cible && s.classe && <div className="truncate">{s.classe}</div>}
                          {cible && s.professeur && (
                            // Celui qui tient la séance, sans le distinguer du titulaire (15 nov. 2026).
                            <div className="truncate">{s.professeur}</div>
                          )}
                          {/* **La nature, dès qu'elle n'est pas le cas ordinaire.**
                              Un DS et un TP ne se distinguent pas de leur seul
                              libellé, et ce qui descend d'une période n'a pas
                              de professeur à afficher à la place. */}
                          {s.type !== "cours" && (
                            <div className="truncate text-muted-foreground">{libelleDeLaNature(s.type)}</div>
                          )}
                        </article>
                      );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {colleOuverte && (
        <ModaleColle
          seance={colleOuverte}
          titre={[colleOuverte.classe, nomDe(colleOuverte), colleOuverte.groupe].filter(Boolean).join(" · ")}
          onFerme={() => setColleOuverte(null)}
          onFait={(libere) => {
            const classeId = colleOuverte.classeId;
            setColleOuverte(null);
            setRechargement((n) => n + 1);
            // *Remplacer* : la règle d'une autre activité, sur le créneau laissé.
            if (libere) setEdite({ regle: null, classeId, modele: libere });
          }}
        />
      )}

      {edite && (edite.classeId || cible) && (
        <ModaleRegle
          classeId={edite.classeId ?? cible}
          annee={seances?.[0]?.debut.slice(0, 4) ? anneeScolaire(du) : anneeScolaire(du)}
          regle={edite.regle}
          jourVu={edite.jour ?? null}
          modele={edite.modele ? { jour: JOURS_RRULE[edite.modele.jour - 1], heureDebut: edite.modele.heureDebut, heureFin: edite.modele.heureFin, debutLe: edite.modele.du, jusquAu: edite.modele.au } : null}
          onFerme={() => setEdite(null)}
          onPosee={(geste) => {
            setEdite(null);
            // Un geste neuf efface ce qui pouvait se refaire : on ne rejoue
            // pas un futur qu'on vient de réécrire.
            if (geste) setPile((p) => ({ faites: [...p.faites, geste], defaites: [] }));
            setRechargement((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}

/**
 * L'année scolaire d'une date — « 2026-2027 » de septembre à août. Le centre
 * la nomme ainsi partout, et elle ne se déduit pas d'une année civile.
 */
function anneeScolaire(iso: string): string {
  const a = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  return m >= 9 ? `${a}-${a + 1}` : `${a - 1}-${a}`;
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <CalendarDays className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
