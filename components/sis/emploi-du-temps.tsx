"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, CalendarSync, ChevronLeft, ChevronRight, Loader2, Plus, Redo2, Undo2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { enColonnes, minutesDeLHeure } from "@/lib/sis/edt-colonnes";
import { ModaleRegle, type GesteDeRegle, type RegleExistante } from "@/components/sis/modale-regle";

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
  const [vue, setVue] = useState<"jour" | "semaine" | "mois">("semaine");
  const [ancre, setAncre] = useState(() => new Date().toISOString().slice(0, 10));
  const [seances, setSeances] = useState<Seance[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [classes, setClasses] = useState<Classe[]>([]);
  // Le staff regarde une classe à la fois : c'est lui qui pose les grilles.
  const [classeVue, setClasseVue] = useState<string>("");
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [regles, setRegles] = useState<RegleExistante[]>([]);
  // `null` = poser une règle neuve ; une règle = la corriger.
  const [edite, setEdite] = useState<{ regle: RegleExistante | null } | null>(null);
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
  // La grille d'un mois déborde sur ses voisins : elle commence au lundi qui
  // porte le premier, et tient six semaines pleines.
  const du = vue === "jour" ? ancre : vue === "semaine" ? lundiDe(ancre) : debutDuMois(ancre);
  const au = vue === "jour" ? ancre : vue === "semaine" ? decale(lundiDe(ancre), 6) : decale(debutDuMois(ancre), 41);

  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
        if (!r.ok) return;
        const c = (await r.json()) as { classes: Classe[] };
        setClasses(c.classes ?? []);
      } catch {
        /* Sans classes, on garde « mes séances » : un état licite. */
      }
    })();
  }, []);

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
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as { seances: Seance[]; aUneFiche?: boolean; peutEcrire?: boolean };
        setSeances(corps.seances ?? []);
        setPeutEcrire(!!corps.peutEcrire);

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

        if (poseLesGrilles && !classeId && !classeVue && classes.length > 0) {
          setClasseVue(classes[0].id);
        }
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [du, au, cible, classeId, classeVue, classes, rechargement]);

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
  }, [pile, poser, retirer]);

  const retablir = useCallback(async () => {
    const geste = pile.defaites[pile.defaites.length - 1];
    if (!geste) return;

    setEnCoursHistoire(true);

    try {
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
  }, [pile, poser, retirer]);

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
          au-dessus d'une grille d'emploi du temps ne renseigne personne. Sa
          place va au choix de la classe, qui est la vraie question.

          Sur écran étroit, la classe tient sa ligne et le reste passe
          dessous — trois groupes de boutons sur 375 px ne tiennent pas. */}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {!classeId && classes.length > 0 ? (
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
          <span className="text-base font-semibold">{titre}</span>
        )}

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ms-auto">

          <div className="flex items-center gap-1">
            <button
              onClick={() => setAncre((a) => (vue === "mois" ? moisDecale(a, -1) : decale(a, vue === "jour" ? -1 : -7)))}
              aria-label={t("semaine_precedente")}
              className="rounded-md border border-border p-2 hover:bg-muted"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-1 text-sm tabular-nums">
              {vue === "mois" ? ancre.slice(0, 7) : vue === "jour" ? ancre : du}
            </span>
            <button
              onClick={() => setAncre((a) => (vue === "mois" ? moisDecale(a, 1) : decale(a, vue === "jour" ? 1 : 7)))}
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

          {peutEcrire && cible && (
            <button
              onClick={() => setEdite({ regle: null })}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
            >
              <Plus className="w-4 h-4" />
              {t("ajouter")}
            </button>
          )}

          {/* **Publier est un acte séparé.** La grille se remanie sans que
              rien ne parte ; ce bouton envoie l'année de la classe dans le
              calendrier de son groupe, en une fois. */}
          {peutEcrire && cible && (
            <button
              onClick={synchroniser}
              disabled={synchro?.etat === "en_cours"}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
            >
              {synchro?.etat === "en_cours" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CalendarSync className="w-4 h-4" />
              )}
              {t("edt_synchroniser")}
            </button>
          )}

          {/* **Annuler et rétablir, tout à droite.** Poser une séance n'est pas
              un geste rapide : une fausse manœuvre qu'on ne peut pas défaire
              coûte plusieurs minutes de ressaisie, et décourage d'essayer. */}
          {peutEcrire && cible && (
            <div className="flex items-center gap-1 ms-auto sm:ms-0">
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
            </div>
          )}
        </div>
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
                        title={`${s.matiere ?? ""} ${heureDe(s.debut)}–${heureDe(s.fin)}`}
                        className={cn(
                          "truncate rounded px-1 py-0.5 text-[11px] leading-tight",
                          s.appelFait ? "bg-primary/10 text-primary" : "bg-muted"
                        )}
                      >
                        <span className="tabular-nums">{heureDe(s.debut)}</span>{" "}
                        {s.matiereCourt ?? s.matiere ?? "—"}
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
                            peutEcrire && s.regleId && "cursor-pointer hover:ring-1 hover:ring-primary",
                            s.appelFait ? "border-primary/40 bg-primary/10" : "border-border bg-muted/60"
                          )}
                          title={`${s.matiere ?? ""} ${heureDe(s.debut)}–${heureDe(s.fin)}${s.salle ? ` · ${s.salle}` : ""}`}
                          onClick={
                            peutEcrire && s.regleId
                              ? () => {
                                  const r = regles.find((x) => x.id === s.regleId);
                                  if (r) setEdite({ regle: r });
                                }
                              : undefined
                          }
                          role={peutEcrire && s.regleId ? "button" : undefined}
                          tabIndex={peutEcrire && s.regleId ? 0 : undefined}
                        >
                          <div className="font-medium truncate">{s.matiereCourt ?? s.matiere ?? "—"}</div>
                          <div className="text-muted-foreground truncate">
                            {heureDe(s.debut)}–{heureDe(s.fin)}
                            {s.groupe ? ` · ${s.groupe}` : ""}
                          </div>
                          {!cible && s.classe && <div className="truncate">{s.classe}</div>}
                          {cible && s.professeur && (
                            <div className={cn("truncate", s.remplace && "text-primary")}>{s.professeur}</div>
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

      {edite && cible && (
        <ModaleRegle
          classeId={cible}
          annee={seances?.[0]?.debut.slice(0, 4) ? anneeScolaire(du) : anneeScolaire(du)}
          regle={edite.regle}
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
