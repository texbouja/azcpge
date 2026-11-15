"use client";

import { proposerDAnnuler } from "@/lib/annulable";
import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, ClipboardList, Loader2, UserRoundCheck, UserRoundX } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ModaleAppel } from "@/components/sis/modale-appel";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { Reclamation } from "@/components/sis/reclamation";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran, useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **L'absence — ce qu'elle devient, qui en décide, sous quel délai.**
 *
 * Trois personnes la regardent et aucune ne voit la même chose :
 *
 * - la **scolarité** a une pile à traiter et un cumul à surveiller ;
 * - le **professeur** constate, voit qui manque aujourd'hui toutes matières
 *   confondues, et suit le cumul de sa matière ;
 * - l'**élève** lit son historique, et le statut de chacune.
 *
 * C'est le même objet à trois places, pas trois écrans déguisés en un — d'où
 * un seul chargement, et des sections qui n'apparaissent que si elles ont un
 * sens pour qui regarde.
 */
interface Ligne {
  id: string;
  /** La séance : ce qu'une réclamation vise (0.23). */
  seanceId: string;
  eleve: string;
  eleveId: string;
  classe: string | null;
  classeId: string;
  matiere: string | null;
  debut: string;
  fin: string;
  etat: "a_justifier" | "justifiee" | "non_justifiee";
  motif: string | null;
  dateJustificatif: string | null;
  resteMinutes: number | null;
}

interface Cumul {
  eleveId: string;
  eleve: string;
  classe: string | null;
  classeId: string;
  matiere?: string | null;
  justifiees: number;
  nonJustifiees: number;
  aJustifier: number;
}

interface Etat {
  etendue: "mois" | "trimestre" | "annee";
  bornes: { du: string; au: string };
  /** Le jour du centre, dit par la route — jamais recalculé ici. */
  aujourdhui: string;
  delaiHeures: number;
  peutJustifier: boolean;
  peutAppeler: boolean;
  /** Il tient des classes — sans quoi il n'a aucune séance à appeler ici. */
  enseigne: boolean;
  sesPropresAbsences: boolean;
  pile: Ligne[];
  duJour: Ligne[];
  recapitulatif: Cumul[];
  parMatiere: Cumul[];
  mesAbsences: Ligne[];
  /** Qui justifie : les absences de la période, pour le détail d'un élève (0.03.4). */
  detail: Ligne[];
  /** Ceux qu'on peut chercher par leur nom — vide pour l'élève. */
  eleves: Array<{ id: string; eleve: string; classe: string | null }>;
  sansPortee?: boolean;
}

interface SeanceDuJour {
  id: string;
  matiere: string | null;
  matiereCourt: string | null;
  classe: string | null;
  debut: string;
  fin: string;
  appelFait: boolean;
  type?: string;
  /** Une épreuve d'activité : publiée par l'Agenda (0.20.10). */
  publiee?: boolean;
}

/**
 * **Les colles ne s'appellent pas ici** (Sadik, 30 sept.) : leur absence se
 * déclare dans l'évaluation de la colle (LMS › *Mes colles*), qui l'écrit
 * dans le même sous-système — elle se justifie et se compte ici comme les
 * autres.
 */
const S_APPELLE_ICI = (s: SeanceDuJour) => s.type !== "colle" && s.type !== "simulation" && (s.type !== "activite" || s.publiee === true);

/**
 * **Une épreuve d'activité, une ligne** (15 nov. 2026) : elle pose une séance
 * par classe de ses membres ; celui qui la tient n'en a qu'un appel, que la
 * fenêtre ouvre pour toutes ses classes. Il ne tient pas deux épreuves à la
 * même heure : même début, même matière, c'est la même.
 */
function uneLigneParEpreuve(seances: SeanceDuJour[]): SeanceDuJour[] {
  const lignes: SeanceDuJour[] = [];
  for (const s of seances) {
    const meme = s.type === "activite" ? lignes.find((l) => l.type === "activite" && l.debut === s.debut && l.matiere === s.matiere) : undefined;
    if (!meme) lignes.push({ ...s });
    else {
      meme.classe = [meme.classe, s.classe].filter(Boolean).join(", ");
      meme.appelFait = meme.appelFait && s.appelFait;
    }
  }
  return lignes;
}

const heure = (mural: string) => mural.slice(11, 16);
const jour = (mural: string) => mural.slice(0, 10);

/** Par classe, dans l'ordre où le centre les nomme. */
function parClasse<T extends { classe: string | null }>(lignes: T[]): Array<[string, T[]]> {
  const tas = new Map<string, T[]>();
  for (const l of lignes) {
    const cle = l.classe ?? "—";
    (tas.get(cle) ?? tas.set(cle, []).get(cle)!).push(l);
  }
  return [...tas.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export function Absences() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [etendueLue, setEtendue] = useEtatDeLEcran("etendue", "trimestre");
  const etendue = (["mois", "trimestre", "annee"] as const).find((e) => e === etendueLue) ?? "trimestre";
  const [mesSeances, setMesSeances] = useState<SeanceDuJour[]>([]);
  const [appelOuvert, setAppelOuvert] = useState<string | null>(null);
  // `?seance=` : une tâche de *Mes tâches* ouvre l'appel de sa séance (0.29).
  const depuis = useDepuisLaListe();
  const seanceDemandee = depuis.parametre("seance");
  useEffect(() => {
    if (seanceDemandee) setAppelOuvert(seanceDemandee);
  }, [seanceDemandee]);
  const fermerLAppel = () => {
    const demandee = appelOuvert === seanceDemandee;
    setAppelOuvert(null);
    if (demandee) depuis.revenir();
  };
  /** La réclamation d'une absence, ouverte en fenêtre (0.23). */
  const [reclamee, setReclamee] = useState<string | null>(null);
  /** L'élève cherché, et ce qui est tapé pour le trouver (lot 4.2). */
  const [cherche, setCherche] = useEtatDeLEcran("q");
  const [eleveId, setEleveId] = useEtatFacultatifDeLEcran("eleve");
  /** Ce qu'on est en train d'écrire, par absence — pour ne pas cliquer deux fois. */
  const [enCours, setEnCours] = useState<Set<string>>(new Set());
  /** Les élèves dépliés dans le récapitulatif (0.03.4). */
  const [deplies, setDeplies] = useState<Set<string>>(new Set());
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const tc = useTranslations("common");
  // `?eleve=` : une réclamation ouvre l'écran sur son élève, déplié (0.03.4).
  const eleveDemande = depuis.parametre("eleve");

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/absences?etendue=${etendue}`, {
        headers: getActiveAccountSlotHeaders(),
      });

      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (corps.error ?? "indisponible"));
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, [etendue]);

  useEffect(() => {
    charger();
  }, [charger]);

  useEffect(() => {
    if (!eleveDemande || !etat?.eleves.some((e) => e.id === eleveDemande)) return;
    setEleveId(eleveDemande);
    setDeplies((d) => new Set(d).add(eleveDemande));
  }, [eleveDemande, etat?.eleves, setEleveId]);

  /** **Lever une absence** (0.03.4) : l'élève redevient présent à la séance. */
  const lever = useCallback(
    async (ligne: Ligne) => {
      const oui = await demander({
        title: t("absences_lever_titre"),
        message: `${ligne.eleve} · ${jour(ligne.debut)} ${heure(ligne.debut)}–${heure(ligne.fin)} · ${ligne.matiere ?? "—"}`,
        confirmText: t("absences_lever"),
        variant: "destructive",
      });
      if (!oui) return;
      setEnCours((s) => new Set(s).add(ligne.id));
      try {
        const r = await apiFetch(`/api/sis/absences/${ligne.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
        if (!r.ok) {
          const corps = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(corps.error ?? "indisponible");
          return;
        }
        // La levée se défait (0.96) : la ligne effacée revient, motif et justificatif compris.
        const { absence } = (await r.json().catch(() => ({}))) as { absence?: unknown };
        await charger();
        if (absence)
          proposerDAnnuler(
            { fait: t("absence_levee"), annuler: tc("geste_annuler"), defait: tc("geste_defait"), echec: tc("geste_echec") },
            async () =>
              (await apiFetch("/api/sis/absences/retablir", { method: "POST", headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() }, body: JSON.stringify(absence) })).ok,
            () => void charger()
          );
      } catch {
        setErreur("indisponible");
      } finally {
        setEnCours((s) => {
          const apres = new Set(s);
          apres.delete(ligne.id);
          return apres;
        });
      }
    },
    [charger, demander, t, tc]
  );

  /**
   * Les séances du jour de qui fait l'appel — c'est de là qu'il l'ouvre. On
   * réemploie l'emploi du temps plutôt que d'inventer une seconde route qui
   * dirait la même chose d'une autre façon.
   */
  useEffect(() => {
    // La scolarité détient le droit d'appel pour surveiller les DS, mais ce
    // geste-là se fait depuis l'en-tête du devoir (règle 33). Ici, seul qui
    // enseigne a des séances à appeler — et on ne va pas les chercher pour
    // les autres.
    if (!etat?.peutAppeler || !etat.enseigne) return;

    (async () => {
      const r = await apiFetch(`/api/sis/edt?du=${etat.aujourdhui}&au=${etat.aujourdhui}&prof=moi`, {
        headers: getActiveAccountSlotHeaders(),
      });
      if (!r.ok) return;

      const corps = (await r.json()) as { seances?: SeanceDuJour[] };
      setMesSeances(uneLigneParEpreuve((corps.seances ?? []).filter(S_APPELLE_ICI)));
    })();
  }, [etat?.peutAppeler, etat?.enseigne, etat?.aujourdhui]);

  const justifier = useCallback(
    async (ligne: Ligne, justifiee: boolean, dateJustificatif: string, motif: string) => {
      setEnCours((s) => new Set(s).add(ligne.id));

      try {
        const r = await apiFetch(`/api/sis/absences/${ligne.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ justifiee, dateJustificatif, motif }),
        });

        if (!r.ok) {
          const corps = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(corps.error ?? "indisponible");
          return;
        }

        await charger();
      } catch {
        setErreur("indisponible");
      } finally {
        setEnCours((s) => {
          const apres = new Set(s);
          apres.delete(ligne.id);
          return apres;
        });
      }
    },
    [charger]
  );

  if (erreur === "sans_acces") return <Vide message={t("absences_vide")} />;

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (etat.sansPortee) return <Vide message={t("absences_vide")} />;

  /**
   * **Le filtre ne touche pas à l'appel.** Faire l'appel porte sur une classe
   * entière, devant elle : un appel filtré sur un nom serait un appel faux.
   * Il ne s'applique donc qu'aux lectures — la pile, le jour, les cumuls.
   */
  const montre = <T extends { eleveId: string }>(lignes: T[]) =>
    eleveId ? lignes.filter((l) => l.eleveId === eleveId) : lignes;

  const pile = montre(etat.pile);
  const duJour = montre(etat.duJour);
  const recapitulatif = eleveId
    ? etat.recapitulatif.filter((c) => c.eleveId === eleveId)
    : etat.recapitulatif;
  const parMatiere = eleveId
    ? etat.parMatiere.filter((c) => c.eleveId === eleveId)
    : etat.parMatiere;

  /**
   * Ce que la saisie propose : au plus huit noms, sur le nom **et** la classe
   * — on cherche aussi bien « Aya » que « MP2 ». Au-delà, la liste cesse
   * d'aider ; il suffit de taper une lettre de plus.
   */
  const propositions = cherche.trim()
    ? etat.eleves
        .filter((e) =>
          `${e.eleve} ${e.classe ?? ""}`.toLowerCase().includes(cherche.trim().toLowerCase())
        )
        .slice(0, 8)
    : [];

  const choisi = eleveId ? etat.eleves.find((e) => e.id === eleveId) ?? null : null;

  const choixDePeriode = (
    <div className="inline-flex rounded-md border border-border overflow-hidden">
      {(["mois", "trimestre", "annee"] as const).map((e) => (
        <button
          key={e}
          onClick={() => setEtendue(e)}
          className={cn(
            "px-3 py-2 text-sm",
            etendue === e ? "bg-primary/10 text-primary font-medium" : "hover:bg-muted"
          )}
        >
          {t(`etendue_${e}`)}
        </button>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_absences")}</span>

        {/* **Chercher un élève par son nom.** Sur plusieurs centaines de
            lignes, le faire à l'œil est le travail que l'écran doit rendre.
            Absent pour l'élève : chercher parmi les siens n'a pas d'objet. */}
        {etat.eleves.length > 0 && (
          <div className="relative w-full sm:w-64">
            <input
              value={choisi ? choisi.eleve : cherche}
              onChange={(e) => {
                setCherche(e.target.value);
                setEleveId(null);
              }}
              placeholder={t("absences_chercher")}
              title={t("absences_chercher_aide")}
              className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
            />

            {choisi ? (
              <button
                onClick={() => {
                  setEleveId(null);
                  setCherche("");
                }}
                title={t("absences_chercher_effacer")}
                className="absolute end-1 top-1/2 -translate-y-1/2 rounded px-1.5 text-xs text-muted-foreground hover:bg-muted"
              >
                ×
              </button>
            ) : (
              propositions.length > 0 && (
                <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-border bg-background shadow-md">
                  {propositions.map((e) => (
                    <li key={e.id}>
                      <button
                        onClick={() => {
                          setEleveId(e.id);
                          setCherche("");
                        }}
                        className="flex w-full items-baseline gap-2 px-2 py-1 text-start text-sm hover:bg-muted"
                      >
                        <span>{e.eleve}</span>
                        {e.classe && (
                          <span className="ms-auto text-xs text-muted-foreground">{e.classe}</span>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )
            )}
          </div>
        )}

        {!etat.sesPropresAbsences && <div className="w-full sm:w-auto sm:ms-auto">{choixDePeriode}</div>}
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-8">
        {/* ---------- le professeur : faire l'appel ----------

            **Ses séances à lui, et rien d'autre** (règle 33). La scolarité
            détient aussi le droit d'appel — il lui faut, pour surveiller les
            DS —, mais ce geste-là se fait depuis l'en-tête du devoir, dans
            *Saisie des notes*. Ici elle n'a aucune séance : la section ne
            s'affiche donc pas. Un « aucune séance » afficherait une porte
            derrière laquelle il n'y a rien. */}
        {etat.peutAppeler && etat.enseigne && mesSeances.length > 0 && (
          <Section titre={t("absences_faire_appel")}>
            {(
              <ul className="space-y-1">
                {mesSeances.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2"
                  >
                    <span className="font-medium">{s.matiereCourt ?? s.matiere ?? "—"}</span>
                    <span className="text-sm text-muted-foreground">{s.classe}</span>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {heure(s.debut)}–{heure(s.fin)}
                    </span>
                    <button
                      onClick={() => setAppelOuvert(s.id)}
                      className={cn(
                        "ms-auto inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm",
                        s.appelFait
                          ? "border border-border hover:bg-muted"
                          : "bg-primary text-primary-foreground"
                      )}
                    >
                      <UserRoundCheck className="w-4 h-4" />
                      {s.appelFait ? t("absences_appel_refaire") : t("absences_appel_faire")}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}

        {/* ---------- la scolarité : la pile à justifier ---------- */}
        {etat.peutJustifier && (
          <Section
            titre={t("absences_a_justifier")}
            indice={t("absences_delai", { heures: etat.delaiHeures })}
            aide={t("absences_delai_aide")}
          >
            {pile.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("absences_pile_vide")}</p>
            ) : (
              parClasse(pile).map(([classe, lignes]) => (
                <div key={classe} className="space-y-2">
                  <h4 className="text-sm font-semibold">{classe}</h4>
                  {lignes.map((l) => (
                    <LigneAJustifier
                      key={l.id}
                      ligne={l}
                      aujourdhui={etat.aujourdhui}
                      enCours={enCours.has(l.id)}
                      onJustifier={justifier}
                      onLever={lever}
                    />
                  ))}
                </div>
              ))
            )}
          </Section>
        )}

        {/* ---------- le professeur : qui manque aujourd'hui ---------- */}
        {etat.peutAppeler && (
          <Section titre={t("absences_du_jour")}>
            {duJour.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("absences_aucune_du_jour")}</p>
            ) : (
              parClasse(duJour).map(([classe, lignes]) => (
                <div key={classe} className="space-y-1">
                  <h4 className="text-sm font-semibold">{classe}</h4>
                  <ul className="space-y-1">
                    {lignes.map((l) => (
                      <li
                        key={l.id}
                        className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                      >
                        <span className="font-medium">{l.eleve}</span>
                        <span className="text-muted-foreground">{l.matiere ?? "—"}</span>
                        <span className="text-muted-foreground tabular-nums">
                          {heure(l.debut)}–{heure(l.fin)}
                        </span>
                        <Pastille etat={l.etat} />
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </Section>
        )}

        {/* ---------- les cumuls ---------- */}
        {etat.peutJustifier && (
          <Section
            titre={t("absences_recapitulatif")}
            indice={t("absences_bornes", { du: etat.bornes.du, au: etat.bornes.au })}
            aide={t("absences_bornes_aide")}
          >
            <Cumuls
              lignes={recapitulatif}
              detail={{
                lignes: etat.detail,
                deplies,
                basculer: (id) =>
                  setDeplies((d) => {
                    const apres = new Set(d);
                    if (apres.has(id)) apres.delete(id);
                    else apres.add(id);
                    return apres;
                  }),
                aujourdhui: etat.aujourdhui,
                enCours,
                onJustifier: justifier,
                onLever: lever,
              }}
            />
          </Section>
        )}

        {etat.peutAppeler && parMatiere.length > 0 && (
          <Section
            titre={t("absences_ma_matiere")}
            indice={t("absences_bornes", { du: etat.bornes.du, au: etat.bornes.au })}
            aide={t("absences_bornes_aide")}
          >
            <Cumuls lignes={parMatiere} avecMatiere />
          </Section>
        )}

        {/* ---------- l'élève : son historique ---------- */}
        {etat.sesPropresAbsences && (
          <Section titre={t("absences_mon_historique")}>
            {etat.mesAbsences.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("absences_aucune_mienne")}</p>
            ) : (
              <ul className="space-y-1">
                {etat.mesAbsences.map((l) => (
                  <li
                    key={l.id}
                    className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <span className="tabular-nums">{jour(l.debut)}</span>
                    <span className="font-medium">{l.matiere ?? "—"}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {heure(l.debut)}–{heure(l.fin)}
                    </span>
                    <Pastille etat={l.etat} />
                    <button
                      type="button"
                      onClick={() => setReclamee(`/api/sis/reclamations/objet?nature=absence&objet=${encodeURIComponent(l.seanceId)}`)}
                      className="ml-auto rounded px-2 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      {t("reclamer")}
                    </button>
                    {l.motif && <span className="w-full text-muted-foreground">{l.motif}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )}
      </div>

      {reclamee && <Reclamation adresse={reclamee} onFerme={() => setReclamee(null)} />}
      <ConfirmDialog {...confirmation} />

      {appelOuvert && (
        <ModaleAppel
          seanceIds={[appelOuvert]}
          onFerme={fermerLAppel}
          onValide={() => {
            fermerLAppel();
            charger();
          }}
        />
      )}
    </div>
  );
}

/**
 * Un titre, et au plus une **donnée** à côté — un délai, des bornes. Ce qui
 * expliquerait va dans son `title` : la fonction d'un écran de gestion
 * s'acquiert en deux usages, la phrase resterait tous les jours.
 */
function Section({
  titre,
  indice,
  aide,
  children,
}: {
  titre: string;
  indice?: string;
  aide?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline gap-2">
        <h3 className="text-sm font-semibold">{titre}</h3>
        {indice && (
          <span title={aide} className="text-xs text-muted-foreground tabular-nums">
            {indice}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/**
 * **Un champ modifiable posé à côté de ce qui ne l'est pas.** La date et le
 * motif restent gris tant que l'interrupteur est fermé : ce sont les pièces
 * d'une décision qui n'a pas été prise.
 */
function LigneAJustifier({
  ligne,
  aujourdhui,
  enCours,
  onJustifier,
  onLever,
  sansNom = false,
}: {
  ligne: Ligne;
  aujourdhui: string;
  enCours: boolean;
  onJustifier: (l: Ligne, justifiee: boolean, date: string, motif: string) => void;
  onLever?: (l: Ligne) => void;
  /** Dans le détail d'un élève, son nom est déjà au-dessus. */
  sansNom?: boolean;
}) {
  const t = useTranslations("sis");
  const [justifiee, setJustifiee] = useState(ligne.etat === "justifiee");
  const [date, setDate] = useState(ligne.dateJustificatif ?? aujourdhui);
  const [motif, setMotif] = useState(ligne.motif ?? "");

  const heuresRestantes = ligne.resteMinutes === null ? null : Math.floor(ligne.resteMinutes / 60);

  return (
    <div className="rounded-md border border-border px-3 py-2.5 space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {!sansNom && <span className="font-medium">{ligne.eleve}</span>}
        <span className="text-muted-foreground tabular-nums">
          {jour(ligne.debut)} · {heure(ligne.debut)}–{heure(ligne.fin)}
        </span>
        <span className="text-muted-foreground">{ligne.matiere ?? "—"}</span>
        {heuresRestantes !== null && (
          <span
            title={t("absences_reste_aide")}
            className={cn(
              "ms-auto text-xs tabular-nums",
              heuresRestantes < 6 ? "text-destructive font-medium" : "text-muted-foreground"
            )}
          >
            {t("absences_reste", { heures: Math.max(0, heuresRestantes) })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={justifiee}
            disabled={enCours}
            onChange={(e) => {
              setJustifiee(e.target.checked);
              onJustifier(ligne, e.target.checked, date, motif);
            }}
            className="h-4 w-4 rounded border-border"
          />
          {t("absences_justifiee")}
        </label>

        <label className="inline-flex items-center gap-2 text-sm">
          <span className="text-xs text-muted-foreground">{t("absences_date_justificatif")}</span>
          <input
            type="date"
            value={date}
            disabled={!justifiee || enCours}
            onChange={(e) => setDate(e.target.value)}
            onBlur={() => justifiee && onJustifier(ligne, true, date, motif)}
            className="rounded-md border border-border bg-background px-2 py-1 text-sm disabled:opacity-50"
          />
        </label>

        <label className="flex-1 min-w-[12rem] inline-flex items-center gap-2 text-sm">
          <span className="text-xs text-muted-foreground">{t("absences_motif")}</span>
          <input
            value={motif}
            disabled={!justifiee || enCours}
            onChange={(e) => setMotif(e.target.value)}
            onBlur={() => justifiee && onJustifier(ligne, true, date, motif)}
            className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm disabled:opacity-50"
          />
        </label>

        {enCours && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
        {onLever && <BoutonLever onLever={() => onLever(ligne)} enCours={enCours} />}
      </div>
    </div>
  );
}

function BoutonLever({ onLever, enCours }: { onLever: () => void; enCours: boolean }) {
  const t = useTranslations("sis");
  return (
    <button
      type="button"
      onClick={onLever}
      disabled={enCours}
      title={t("absences_lever_aide")}
      className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-destructive hover:bg-muted disabled:opacity-60"
    >
      <UserRoundX className="w-3.5 h-3.5" />
      {t("absences_lever")}
    </button>
  );
}

/** Le détail d'un élève : ses absences de la période, une à une (0.03.4). */
function DetailDeLEleve({
  lignes,
  aujourdhui,
  enCours,
  onJustifier,
  onLever,
}: {
  lignes: Ligne[];
  aujourdhui: string;
  enCours: Set<string>;
  onJustifier: (l: Ligne, justifiee: boolean, date: string, motif: string) => void;
  onLever: (l: Ligne) => void;
}) {
  return (
    <ul className="space-y-1.5 py-2">
      {lignes.map((l) =>
        l.etat === "a_justifier" ? (
          <li key={l.id}>
            <LigneAJustifier ligne={l} aujourdhui={aujourdhui} enCours={enCours.has(l.id)} onJustifier={onJustifier} onLever={onLever} sansNom />
          </li>
        ) : (
          <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-md border border-border px-3 py-2 text-sm">
            <span className="tabular-nums text-muted-foreground">
              {jour(l.debut)} · {heure(l.debut)}–{heure(l.fin)}
            </span>
            <span>{l.matiere ?? "—"}</span>
            <Pastille etat={l.etat} />
            <BoutonLever onLever={() => onLever(l)} enCours={enCours.has(l.id)} />
            {l.motif && <span className="w-full text-xs text-muted-foreground">{l.motif}</span>}
          </li>
        )
      )}
    </ul>
  );
}

interface DetailDesCumuls {
  lignes: Ligne[];
  deplies: Set<string>;
  basculer: (eleveId: string) => void;
  aujourdhui: string;
  enCours: Set<string>;
  onJustifier: (l: Ligne, justifiee: boolean, date: string, motif: string) => void;
  onLever: (l: Ligne) => void;
}

function Cumuls({ lignes, avecMatiere = false, detail }: { lignes: Cumul[]; avecMatiere?: boolean; detail?: DetailDesCumuls }) {
  const t = useTranslations("sis");

  if (lignes.length === 0) return <p className="text-sm text-muted-foreground">{t("absences_aucun_cumul")}</p>;

  return (
    <div className="space-y-4">
      {parClasse(lignes).map(([classe, groupe]) => (
        <div key={classe} className="space-y-1">
          <h4 className="text-sm font-semibold">{classe}</h4>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground text-start">
                  <th className="py-1 text-start font-normal">{t("absences_eleve")}</th>
                  {avecMatiere && <th className="py-1 text-start font-normal">{t("champ_matiere")}</th>}
                  <th className="py-1 ps-2 text-end font-normal">{t("absences_justifiees")}</th>
                  <th className="py-1 ps-2 text-end font-normal">{t("absences_non_justifiees")}</th>
                  <th className="py-1 ps-2 text-end font-normal">{t("absences_en_attente")}</th>
                </tr>
              </thead>
              <tbody>
                {groupe.map((c) => {
                  const ouvert = !!detail?.deplies.has(c.eleveId);
                  const siennes = detail ? detail.lignes.filter((l) => l.eleveId === c.eleveId && l.classeId === c.classeId) : [];
                  return (
                    <Fragment key={`${c.eleveId}-${c.matiere ?? ""}`}>
                      <tr
                        className={cn("border-t border-border", detail && "cursor-pointer hover:bg-muted/50")}
                        onClick={detail ? () => detail.basculer(c.eleveId) : undefined}
                        aria-expanded={detail ? ouvert : undefined}
                      >
                        <td className="py-1.5">
                          <span className="inline-flex items-center gap-1">
                            {detail && (ouvert ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />)}
                            {c.eleve}
                          </span>
                        </td>
                        {avecMatiere && <td className="py-1.5 text-muted-foreground">{c.matiere ?? "—"}</td>}
                        <td className="py-1.5 text-end tabular-nums">{c.justifiees}</td>
                        <td className="py-1.5 text-end tabular-nums font-medium">{c.nonJustifiees}</td>
                        <td className="py-1.5 text-end tabular-nums text-muted-foreground">{c.aJustifier}</td>
                      </tr>
                      {detail && ouvert && (
                        <tr>
                          <td colSpan={avecMatiere ? 5 : 4}>
                            <DetailDeLEleve lignes={siennes} aujourdhui={detail.aujourdhui} enCours={detail.enCours} onJustifier={detail.onJustifier} onLever={detail.onLever} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

function Pastille({ etat }: { etat: Ligne["etat"] }) {
  const t = useTranslations("sis");

  return (
    <span
      className={cn(
        "ms-auto rounded-full px-2 py-0.5 text-xs",
        etat === "justifiee" && "bg-primary/10 text-primary",
        etat === "non_justifiee" && "bg-destructive/10 text-destructive",
        etat === "a_justifier" && "bg-muted text-muted-foreground"
      )}
    >
      {t(`absence_${etat}`)}
    </span>
  );
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <ClipboardList className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
