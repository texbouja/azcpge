"use client";

import { useMemo, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarPlus, FileText, Loader2, Pencil, Plus, Send, Trash2, Undo2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ModalePeriode, type PeriodeExistante } from "@/components/sis/modale-periode";
import { descendEnSeances, NATURE_DE_L_ACTIVITE, NATURE_DU_RATTRAPAGE, NATURE_DU_TIPE } from "@/lib/sis/natures";
import { useNaturesDuTemps } from "@/hooks/use-natures-du-temps";
import { TexteDeMessage } from "@/components/fils/texte";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { correspond } from "@/lib/sis/filtre-texte";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **L'agenda — les périodes de l'année.**
 *
 * Il porte ce que la grille ne sait pas porter : ce qui a une durée mais pas
 * de récurrence. Un trimestre, des vacances, un concours blanc sur trois
 * jours, un conseil. La liste se lit dans l'ordre des dates, parce que c'est
 * l'ordre dans lequel l'année arrive.
 *
 * **Deux états, et la différence se voit.** *Planifiée* : la période n'existe
 * que dans cet écran. *Intégrée* : ses séances sont dans les emplois du temps
 * et les feuilles d'appel. Le passage de l'un à l'autre est un geste distinct
 * de l'enregistrement — on ne publie pas en sauvegardant un formulaire, parce
 * que publier fait sonner deux cents téléphones.
 */
interface Periode {
  id: string;
  annee: string;
  libelle: string;
  type: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  etat: string;
  classes: Array<string | null>;
  classeIds: string[];
  /** La matière de l'événement, quand il en vise une. */
  matiereId: string | null;
  /** Vrai s'il a son entrée dans l'écran Devoirs — ou, pour une colle, s'il est dans le flux des colles. */
  publie: boolean;
  /** Un rattrapage de colle (0.22) : ses groupes, son colleur, sa salle. */
  groupes: string[];
  /** Ses élèves nommés (0.22.16) : leurs identifiants, et « Prénom NOM ». */
  eleves?: string[];
  /** Un événement d'activité (0.20.10) : son activité, dont le nom tient lieu de nature. */
  activite?: { id: string; nom: string } | null;
  nommes?: string[];
  colleurId: string | null;
  colleur: string | null;
  salle: string | null;
  /** Une échéance TIPE : `concours` ou `centre` (0.90). */
  sorte: string | null;
  /** Ce que l'élève y fait, en Markdown (0.90). */
  description: string | null;
  /** Faux : « Ne pas remplacer » (0.03.2). */
  remplace: boolean;
}

const CRITERES = ["etat", "publication", "nature", "classe", "texte"] as const;
type Critere = (typeof CRITERES)[number];

/** Ce qui se publie et garde son état : un DS, un rattrapage de colle. */
const sePublie = (p: Periode) => p.type === "devoir" || p.type === NATURE_DU_RATTRAPAGE || p.type === NATURE_DE_L_ACTIVITE;
const jjmm = (j: string) => `${j.slice(8, 10)}/${j.slice(5, 7)}`;

export function Agenda() {
  const t = useTranslations("sis");
  // Les natures, leurs mots et ce qu'elles font : ceux de la direction (0.03.10).
  const { comportements, libelle: libelleDeLaNature } = useNaturesDuTemps();
  const [periodes, setPeriodes] = useState<Periode[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [edite, setEdite] = useState<{ periode: PeriodeExistante | null } | null>(null);
  const { envoyer: envoyerAvecApercu, fenetre: fenetreDApercu } = useApercuDuTemps();
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  // **Le filtre à critères cumulables**, celui des autres écrans : état,
  // publication, nature, classe, et le texte libre sur tous les champs.
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  /**
   * **La publication dans Devoirs est un acte à part** (règle 6), de la même
   * forme que l'intégration dans les emplois du temps : un bouton qui bascule.
   * Ce qui ne tient pas se dit au moment de publier, pas au moment de
   * programmer.
   */
  const [refusDePublier, setRefusDePublier] = useState<{ id: string; erreur: string } | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [rechargement, setRechargement] = useState(0);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const r = await apiFetch("/api/sis/periodes", { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) {
          setErreur(r.status === 404 ? "sans_acces" : "indisponible");
          return;
        }
        const corps = (await r.json()) as { periodes: Periode[]; peutEcrire?: boolean };
        setPeriodes(corps.periodes ?? []);
        setPeutEcrire(!!corps.peutEcrire);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [rechargement]);

  /**
   * **L'intégration est un acte.** Elle fait descendre la période dans les
   * emplois du temps et les feuilles d'appel — et, par eux, dans les
   * téléphones. On ne la déclenche donc pas en enregistrant un formulaire.
   */
  const integrer = async (id: string, veut: boolean) => {
    setEnCours(id);

    try {
      // Ce que l'intégration retire — les séances qu'elle remplace — se confirme (0.03.2).
      // Retirer des emplois du temps retire les séances de la période : cela se confirme toujours (0.02.9).
      const r = await envoyerAvecApercu(
        `/api/sis/periodes/${id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ integrer: veut }),
        },
        { toujours: !veut }
      );
      if (!r) return;
      if (!r.ok) setErreur("indisponible");
      else setRechargement((n) => n + 1);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  /**
   * **Publier dans Devoirs, ou l'en retirer.**
   *
   * Le refus se nomme et **s'affiche sur la carte** : c'est là que l'éditeur
   * regarde, et c'est là qu'il corrigera. Le renvoyer dans un bandeau commun
   * lui ferait chercher de quel événement il parle.
   */
  const publier = async (id: string, veut: boolean, face: "devoir" | "colle" | "activite" = "devoir") => {
    setEnCours(id);
    setRefusDePublier(null);

    try {
      const init = {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ publier: veut }),
      };
      // Publier un DS pose ses séances, qui remplacent : l'aperçu d'abord (0.03.2).
      const r = face === "devoir" && veut ? await envoyerAvecApercu(`/api/sis/periodes/${id}/${face}`, init) : await apiFetch(`/api/sis/periodes/${id}/${face}`, init);
      if (!r) return;

      if (r.ok) {
        setRechargement((n) => n + 1);
        return;
      }

      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setRefusDePublier({ id, erreur: c.error ?? "indisponible" });
    } catch {
      setRefusDePublier({ id, erreur: "indisponible" });
    } finally {
      setEnCours(null);
    }
  };

  /** **Une échéance TIPE s'écrit dans le calendrier de ses classes** (0.90). */
  const [publiee, setPubliee] = useState<{ id: string; n: number } | null>(null);
  const publierLEcheance = async (id: string) => {
    setEnCours(id);
    setRefusDePublier(null);
    setPubliee(null);
    try {
      const r = await apiFetch(`/api/sis/periodes/${id}/echeance`, { method: "POST", headers: getActiveAccountSlotHeaders() });
      const c = (await r.json().catch(() => ({}))) as { error?: string; calendriers?: number };
      if (r.ok) setPubliee({ id, n: c.calendriers ?? 0 });
      else setRefusDePublier({ id, erreur: c.error ?? "indisponible" });
    } catch {
      setRefusDePublier({ id, erreur: "indisponible" });
    } finally {
      setEnCours(null);
    }
  };

  const retirer = async (id: string) => {
    const periode = periodes?.find((p) => p.id === id);
    if (!(await demander({ title: t("periode_supprimer"), message: t("periode_supprimer_message", { libelle: periode?.libelle ?? "" }), confirmText: t("periode_supprimer"), variant: "destructive" }))) return;
    setEnCours(id);

    try {
      const r = await apiFetch(`/api/sis/periodes/${id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
      if (!r.ok) setErreur("indisponible");
      else setRechargement((n) => n + 1);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  const valeursDe = (p: Periode) => (critere: Critere): string[] => {
    if (critere === "etat") return descendEnSeances(p.type, comportements) ? [t(p.etat === "integree" ? "agenda_integre" : "agenda_non_integre")] : [];
    if (critere === "publication") return sePublie(p) ? [t(p.publie ? "agenda_publie" : "agenda_non_publie")] : [];
    if (critere === "nature") return [p.activite?.nom ?? libelleDeLaNature(p.type, true)];
    if (critere === "classe") return p.type === "trimestre" ? [] : p.classes.filter((c): c is string => !!c);
    return [];
  };
  const valeursPossibles = useMemo(() => {
    const vues = new Map<string, Filtre<Critere>>();
    for (const p of periodes ?? [])
      for (const critere of CRITERES) for (const valeur of valeursDe(p)(critere)) vues.set(`${critere}|${valeur}`, { critere, valeur });
    const rang = (f: Filtre<Critere>) => CRITERES.indexOf(f.critere);
    return [...vues.values()].sort((a, b) => rang(a) - rang(b) || a.valeur.localeCompare(b.valeur, "fr"));
    // `valeursDe` ne dépend que de `t` et des natures.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodes, t, comportements, libelleDeLaNature]);
  const visibles = (periodes ?? []).filter(
    (p) =>
      retenuPar(valeursDe(p), filtres.filter((f) => f.critere !== "texte")) &&
      filtres
        .filter((f) => f.critere === "texte")
        .every((f) =>
          correspond(f.valeur, [
            p.libelle,
            p.activite?.nom ?? libelleDeLaNature(p.type, true),
            p.sorte && t(`sorte_${p.sorte}`),
            p.debutLe,
            p.finLe,
            jjmm(p.debutLe),
            jjmm(p.finLe),
            p.heureDebut,
            p.heureFin,
            p.type === "trimestre" ? t("toutes_les_classes") : p.classes.filter(Boolean).join(" "),
            p.groupes.join(" "),
            (p.nommes ?? []).join(" "),
            p.colleur,
            p.salle,
            p.description,
            ...valeursDe(p)("etat"),
            ...valeursDe(p)("publication"),
          ])
        )
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="text-base font-semibold me-auto">
          <span className="hidden sm:inline">{t("ecran_agenda")}</span>
          {periodes && (
            <span className="text-sm font-normal text-muted-foreground sm:ms-2">
              {filtres.length ? `${visibles.length} / ${periodes.length}` : periodes.length}
            </span>
          )}
        </h2>

        {peutEcrire && (
          <button
            onClick={() => setEdite({ periode: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("periode_poser")}
          </button>
        )}
      </div>

      {periodes && periodes.length > 0 && (
        <div className="px-4 pt-3">
          <ChampDeFiltres
            valeurs={valeursPossibles}
            filtres={filtres}
            onChange={setFiltres}
            libelle={(c) => t(`agenda_critere_${c}`)}
            indication={t("agenda_filtre")}
            libre="texte"
          />
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide message={erreur === "sans_acces" ? t("agenda_vide") : t("indisponible")} />
        ) : periodes === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : periodes.length === 0 ? (
          <Vide message={t("agenda_vide")} />
        ) : visibles.length === 0 ? (
          <Vide message={t("agenda_filtre_vide")} />
        ) : (
          <ul className="space-y-2">
            {visibles.map((p) => (
              <li key={p.id} className="rounded-md border border-border px-3 py-2.5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="font-medium">{p.libelle}</span>
                  <span className="text-xs text-muted-foreground">
                    {p.activite?.nom ?? libelleDeLaNature(p.type, true)}
                    {p.type === NATURE_DU_TIPE && p.sorte && <> · {t(`sorte_${p.sorte}`)}</>}
                  </span>
                  {/* Ce qui encadre n'a pas d'état à montrer : un trimestre,
                      la fenêtre d'un colloscope. */}
                  {descendEnSeances(p.type, comportements) && (
                    <span
                      className={cn(
                        "ms-auto text-xs",
                        p.etat === "integree" ? "text-primary font-medium" : "text-muted-foreground"
                      )}
                    >
                      {t(`periode_etat_${p.etat}`)}
                    </span>
                  )}
                </div>
                <div className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {p.debutLe} → {p.finLe} · {p.heureDebut}–{p.heureFin}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {p.type === "trimestre"
                    ? t("toutes_les_classes")
                    : p.classes.filter(Boolean).join(", ")}
                  {p.type === NATURE_DU_RATTRAPAGE && p.groupes.length > 0 && <> · {p.groupes.join(", ")}</>}
                  {p.type === NATURE_DU_RATTRAPAGE && (p.nommes?.length ?? 0) > 0 && <> · {p.nommes?.join(", ")}</>}
                </div>
                {p.description && (
                  <div className="mt-2">
                    <TexteDeMessage texte={p.description} />
                  </div>
                )}
                {p.type === NATURE_DU_RATTRAPAGE && (p.colleur || p.salle) && (
                  <div className="mt-1 text-xs text-muted-foreground">
                    {[p.colleur, p.salle].filter(Boolean).join(" · ")}
                  </div>
                )}

                {peutEcrire && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {/* **Un trimestre découpe l'année, il n'y pose rien.** Il
                        vaut pour toutes les classes et ne descend ni dans les
                        emplois du temps ni dans les calendriers — l'intégrer
                        produirait des milliers de séances vides. */}
                    {p.type === "trimestre" ? (
                      <span className="text-xs text-muted-foreground">{t("trimestre_encadre")}</span>
                    ) : !descendEnSeances(p.type, comportements) ? null : (
                    <button
                      onClick={() => integrer(p.id, p.etat !== "integree")}
                      disabled={enCours === p.id}
                      title={t(p.etat === "integree" ? "periode_retirer_des_edt_titre" : comportements.remplacent.has(p.type) && p.remplace !== false ? "periode_integrer_titre_remplace" : "periode_integrer_titre")}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
                        p.etat === "integree" ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
                      )}
                    >
                      {enCours === p.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : p.etat === "integree" ? (
                        <Undo2 className="w-3.5 h-3.5" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      {p.etat === "integree" ? t("periode_retirer_des_edt") : t("periode_integrer")}
                    </button>
                    )}

                    {/* Le rattrapage de colle se publie comme un DS : publié, il
                        entre dans le flux des colles et prévient les élèves. */}
                    {p.type === NATURE_DU_RATTRAPAGE && (
                      <button
                        onClick={() => publier(p.id, !p.publie, "colle")}
                        disabled={enCours === p.id}
                        title={p.publie ? t("colle_depublier_aide") : t("colle_publier_aide")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
                          p.publie
                            ? "border-border hover:bg-muted"
                            : "border-primary text-primary hover:bg-primary/10"
                        )}
                      >
                        {enCours === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        {p.publie ? t("devoir_depublier") : t("devoir_publier")}
                      </button>
                    )}

                    {/* Une épreuve d'activité se publie, intégrée : ses séances entrent dans Mes tâches et Absences (0.20.10). */}
                    {p.type === NATURE_DE_L_ACTIVITE && (
                      <button
                        onClick={() => publier(p.id, !p.publie, "activite")}
                        disabled={enCours === p.id || (!p.publie && p.etat !== "integree")}
                        title={t(p.publie ? "activite_depublier_aide" : "activite_publier_aide")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
                          p.publie ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
                        )}
                      >
                        {enCours === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        {p.publie ? t("activite_depublier") : t("activite_publier")}
                      </button>
                    )}

                    {p.type === NATURE_DU_TIPE && (
                      <button
                        onClick={() => publierLEcheance(p.id)}
                        disabled={enCours === p.id}
                        title={t("echeance_publier_aide")}
                        className="inline-flex items-center gap-1.5 rounded-md border border-primary px-2 py-1.5 text-xs text-primary hover:bg-primary/10 disabled:opacity-60"
                      >
                        {enCours === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        {t("echeance_publier")}
                      </button>
                    )}
                    {publiee?.id === p.id && (
                      <span className="text-xs text-muted-foreground tabular-nums">{t("echeance_publiee", { n: publiee.n })}</span>
                    )}

                    {/* Le bouton n'existe que sur ce qu'il peut publier. */}
                    {p.type === "devoir" && (
                      <button
                        onClick={() => publier(p.id, !p.publie)}
                        disabled={enCours === p.id}
                        title={p.publie ? t("devoir_depublier_aide") : t("devoir_publier_aide")}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
                          p.publie
                            ? "border-border hover:bg-muted"
                            : "border-primary text-primary hover:bg-primary/10"
                        )}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {p.publie ? t("devoir_depublier") : t("devoir_publier")}
                      </button>
                    )}

                    <button
                      onClick={() => setEdite({ periode: { ...p, classeIds: p.classeIds } })}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      {t("editer")}
                    </button>

                    <button
                      onClick={() => retirer(p.id)}
                      disabled={enCours === p.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1.5 text-xs text-destructive hover:bg-muted disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t("periode_supprimer")}
                    </button>
                  </div>
                )}

                {/* Le refus se lit sur la carte qu'il concerne. */}
                {refusDePublier?.id === p.id && (
                  <p
                    role="alert"
                    className="mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs"
                  >
                    {t(`erreur_${refusDePublier.erreur}`)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {peutEcrire && periodes && (
        <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">{t("agenda_integration_aide")}</p>
      )}

      <ConfirmDialog {...confirmation} />
      {fenetreDApercu}
      {edite && (
        <ModalePeriode
          periode={edite.periode}
          onFerme={() => setEdite(null)}
          onPosee={() => {
            setEdite(null);
            setRechargement((n) => n + 1);
          }}
          onDefait={() => setRechargement((n) => n + 1)}
        />
      )}
    </div>
  );
}

function Vide({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <CalendarPlus className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}
