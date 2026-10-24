"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { CalendrierDesSimulations } from "@/components/sis/calendrier-des-simulations";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Send, Undo2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { feuillesActives, lireFeuilles } from "@/lib/import/classeur";
import { cellule } from "@/lib/import/lecture";
import { COLONNES_DU_COLLOSCOPE, EXEMPLE_DU_COLLOSCOPE } from "@/lib/import/colloscope";
import { cn } from "@/lib/utils";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lignesFiltrees, repond, SANS_COLLEUR, type Filtre } from "@/lib/sis/colloscope-filtre";
import { ModaleColle, ModaleLigneColle, type ChoixDeLaLigne, type LigneEditee } from "@/components/sis/modale-ligne-colle";
import { ModaleImport } from "@/components/sis/modale-import";

/**
 * **Le colloscope** (chantier 0.22, lot 3) — une table sans dates par classe.
 *
 * Chaque ligne porte une suite de groupes, une colonne par semaine du cycle,
 * et les créneaux qui la partagent. L'import suit le chemin commun (0.13) :
 * le classeur, les feuilles actives, la vérification, la correction en place,
 * puis l'enregistrement.
 */
interface Creneau {
  id: string;
  position: number;
  matiereId: string;
  matiere: string;
  colleurId: string | null;
  colleur: string | null;
  jour: number | null;
  debut: string | null;
  salle: string | null;
}

interface ColloscopeLu {
  classeId: string;
  nature: "colle" | "simulation";
  classe: string;
  colonnes: number;
  modifieLe: string | null;
  integreLe: string | null;
  publieLe: string | null;
  groupes: string[];
  lignes: Array<{ id: string; rang: number; rotation: string[]; creneaux: Creneau[] }>;
}

interface Niveau {
  niveau: string;
  debutLe: string | null;
  finLe: string | null;
  periodes: Array<{ id: string; debutLe: string; finLe: string }>;
  calculees: Array<{ debut: string; fin: string }>;
  semaines: number;
}

interface Etat {
  annee: string;
  colloscopes: ColloscopeLu[];
  niveaux: Niveau[];
  peutEcrire: boolean;
  choix: Omit<ChoixDeLaLigne, "groupes"> | null;
}

interface Faute {
  source: string;
  champ: string;
  motif: string;
  valeur: string;
}

interface Verification {
  feuilles: Array<{
    feuille: string;
    classe: { id: string; nom: string } | null;
    lignes: number;
    creneaux: number;
    fautes: Faute[];
    pret: boolean;
    ecrite: boolean;
  }>;
  colleurs: Array<{ ecrit: string; personne: { id: string; nom: string } | null; comment: string | null }>;
  personnes: Array<{ id: string; nom: string }>;
  classes: Array<{ id: string; nom: string }>;
}

export function Colloscope() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [classeId, setClasseId] = useState<string | null>(null);
  const [import_, setImport] = useState<{
    feuilles: Array<{ nom: string; lignes: string[][] }>;
    verification: Verification;
    choix: { classes: Record<string, string>; colleurs: Record<string, string> };
  } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [editee, setEditee] = useState<LigneEditee | null>(null);
  const [ajout, setAjout] = useState(false);
  // Gardé d'une classe à l'autre : « où colle-t-il ? » se lit en changeant d'onglet.
  const [filtre, setFiltre] = useState<Filtre>({ matiereId: "", colleurId: "" });
  const [vue, setVue] = useState<"table" | "semaine">("table");
  // Colle ou simulation de l'oral (0.14, lot 6) : chacune son colloscope.
  // `?nature=simulation` : la tâche du programme des simulations y mène (0.33).
  const natureDemandee = useSearchParams()?.get("nature");
  const [nature, setNature] = useState<"colle" | "simulation">(natureDemandee === "simulation" ? "simulation" : "colle");
  const [decrit, setDecrit] = useState(false);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch(`/api/sis/colloscope?nature=${nature}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }
      const e = (await r.json()) as Etat;
      setEtat(e);
      setClasseId((avant) => (avant && e.colloscopes.some((c) => c.classeId === avant) ? avant : (e.colloscopes[0]?.classeId ?? null)));
    } catch {
      setErreur("indisponible");
    }
  }, [nature]);

  useEffect(() => {
    charger();
  }, [charger]);

  const verifier = useCallback(
    async (
      feuilles: Array<{ nom: string; lignes: string[][] }>,
      choix: { classes: Record<string, string>; colleurs: Record<string, string> },
      enregistrer: boolean
    ) => {
      setEnCours(true);
      setErreur(null);
      try {
        const r = await apiFetch("/api/sis/colloscope/import", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ feuilles, choix, enregistrer, nature }),
        });
        const c = (await r.json().catch(() => ({}))) as Verification & { error?: string };
        if (!r.ok) {
          setErreur(c.error ?? "indisponible");
          return;
        }
        if (enregistrer && c.feuilles.some((f) => f.ecrite)) {
          setImport(null);
          await charger();
          return;
        }
        setImport({ feuilles, verification: c, choix });
      } catch {
        setErreur("indisponible");
      } finally {
        setEnCours(false);
      }
    },
    [charger, nature]
  );

  const ouvrir = async (f: File) => {
    setEnCours(true);
    try {
      const noms = feuillesActives(new Uint8Array(await f.arrayBuffer()));
      const lues = await lireFeuilles(f, noms);
      await verifier(
        lues.map((l) => ({ nom: l.nom, lignes: l.lignes.map((ligne) => ligne.map((c) => cellule(c))) })),
        { classes: {}, colleurs: {} },
        false
      );
    } catch {
      setErreur("fichier_illisible");
      setEnCours(false);
    }
  };

  if (erreur && !etat) {
    return (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const montre = etat.colloscopes.find((c) => c.classeId === classeId) ?? etat.colloscopes[0];
  const filtrant = !!(filtre.matiereId || filtre.colleurId);

  // Ce que les colloscopes de l'année portent : matières et colleurs.
  const tousLesCreneaux = etat.colloscopes.flatMap((c) => c.lignes.flatMap((l) => l.creneaux));
  const parNom = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1], "fr");
  const lesMatieres = [...new Map(tousLesCreneaux.map((c) => [c.matiereId, c.matiere])).entries()].sort(parNom);
  // Les colleurs de la matière choisie, comme dans la modale d'une ligne.
  const colleursDe = (matiereId: string) =>
    [
      ...new Map(
        tousLesCreneaux
          .filter((c) => c.colleurId && (!matiereId || c.matiereId === matiereId))
          .map((c) => [c.colleurId as string, c.colleur as string])
      ).entries(),
    ].sort(parNom);
  const lesColleurs = colleursDe(filtre.matiereId);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_colloscope")}</span>
        <div className="flex gap-1">
          {(["colle", "simulation"] as const).map((n) => (
            <button
              key={n}
              onClick={() => {
                setNature(n);
                setImport(null);
              }}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs",
                nature === n ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted"
              )}
            >
              {t(`nature_${n}`)}
            </button>
          ))}
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">{etat.annee}</span>

        {etat.peutEcrire && nature === "colle" && (
          <button
            onClick={() => setDecrit(true)}
            disabled={enCours}
            className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
            {t("colloscope_importer")}
          </button>
        )}
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-4">
        {nature === "simulation" ? (
          // Les simulations ont leur calendrier : un niveau, des cartes, un programme (0.33).
          <CalendrierDesSimulations />
        ) : import_ ? (
          <Import
            verification={import_.verification}
            choix={import_.choix}
            enCours={enCours}
            onChoix={(choix) => verifier(import_.feuilles, choix, false)}
            onEnregistre={() => verifier(import_.feuilles, import_.choix, true)}
            onAnnule={() => setImport(null)}
          />
        ) : etat.colloscopes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("colloscope_vide")}</p>
        ) : (
          <>
            {etat.niveaux.map((n) => (
              // Remontée quand les bornes lues changent : publiées ou corrigées
              // dans l'Agenda, ce sont les périodes qui les donnent.
              <LigneDuNiveau key={`${n.niveau}-${n.debutLe}-${n.finLe}`} niveau={n} peutEcrire={etat.peutEcrire} onFait={charger} />
            ))}
            <div className="flex flex-wrap items-center gap-1.5">
              {etat.colloscopes.map((c) => {
                // Une classe où le filtre ne trouve rien s'estompe.
                const trouve = !filtrant || lignesFiltrees(c.lignes, filtre).length > 0;
                return (
                  <button
                    key={c.classeId}
                    onClick={() => setClasseId(c.classeId)}
                    className={cn(
                      "rounded-md border px-2.5 py-1 text-xs",
                      c.classeId === montre?.classeId ? "border-primary text-primary" : "border-border hover:bg-muted",
                      !trouve && "opacity-40"
                    )}
                  >
                    {c.classe}
                  </button>
                );
              })}
              <div className="ms-auto flex flex-wrap items-center gap-1.5">
                <select
                  value={filtre.matiereId}
                  onChange={(e) => {
                    const matiereId = e.target.value;
                    // Un colleur qui ne colle pas la nouvelle matière ne filtrerait plus rien.
                    const garde =
                      !filtre.colleurId ||
                      filtre.colleurId === SANS_COLLEUR ||
                      colleursDe(matiereId).some(([id]) => id === filtre.colleurId);
                    setFiltre({ matiereId, colleurId: garde ? filtre.colleurId : "" });
                  }}
                  aria-label={t("champ_matiere")}
                  className={cn(
                    "rounded-md border bg-background px-2 py-1 text-xs",
                    filtre.matiereId ? "border-primary text-primary" : "border-border"
                  )}
                >
                  <option value="">{t("colloscope_filtre_matieres")}</option>
                  {lesMatieres.map(([id, nom]) => (
                    <option key={id} value={id}>
                      {nom}
                    </option>
                  ))}
                </select>
                <select
                  value={filtre.colleurId}
                  onChange={(e) => setFiltre((f) => ({ ...f, colleurId: e.target.value }))}
                  aria-label={t("champ_colleur")}
                  className={cn(
                    "max-w-[12rem] rounded-md border bg-background px-2 py-1 text-xs",
                    filtre.colleurId ? "border-primary text-primary" : "border-border"
                  )}
                >
                  <option value="">{t("colloscope_filtre_colleurs")}</option>
                  <option value={SANS_COLLEUR}>{t("colloscope_a_def")}</option>
                  {lesColleurs.map(([id, nom]) => (
                    <option key={id} value={id}>
                      {nom}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {(["table", "semaine"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setVue(v)}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs",
                    vue === v ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {t(`colloscope_vue_${v}`)}
                </button>
              ))}
              {etat.choix && montre && (
                <button
                  onClick={() => setAjout(true)}
                  className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t("colloscope_colle_ajouter")}
                </button>
              )}
            </div>
            {/* Des clés distinctes : deux frères de même clé, React retirait l'un pour l'autre et la semaine restait à l'écran (0.22.7). */}
            {montre && vue === "semaine" && <SemaineDeLaClasse key={`semaine-${nature}-${montre.classeId}`} classeId={montre.classeId} nature={nature} filtre={filtre} />}
            {montre && vue === "table" && (
              <Table
                colloscope={montre}
                filtre={filtre}
                onEdite={
                  etat.choix
                    ? (l) =>
                        setEditee({
                          id: l.id,
                          rang: l.rang,
                          rotation: l.rotation,
                          creneaux: l.creneaux.map((c) => ({
                            id: c.id,
                            matiereId: c.matiereId,
                            colleurId: c.colleurId,
                            jour: c.jour,
                            debut: c.debut,
                            salle: c.salle,
                          })),
                        })
                    : null
                }
              />
            )}
            {montre && etat.peutEcrire && <Actes key={`actes-${nature}-${montre.classeId}`} colloscope={montre} onFait={charger} />}
          </>
        )}
      </div>

      {decrit && (
        <ModaleImport
          titre={t("colloscope_import_titre", { nature: t(`nature_${nature}`) })}
          accept=".xlsx"
          fichier={[
            [t("import_format"), ".xlsx"],
            [t("import_feuilles"), t("colloscope_import_feuilles")],
            [t("import_entete"), t("colloscope_import_entete")],
            [t("colloscope_import_semaines"), t("colloscope_import_semaines_valeur")],
            [t("colloscope_creneaux"), t("colloscope_import_creneaux")],
            [t("import_lignes_lues"), t("colloscope_import_lignes")],
            [t("colloscope_a_def"), t("colloscope_import_a_def")],
          ]}
          colonnes={COLONNES_DU_COLLOSCOPE}
          exemple={EXEMPLE_DU_COLLOSCOPE}
          onFichier={(f) => {
            setDecrit(false);
            ouvrir(f);
          }}
          onFerme={() => setDecrit(false)}
        />
      )}

      {ajout && montre && etat.choix && (
        <ModaleColle
          classes={etat.colloscopes}
          classeId={montre.classeId}
          nature={nature}
          choix={etat.choix}
          matiere={filtre.matiereId}
          onFerme={() => setAjout(false)}
          onEcrite={(ecrite) => {
            setAjout(false);
            setClasseId(ecrite);
            charger();
          }}
        />
      )}

      {editee && montre && etat.choix && (
        <ModaleLigneColle
          ligne={editee}
          choix={{ ...etat.choix, groupes: montre.groupes }}
          onFerme={() => setEditee(null)}
          onEcrite={() => {
            setEditee(null);
            charger();
          }}
        />
      )}
    </div>
  );
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

interface ColleDatee {
  jour: string;
  debut: string;
  fin: string;
  colonne: number;
  etat: "a_lieu" | "en_vacances";
  matiereId: string;
  matiere: string;
  groupeColle: string;
  colleurId: string | null;
  colleur: string | null;
  salle: string | null;
}

/**
 * **Les colles datées d'une classe** (lot 4) : une semaine, colle par colle,
 * et celles de l'année qu'un jour de vacances fait tomber — à rattraper.
 */
function SemaineDeLaClasse({ classeId, nature, filtre }: { classeId: string; nature: string; filtre: Filtre }) {
  const t = useTranslations("sis");
  const [du, setDu] = useState<string | null>(null);
  const [lu, setLu] = useState<{
    lundi: string;
    sansPeriode: boolean;
    semaine: ColleDatee[];
    aRattraper: ColleDatee[];
  } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      setErreur(null);
      try {
        const r = await apiFetch(`/api/sis/colloscope/${classeId}?nature=${nature}${du ? `&du=${du}` : ""}`, {
          headers: getActiveAccountSlotHeaders(),
        });
        if (!vivant) return;
        if (!r.ok) {
          setErreur("indisponible");
          return;
        }
        setLu(await r.json());
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();
    return () => {
      vivant = false;
    };
  }, [classeId, nature, du]);

  if (erreur) return <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>;
  if (!lu) return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />;
  if (lu.sansPeriode) return <p className="text-sm text-muted-foreground">{t("erreur_fenetre_absente")}</p>;

  const semaine = lu.semaine.filter((c) => repond(c, filtre));
  const aRattraper = lu.aRattraper.filter((c) => repond(c, filtre));
  const jours = [...new Set(semaine.map((c) => c.jour))];
  const ligne = (c: ColleDatee, avecJour: boolean) => (
    <li key={`${c.debut}-${c.matiereId}-${c.groupeColle}`} className="grid grid-cols-[auto_1fr] gap-x-3 text-xs">
      <span className="tabular-nums text-muted-foreground">
        {avecJour && <>{t(JOURS[rangDuJour(c.jour)])} {court(c.jour)} · </>}
        {c.debut.slice(11, 16)}
      </span>
      <span className={cn("min-w-0", c.etat === "en_vacances" && "line-through opacity-60")}>
        <span className="font-medium">{c.matiere}</span>
        <span className="text-muted-foreground">
          {" · "}
          {c.groupeColle} · {c.colleur ?? t("colloscope_a_def")}
          {c.salle && <> · {c.salle}</>}
        </span>
      </span>
    </li>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <button
          onClick={() => setDu(jourDecale(lu.lundi, -7))}
          title={t("semaine_precedente")}
          aria-label={t("semaine_precedente")}
          className="rounded-md border border-border p-1 hover:bg-muted"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <span className="px-1 text-xs tabular-nums">
          {court(lu.lundi)} → {court(jourDecale(lu.lundi, 6))}
        </span>
        <button
          onClick={() => setDu(jourDecale(lu.lundi, 7))}
          title={t("semaine_suivante")}
          aria-label={t("semaine_suivante")}
          className="rounded-md border border-border p-1 hover:bg-muted"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        {semaine[0] && (
          <span className="ms-2 text-xs tabular-nums text-muted-foreground" title={t("colloscope_semaine_aide")}>
            {t("colloscope_semaine", { n: semaine[0].colonne })}
          </span>
        )}
      </div>

      {jours.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("colloscope_filtre_vide")}</p>
      ) : (
        jours.map((j) => (
          <section key={j}>
            <h3 className="mb-1 text-xs font-semibold">
              {t(JOURS[rangDuJour(j)])}{" "}
              <span className="font-normal tabular-nums text-muted-foreground">{court(j)}</span>
            </h3>
            <ul className="space-y-0.5">{semaine.filter((c) => c.jour === j).map((c) => ligne(c, false))}</ul>
          </section>
        ))
      )}

      {aRattraper.length > 0 && (
        <section className="rounded-md border border-border px-3 py-2">
          <h3 className="mb-1 text-xs font-semibold">
            {t("colloscope_a_rattraper")} <span className="font-normal tabular-nums text-muted-foreground">{aRattraper.length}</span>
          </h3>
          <ul className="space-y-0.5">{aRattraper.map((c) => ligne({ ...c, etat: "a_lieu" }, true))}</ul>
        </section>
      )}
    </div>
  );
}

/**
 * **Les périodes de colle d'un niveau** : ses bornes, les périodes qu'elles
 * donnent, et *Publier*, qui les écrit dans l'Agenda. Publiées, elles font
 * foi et se corrigent ici comme dans l'Agenda — ce sont les mêmes lignes.
 */
function LigneDuNiveau({ niveau, peutEcrire, onFait }: { niveau: Niveau; peutEcrire: boolean; onFait: () => Promise<void> }) {
  const t = useTranslations("sis");
  const [du, setDu] = useState(niveau.debutLe ?? "");
  const [au, setAu] = useState(niveau.finLe ?? "");
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<{ error: string; enPlace?: number } | null>(null);

  const envoyer = async (url: string, methode: string, corps: unknown) => {
    setEnCours(true);
    setRefus(null);
    try {
      const r = await apiFetch(url, {
        method: methode,
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      });
      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string; enPlace?: number };
        setRefus({ error: c.error ?? "indisponible", enPlace: c.enPlace });
        return false;
      }
      await onFait();
      return true;
    } catch {
      setRefus({ error: "indisponible" });
      return false;
    } finally {
      setEnCours(false);
    }
  };

  const bornes = (nouveauDu: string, nouvelAu: string) => {
    setDu(nouveauDu);
    setAu(nouvelAu);
    if (nouveauDu && nouvelAu) envoyer(`/api/sis/colloscope/niveaux/${encodeURIComponent(niveau.niveau)}`, "PUT", { debutLe: nouveauDu, finLe: nouvelAu });
  };

  const publier = (confirmer: boolean) =>
    envoyer(`/api/sis/colloscope/niveaux/${encodeURIComponent(niveau.niveau)}/publication`, "POST", { confirmer });

  // Une période publiée se corrige par la route de l'Agenda : mêmes lignes.
  const corrigerPeriode = (id: string, debutLe: string, finLe: string) =>
    debutLe && finLe && envoyer(`/api/sis/periodes/${id}`, "PATCH", { debutLe, finLe });

  const publiees = niveau.periodes.length > 0;
  const aJour =
    publiees &&
    niveau.calculees.length === niveau.periodes.length &&
    niveau.calculees.every((c, i) => c.debut === niveau.periodes[i].debutLe && c.fin === niveau.periodes[i].finLe);
  const champ = "min-w-0 rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="space-y-1.5 rounded-md border border-border px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-12 text-sm font-medium">{niveau.niveau}</span>
        <input
          type="date"
          value={du}
          disabled={!peutEcrire || enCours}
          onChange={(e) => bornes(e.target.value, au)}
          aria-label={t("champ_du")}
          title={t("colloscope_bornes_du_aide")}
          className={champ}
        />
        <span className="text-xs text-muted-foreground">→</span>
        <input
          type="date"
          value={au}
          disabled={!peutEcrire || enCours}
          onChange={(e) => bornes(du, e.target.value)}
          aria-label={t("champ_au")}
          title={t("colloscope_bornes_au_aide")}
          className={champ}
        />
        <span className="text-xs tabular-nums text-muted-foreground" title={t("colloscope_periodes_aide")}>
          {t("colloscope_periodes", { n: publiees ? niveau.periodes.length : niveau.calculees.length, s: niveau.semaines })}
        </span>
        <span className={cn("text-xs", aJour ? "text-primary font-medium" : "text-muted-foreground")}>
          {t(aJour ? "colloscope_periodes_publiees" : "colloscope_periodes_a_publier")}
        </span>
        {peutEcrire && (
          <button
            onClick={() => publier(false)}
            disabled={enCours || niveau.calculees.length === 0}
            title={t("colloscope_periodes_publier_aide")}
            className={cn(
              "ms-auto inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60",
              aJour ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
            )}
          >
            {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {t("devoir_publier")}
          </button>
        )}
      </div>

      {publiees ? (
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {niveau.periodes.map((p) => (
            <li
              key={`${p.id}-${p.debutLe}-${p.finLe}`}
              className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-1 sm:w-auto"
            >
              {peutEcrire ? (
                <>
                  <input
                    type="date"
                    defaultValue={p.debutLe}
                    disabled={enCours}
                    onBlur={(e) => e.target.value !== p.debutLe && corrigerPeriode(p.id, e.target.value, p.finLe)}
                    aria-label={t("champ_du")}
                    className={cn(champ, "w-full")}
                  />
                  <span className="text-xs text-muted-foreground">→</span>
                  <input
                    type="date"
                    defaultValue={p.finLe}
                    disabled={enCours}
                    onBlur={(e) => e.target.value !== p.finLe && corrigerPeriode(p.id, p.debutLe, e.target.value)}
                    aria-label={t("champ_au")}
                    className={cn(champ, "w-full")}
                  />
                </>
              ) : (
                <span className="text-xs tabular-nums">
                  {court(p.debutLe)} → {court(p.finLe)}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        niveau.calculees.length > 0 && (
          <p className="text-xs tabular-nums text-muted-foreground">
            {niveau.calculees.map((c) => `${court(c.debut)} → ${court(c.fin)}`).join(" · ")}
          </p>
        )
      )}

      {refus && (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-xs text-red-500">
          {refus.error === "periodes_retouchees" ? (
            <>
              <span>{t("colloscope_periodes_retouchees", { n: refus.enPlace ?? 0 })}</span>
              <button
                onClick={() => publier(true)}
                disabled={enCours}
                className="rounded-md border border-destructive/50 px-2 py-1 text-destructive hover:bg-destructive/10"
              >
                {t("colloscope_periodes_remplacer")}
              </button>
            </>
          ) : (
            <span>{t(`erreur_${refus.error}`)}</span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * **Les actes d'une classe**, en pied de table : *Intégrer* fait descendre
 * ses colles dans l'emploi du temps, en rapprochant ce qui y est déjà ;
 * *Publier* les ouvre au flux des colles et prévient colleurs et élèves.
 */
function Actes({ colloscope, onFait }: { colloscope: ColloscopeLu; onFait: () => Promise<void> }) {
  const t = useTranslations("sis");
  const { envoyer, fenetre } = useApercuDuTemps();
  const [enCours, setEnCours] = useState(false);
  const [dit, setDit] = useState<{ ok: boolean; texte: string } | null>(null);

  const etat = !colloscope.integreLe
    ? "non_integre"
    : colloscope.modifieLe && colloscope.modifieLe > colloscope.integreLe
      ? "modifie"
      : "integre";

  const integrer = async (veut: boolean) => {
    setEnCours(true);
    setDit(null);
    try {
      const r = await envoyer(`/api/sis/colloscope/${colloscope.classeId}?nature=${colloscope.nature}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ integrer: veut }),
      });
      if (!r) return;
      const c = (await r.json().catch(() => ({}))) as {
        error?: string;
        posees?: number;
        corrigees?: number;
        retirees?: number;
        conservees?: number;
      };
      if (!r.ok) {
        setDit({ ok: false, texte: t(`erreur_${c.error ?? "indisponible"}`) });
        return;
      }
      setDit({
        ok: true,
        texte: t("colloscope_integration_faite", {
          posees: c.posees ?? 0,
          corrigees: c.corrigees ?? 0,
          retirees: c.retirees ?? 0,
          conservees: c.conservees ?? 0,
        }),
      });
      await onFait();
    } catch {
      setDit({ ok: false, texte: t("erreur_indisponible") });
    } finally {
      setEnCours(false);
    }
  };

  const publier = async (veut: boolean) => {
    setEnCours(true);
    setDit(null);
    try {
      const corps = {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ publier: veut }),
      };
      const url = `/api/sis/colloscope/${colloscope.classeId}/publication?nature=${colloscope.nature}`;
      // Dépublier n'écrit pas l'emploi du temps : pas d'aperçu.
      const r = veut ? await envoyer(url, corps) : await apiFetch(url, corps);
      if (!r) return;
      const c = (await r.json().catch(() => ({}))) as { error?: string; colleurs?: number; eleves?: number };
      if (!r.ok) {
        setDit({ ok: false, texte: t(`erreur_${c.error ?? "indisponible"}`) });
        return;
      }
      if (veut) setDit({ ok: true, texte: t("colloscope_publication_faite", { colleurs: c.colleurs ?? 0, eleves: c.eleves ?? 0 }) });
      await onFait();
    } catch {
      setDit({ ok: false, texte: t("erreur_indisponible") });
    } finally {
      setEnCours(false);
    }
  };

  const bouton = "inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs disabled:opacity-60";

  return (
    <div className="space-y-1.5">
      {fenetre}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn("me-auto text-xs", etat === "integre" ? "text-primary font-medium" : "text-muted-foreground")}>
          {t(`colloscope_etat_${etat}`)}
          {colloscope.publieLe && <> · {t("colloscope_etat_publie")}</>}
        </span>
        {colloscope.integreLe && (
          <button onClick={() => integrer(false)} disabled={enCours} className={cn(bouton, "border-border hover:bg-muted")}>
            <Undo2 className="w-3.5 h-3.5" />
            {t("periode_retirer_des_edt")}
          </button>
        )}
        <button
          onClick={() => integrer(true)}
          disabled={enCours}
          title={t("colloscope_integrer_aide")}
          className={cn(
            bouton,
            etat === "integre" ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
          )}
        >
          {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          {t("periode_integrer")}
        </button>
        <button
          onClick={() => publier(!colloscope.publieLe)}
          disabled={enCours}
          title={colloscope.publieLe ? t("colloscope_depublier_aide") : t("colloscope_publier_aide")}
          className={cn(
            bouton,
            colloscope.publieLe ? "border-border hover:bg-muted" : "border-primary text-primary hover:bg-primary/10"
          )}
        >
          {colloscope.publieLe ? <Undo2 className="w-3.5 h-3.5" /> : <Send className="w-3.5 h-3.5" />}
          {colloscope.publieLe ? t("colloscope_depublier") : t("devoir_publier")}
        </button>
      </div>
      {dit && (
        <p role="status" className={cn("text-xs", dit.ok ? "text-muted-foreground" : "text-red-500")}>
          {dit.texte}
        </p>
      )}
    </div>
  );
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];

/** La table d'une classe : les semaines du cycle, puis les créneaux de chaque ligne. */
function Table({
  colloscope,
  filtre,
  onEdite,
}: {
  colloscope: ColloscopeLu;
  filtre: Filtre;
  onEdite: ((ligne: ColloscopeLu["lignes"][number]) => void) | null;
}) {
  const t = useTranslations("sis");
  const lignes = lignesFiltrees(colloscope.lignes, filtre);
  const edition = (l: ColloscopeLu["lignes"][number]) =>
    onEdite && (
      <button
        onClick={() => onEdite(l)}
        title={t("colloscope_ligne_corriger")}
        aria-label={t("colloscope_ligne_corriger")}
        className="shrink-0 rounded-md border border-border p-1 hover:bg-muted"
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
    );

  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-xs">
        <thead className="bg-muted/40 text-muted-foreground">
          <tr>
            {Array.from({ length: colloscope.colonnes }, (_, i) => (
              <th key={i} className="px-1.5 py-1.5 font-medium tabular-nums" title={t("colloscope_semaine_aide")}>
                {t("colloscope_semaine", { n: i + 1 })}
              </th>
            ))}
            <th className="hidden px-2 py-1.5 text-start font-medium lg:table-cell">{t("colloscope_creneaux")}</th>
          </tr>
        </thead>
        <tbody>
          {lignes.length === 0 && (
            <tr>
              <td colSpan={colloscope.colonnes + 1} className="px-2 py-3 text-muted-foreground">
                {t("colloscope_filtre_vide")}
              </td>
            </tr>
          )}
          {lignes.map((l) => (
            <Fragment key={l.rang}>
              <tr className="border-t border-border align-top">
                {l.rotation.map((g, i) => (
                  <td key={i} className="px-1.5 py-1.5 text-center tabular-nums">
                    {g}
                  </td>
                ))}
                <td className="hidden px-2 py-1.5 lg:table-cell">
                  <div className="flex items-start gap-2">
                    <Creneaux creneaux={l.creneaux} filtre={filtre} />
                    <span className="ms-auto">{edition(l)}</span>
                  </div>
                </td>
              </tr>
              {/* Sur téléphone, les créneaux passent sous leurs groupes, sur
                  toute la largeur : à côté, ils sortaient de l'écran. */}
              <tr className="lg:hidden">
                <td colSpan={colloscope.colonnes} className="px-2 pb-2">
                  <div className="flex items-start gap-2">
                    <Creneaux creneaux={l.creneaux} filtre={filtre} />
                    <span className="ms-auto">{edition(l)}</span>
                  </div>
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Creneaux({ creneaux, filtre }: { creneaux: Creneau[]; filtre: Filtre }) {
  const t = useTranslations("sis");
  const nd = t("colloscope_a_def");

  return (
    <ul className="space-y-0.5">
      {creneaux.map((c) => (
        // Dans une ligne gardée par le filtre, l'autre créneau s'estompe.
        <li key={c.position} className={cn("lg:whitespace-nowrap", !repond(c, filtre) && "opacity-40")}>
          <span className="font-medium">{c.matiere}</span>
          <span className="text-muted-foreground">
            {" · "}
            {c.colleur ?? nd}
            {" · "}
            {c.jour ? t(JOURS[c.jour - 1]) : nd} {c.debut ?? ""}
            {" · "}
            {c.salle ?? nd}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * **La vérification d'un classeur** : une carte par feuille, la liste des
 * colleurs rapprochés. Un choix renvoie au serveur, qui revérifie ;
 * *Enregistrer* écrit les feuilles prêtes et retient les colleurs.
 */
function Import({
  verification,
  choix,
  enCours,
  onChoix,
  onEnregistre,
  onAnnule,
}: {
  verification: Verification;
  choix: { classes: Record<string, string>; colleurs: Record<string, string> };
  enCours: boolean;
  onChoix: (choix: { classes: Record<string, string>; colleurs: Record<string, string> }) => void;
  onEnregistre: () => void;
  onAnnule: () => void;
}) {
  const t = useTranslations("sis");
  const pretes = verification.feuilles.filter((f) => f.pret).length;
  const champ = "min-w-0 rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="space-y-4">
      <ul className="grid gap-2 md:grid-cols-2">
        {verification.feuilles.map((f) => (
          <li key={f.feuille} className={cn("rounded-md border px-3 py-2 text-sm", f.pret ? "border-border" : "border-destructive/50")}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{f.feuille}</span>
              <span className="text-muted-foreground">→</span>
              {f.classe && !f.fautes.some((x) => x.champ === "classe") ? (
                <span className="font-medium">{f.classe.nom}</span>
              ) : (
                <select
                  value={choix.classes[f.feuille] ?? ""}
                  onChange={(e) => onChoix({ ...choix, classes: { ...choix.classes, [f.feuille]: e.target.value } })}
                  className={champ}
                >
                  <option value="">{t("champ_classe")}</option>
                  {verification.classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nom}
                    </option>
                  ))}
                </select>
              )}
              <span className="ms-auto text-xs tabular-nums text-muted-foreground" title={t("colloscope_compte_aide")}>
                {f.lignes} · {f.creneaux}
              </span>
            </div>
            {f.fautes.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-xs text-destructive">
                {f.fautes.slice(0, 6).map((x, i) => (
                  <li key={i}>
                    {x.source} — {t(`import_motif_${x.motif}`)} {x.valeur && <span className="font-medium">{x.valeur}</span>}
                  </li>
                ))}
                {f.fautes.length > 6 && <li>+{f.fautes.length - 6}</li>}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {verification.colleurs.length > 0 && (
        <div className="rounded-md border border-border">
          <div className="border-b border-border px-3 py-2 text-sm font-medium">{t("colloscope_colleurs")}</div>
          <ul className="divide-y divide-border">
            {verification.colleurs.map((c) => (
              <li key={c.ecrit} className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-sm">
                <span className="w-40 min-w-0 truncate">{c.ecrit}</span>
                <select
                  value={choix.colleurs[c.ecrit] ?? c.personne?.id ?? ""}
                  onChange={(e) => onChoix({ ...choix, colleurs: { ...choix.colleurs, [c.ecrit]: e.target.value } })}
                  className={cn(champ, "flex-1", !c.personne && "border-destructive")}
                >
                  <option value="">—</option>
                  {verification.personnes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </select>
                {/* Une donnée : comment le rapprochement s'est fait. */}
                {c.comment && (
                  <span
                    className={cn("text-xs", c.comment === "proche" ? "text-destructive" : "text-muted-foreground")}
                    title={t(`colloscope_comment_${c.comment}_aide`)}
                  >
                    {t(`colloscope_comment_${c.comment}`)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button onClick={onAnnule} className="rounded-md px-3 py-1.5 text-sm hover:bg-muted">
          {t("annuler")}
        </button>
        <button
          onClick={onEnregistre}
          disabled={enCours || pretes === 0}
          title={t("colloscope_enregistrer_aide")}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-40"
        >
          {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("enregistrer")} {pretes}/{verification.feuilles.length}
        </button>
      </div>
    </div>
  );
}
