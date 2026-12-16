"use client";

import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
import { CalendrierDesSimulations } from "@/components/sis/calendrier-des-simulations";
import { useTranslations } from "next-intl";
import { CalendarClock, CalendarRange, ChevronLeft, ChevronRight, Loader2, Pencil, Plus, Search, Send, Undo2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { feuillesActives, lireFeuilles } from "@/lib/import/classeur";
import { cellule } from "@/lib/import/lecture";
import { COLONNES_DU_COLLOSCOPE, EXEMPLE_DU_COLLOSCOPE } from "@/lib/import/colloscope";
import { cn } from "@/lib/utils";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lignesFiltrees, repond, SANS_COLLEUR, type Filtre } from "@/lib/sis/colloscope-filtre";
import { ModaleColle, ModaleLigneColle, type ChoixDeLaLigne, type LigneEditee } from "@/components/sis/modale-ligne-colle";
import { ModaleImport } from "@/components/sis/modale-import";
import { ModaleReprogrammation } from "@/components/sis/modale-reprogrammation";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";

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
  debutLe: string | null;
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
  bornes: boolean;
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
  const [bornesOuvertes, setBornesOuvertes] = useState(false);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Ce qu'on regarde vit dans l'adresse : précédent et suivant le rouvrent (0.11.1).
  const [classeId, setClasseId] = useEtatDeLEcran("classe");
  const [import_, setImport] = useState<{
    feuilles: Array<{ nom: string; lignes: string[][] }>;
    verification: Verification;
    choix: { classes: Record<string, string>; colleurs: Record<string, string> };
  } | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [editee, setEditee] = useState<LigneEditee | null>(null);
  const [ajout, setAjout] = useState(false);
  // Gardé d'une classe à l'autre : « où colle-t-il ? » se lit en changeant d'onglet.
  const [matiereId, setMatiereId] = useEtatDeLEcran("matiere");
  const [colleurId, setColleurId] = useEtatDeLEcran("colleur");
  const filtre: Filtre = { matiereId, colleurId };
  const [vueLue, setVue] = useEtatDeLEcran("vue", "table");
  const vue = (["table", "semaine", "eleves"] as const).find((v) => v === vueLue) ?? "table";
  // La semaine choisie survit au changement de classe et de vue (0.03.5).
  const [duLu, setDu] = useEtatDeLEcran("du");
  const du = duLu || null;
  // Colle ou simulation de l'oral (0.14, lot 6) : chacune son colloscope.
  // `?nature=simulation` : la tâche du programme des simulations y mène (0.33).
  const [natureLue, setNature] = useEtatDeLEcran("nature", "colle");
  const nature = natureLue === "simulation" ? "simulation" : "colle";
  const [decrit, setDecrit] = useState(false);
  const { dialogProps: avertissement, confirm: avertir } = useConfirmDialog();

  /** Enregistrer un import **remplace** le colloscope des classes qui en ont un : cela se dit d'abord (0.96). */
  const enregistrerLImport = async () => {
    if (!import_ || !etat) return;
    const remplacees = import_.verification.feuilles
      .filter((f) => f.pret && f.classe && etat.colloscopes.some((c) => c.classeId === f.classe!.id && c.lignes.length > 0))
      .map((f) => f.classe!.nom);
    if (
      remplacees.length &&
      !(await avertir({
        title: t("colloscope_import_remplacer_titre"),
        message: t("colloscope_import_remplacer", { classes: remplacees.join(", ") }),
        confirmText: t("colloscope_import_remplacer_ok"),
        variant: "destructive",
      }))
    )
      return;
    await verifier(import_.feuilles, import_.choix, true);
  };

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
          <div className="ms-auto flex items-center gap-1.5">
            {etat.niveaux.some((n) => n.bornes) && (
              <button
                onClick={() => setBornesOuvertes((o) => !o)}
                title={t("colloscope_bornes_aide")}
                aria-pressed={bornesOuvertes}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted",
                  bornesOuvertes ? "border-primary text-primary" : "border-border"
                )}
              >
                <CalendarRange className="w-3.5 h-3.5" />
                {t("colloscope_bornes")}
              </button>
            )}
            <button
              onClick={() => setDecrit(true)}
              disabled={enCours}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
            >
              {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {t("colloscope_importer")}
            </button>
          </div>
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
            onEnregistre={() => void enregistrerLImport()}
            onAnnule={() => setImport(null)}
          />
        ) : etat.colloscopes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("colloscope_vide")}</p>
        ) : (
          <>
            {etat.niveaux.filter((n) => !n.bornes || bornesOuvertes).map((n) => (
              // Les bornes ne paraissent que sans elles — à la rentrée — ou sur
              // demande : elles se posent une fois l'an (0.03.3).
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
                    const choisie = e.target.value;
                    // Un colleur qui ne colle pas la nouvelle matière ne filtrerait plus rien.
                    const garde =
                      !filtre.colleurId ||
                      filtre.colleurId === SANS_COLLEUR ||
                      colleursDe(choisie).some(([id]) => id === filtre.colleurId);
                    setMatiereId(choisie);
                    if (!garde) setColleurId("");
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
                  onChange={(e) => setColleurId(e.target.value)}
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
              {(["table", "semaine", "eleves"] as const).map((v) => (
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
            {montre && vue === "semaine" && <SemaineDeLaClasse key={`semaine-${nature}-${montre.classeId}`} classeId={montre.classeId} nature={nature} filtre={filtre} du={du} onDu={setDu} colleurs={etat.peutEcrire ? (etat.choix?.colleurs ?? null) : null} />}
            {montre && vue === "eleves" && <ElevesDeLaClasse key={`eleves-${nature}-${montre.classeId}`} classeId={montre.classeId} nature={nature} filtre={filtre} du={du} onDu={setDu} />}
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

      <ConfirmDialog {...avertissement} />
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
  creneauId: string;
  jour: string;
  lundi: string;
  debut: string;
  fin: string;
  colonne: number;
  etat: "a_lieu" | "en_vacances" | "remplacee" | "annulee";
  reprogrammee: boolean;
  matiereId: string;
  matiere: string;
  groupeColle: string;
  colleurId: string | null;
  colleur: string | null;
  salle: string | null;
  /** L'issue d'une colle à rattraper (0.22.24). */
  issue?: "rattrapee" | "abandonnee" | null;
}

/**
 * **Les colles datées d'une classe** (lot 4) : une semaine, colle par colle,
 * et celles de l'année qu'un jour de vacances fait tomber — à rattraper.
 */
function SemaineDeLaClasse({
  classeId,
  nature,
  filtre,
  du,
  onDu,
  colleurs,
}: {
  classeId: string;
  nature: string;
  filtre: Filtre;
  du: string | null;
  onDu: (lundi: string) => void;
  /** Pour qui peut écrire : chaque colleur et ses matières. Une colle à venir se reprogramme alors (0.03.3, lot C3). */
  colleurs: ChoixDeLaLigne["colleurs"] | null;
}) {
  const t = useTranslations("sis");
  const [relire, setRelire] = useState(0);
  const [editee, setEditee] = useState<ColleDatee | null>(null);
  const [dit, setDit] = useState<string | null>(null);
  const [lu, setLu] = useState<{
    lundi: string;
    aujourdhui: string;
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
  }, [classeId, nature, du, relire]);

  if (erreur) return <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>;
  if (!lu) return <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />;
  if (lu.sansPeriode) return <p className="text-sm text-muted-foreground">{t("erreur_fenetre_absente")}</p>;

  const semaine = lu.semaine.filter((c) => repond(c, filtre));
  /** **Le planning de la semaine** (0.22.22) : toutes les classes, au modèle de la direction. */
  const obtenir = async (): Promise<ObtenuDExport> => {
    const r = await apiFetch(`/api/sis/colloscope/export?du=${lu.lundi}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return r.status === 404 ? "rien" : "echec";
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "planning.xlsx";
    return { blob: await r.blob(), nom };
  };
  const aRattraper = lu.aRattraper.filter((c) => repond(c, filtre));
  const jours = [...new Set(semaine.map((c) => c.jour))];
  // Une colle à venir se reprogramme ; le serveur refuse ce qui est passé ou a servi.
  const reprogrammable = (c: ColleDatee) => !!colleurs && c.jour >= lu.aujourdhui;
  const element = (c: ColleDatee, avecJour: boolean) => {
    const contenu = (
      <>
        <span className="tabular-nums text-muted-foreground">
          {avecJour && <>{t(JOURS[rangDuJour(c.jour)])} {court(c.jour)} · </>}
          {c.debut.slice(11, 16)}
        </span>
        <span className={cn("min-w-0", c.etat !== "a_lieu" && "line-through opacity-60")}>
          <span className="font-medium">{c.matiere}</span>
          <span className="text-muted-foreground">
            {" · "}
            {c.groupeColle} · {c.colleur ?? t("colloscope_a_def")}
            {c.salle && <> · {c.salle}</>}
          </span>
          {c.reprogrammee && (
            <CalendarClock className="ms-1 inline w-3 h-3 text-amber-500" aria-label={t("colloscope_reprogrammee")}>
              <title>{t("colloscope_reprogrammee")}</title>
            </CalendarClock>
          )}
        </span>
      </>
    );
    return corps(c, contenu);
  };
  const ligne = (c: ColleDatee, avecJour: boolean) => <li key={`${c.creneauId}-${c.lundi}`}>{element(c, avecJour)}</li>;
  const corps = (c: ColleDatee, contenu: ReactNode) =>
    reprogrammable(c) ? (
          <button
            type="button"
            onClick={() => setEditee(c)}
            title={t("colloscope_reprogrammer")}
            className="grid w-full grid-cols-[auto_1fr] gap-x-3 rounded px-1 py-1 text-start text-xs hover:bg-muted sm:py-0.5"
          >
            {contenu}
          </button>
        ) : (
          <div className="grid grid-cols-[auto_1fr] gap-x-3 px-1 py-1 text-xs sm:py-0.5">{contenu}</div>
        );

  /** **L'issue d'une colle à rattraper** (0.22.24) : rattrapée, abandonnée, ou rendue à rattraper. */
  const mentionner = async (c: ColleDatee, issue: ColleDatee["issue"]) => {
    const r = await apiFetch(`/api/sis/colloscope/${classeId}/issue?nature=${nature}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ creneauId: c.creneauId, semaine: c.lundi, issue: issue ?? null }),
    }).catch(() => null);
    if (!r?.ok) return setDit(t("erreur_indisponible"));
    setRelire((n) => n + 1);
  };
  const ouvertes = aRattraper.filter((c) => !c.issue);
  const aRattraperRangees = [...ouvertes, ...aRattraper.filter((c) => c.issue)];
  const ligneARattraper = (c: ColleDatee) => {
    const d = { ...c, etat: "a_lieu" as const };
    return (
      <li key={`${c.creneauId}-${c.lundi}`} className={cn("flex flex-wrap items-center gap-x-2", c.issue && "opacity-60")}>
        <div className="min-w-0 flex-1">{element(d, true)}</div>
        {c.issue ? (
          <span className="inline-flex items-center gap-1 text-xs">
            <span className={cn("rounded px-1.5", c.issue === "rattrapee" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-muted text-muted-foreground")}>
              {t(`colloscope_issue_${c.issue}`)}
            </span>
            {colleurs && (
              <button type="button" onClick={() => void mentionner(c, null)} title={t("colloscope_issue_retirer")} aria-label={t("colloscope_issue_retirer")} className="rounded p-0.5 text-muted-foreground hover:bg-muted">
                <Undo2 className="w-3 h-3" />
              </button>
            )}
          </span>
        ) : (
          colleurs && (
            <span className="inline-flex gap-1">
              {(["rattrapee", "abandonnee"] as const).map((issue) => (
                <button key={issue} type="button" onClick={() => void mentionner(c, issue)} className="rounded border border-border px-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
                  {t(`colloscope_issue_${issue}`)}
                </button>
              ))}
            </span>
          )
        )}
      </li>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1">
        <PasDeSemaine lundi={lu.lundi} onDu={onDu} />
        {semaine[0] && (
          <span className="ms-2 text-xs tabular-nums text-muted-foreground" title={t("colloscope_semaine_aide")}>
            {t("colloscope_semaine", { n: semaine[0].colonne })}
          </span>
        )}
        {dit && (
          <span role="status" className="ms-auto text-xs text-muted-foreground">
            {dit}
          </span>
        )}
        {nature === "colle" && (
          <div className={cn("flex items-center gap-2", !dit && "ms-auto")}>
            <MenuDExport obtenir={obtenir} aide={t("colloscope_export_aide")} />
          </div>
        )}
      </div>

      {editee && colleurs && (
        <ModaleReprogrammation
          classeId={classeId}
          nature={nature}
          colle={editee}
          colleurs={colleurs.filter((p) => p.matieres.includes(editee.matiereId))}
          onFerme={() => setEditee(null)}
          onEcrite={(prevenus) => {
            setEditee(null);
            setDit(prevenus === null ? t("erreur_avis_non_parti") : t("colloscope_reprogrammation_faite", { prevenus }));
            setRelire((n) => n + 1);
          }}
        />
      )}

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
            {t("colloscope_a_rattraper")} <span className="font-normal tabular-nums text-muted-foreground">{ouvertes.length}</span>
          </h3>
          <ul className="space-y-1 sm:space-y-0.5">{aRattraperRangees.map(ligneARattraper)}</ul>
        </section>
      )}
    </div>
  );
}

function PasDeSemaine({ lundi, onDu }: { lundi: string; onDu: (lundi: string) => void }) {
  const t = useTranslations("sis");
  return (
    <>
      <button
        onClick={() => onDu(jourDecale(lundi, -7))}
        title={t("semaine_precedente")}
        aria-label={t("semaine_precedente")}
        className="rounded-md border border-border p-1 hover:bg-muted"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
      </button>
      <span className="px-1 text-xs tabular-nums">
        {court(lundi)} → {court(jourDecale(lundi, 6))}
      </span>
      <button
        onClick={() => onDu(jourDecale(lundi, 7))}
        title={t("semaine_suivante")}
        aria-label={t("semaine_suivante")}
        className="rounded-md border border-border p-1 hover:bg-muted"
      >
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </>
  );
}

/**
 * **Les colles de la semaine, élève par élève** (0.03.5) : chacun et les
 * colles de son groupe. Le nom filtre ; matière et colleur aussi.
 */
function ElevesDeLaClasse({
  classeId,
  nature,
  filtre,
  du,
  onDu,
}: {
  classeId: string;
  nature: string;
  filtre: Filtre;
  du: string | null;
  onDu: (lundi: string) => void;
}) {
  const t = useTranslations("sis");
  const [nom, setNom] = useEtatDeLEcran("eleve");
  const [lu, setLu] = useState<{
    lundi: string;
    sansPeriode: boolean;
    semaine: ColleDatee[];
    eleves: Array<{ id: string; nom: string; groupe: string | null }>;
  } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      setErreur(null);
      try {
        const r = await apiFetch(`/api/sis/colloscope/${classeId}?nature=${nature}&eleves=1${du ? `&du=${du}` : ""}`, {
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

  const q = nom.trim().toLocaleLowerCase("fr");
  const semaine = lu.semaine.filter((c) => repond(c, filtre)).sort((a, b) => a.debut.localeCompare(b.debut));
  const eleves = lu.eleves.filter((e) => !q || e.nom.toLocaleLowerCase("fr").includes(q));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1">
        <PasDeSemaine lundi={lu.lundi} onDu={onDu} />
        <div className="relative ms-auto w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            placeholder={t("colloscope_chercher_eleve")}
            aria-label={t("colloscope_chercher_eleve")}
            className="w-full rounded-md border border-border bg-background py-1 pl-7 pr-2 text-xs"
          />
        </div>
      </div>

      {eleves.length === 0 ? (
        <p className="text-xs text-muted-foreground">{t("filtre_sans_reponse")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {eleves.map((e) => {
            const siennes = e.groupe ? semaine.filter((c) => c.groupeColle === e.groupe) : [];
            return (
              <li key={e.id} className="grid gap-x-3 gap-y-0.5 px-3 py-2 text-xs sm:grid-cols-[14rem_1fr]">
                <span className="font-medium">
                  {e.nom}
                  <span className="ms-1.5 font-normal tabular-nums text-muted-foreground">{e.groupe ?? t("colloscope_sans_groupe")}</span>
                </span>
                {siennes.length === 0 ? (
                  <span className="text-muted-foreground">—</span>
                ) : (
                  <ul className="space-y-0.5">
                    {siennes.map((c) => (
                      <li key={`${c.creneauId}-${c.lundi}`} className="grid grid-cols-[auto_1fr] gap-x-3">
                        <span className="tabular-nums text-muted-foreground">
                          {t(JOURS[rangDuJour(c.jour)]).slice(0, 3)} {court(c.jour)} · {c.debut.slice(11, 16)}
                        </span>
                        <span className={cn("min-w-0", c.etat !== "a_lieu" && "line-through opacity-60")}>
                          <span className="font-medium">{c.matiere}</span>
                          <span className="text-muted-foreground">
                            {" · "}
                            {c.colleur ?? t("colloscope_a_def")}
                            {c.salle && <> · {c.salle}</>}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/**
 * **Les bornes des colles d'un niveau** : le premier et le dernier jour. Les
 * semaines de colle s'en calculent, moins les périodes spéciales ; une borne
 * corrigée recalcule les colles intégrées, après aperçu (0.03.3).
 */
function LigneDuNiveau({ niveau, peutEcrire, onFait }: { niveau: Niveau; peutEcrire: boolean; onFait: () => Promise<void> }) {
  const t = useTranslations("sis");
  const { envoyer, fenetre } = useApercuDuTemps();
  const [du, setDu] = useState(niveau.debutLe ?? "");
  const [au, setAu] = useState(niveau.finLe ?? "");
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);

  // Une borne s'écrit en quittant le champ : une date se tape en plusieurs fois.
  const ecrire = async () => {
    if (!du || !au || (du === niveau.debutLe && au === niveau.finLe)) return;
    setEnCours(true);
    setRefus(null);
    try {
      const r = await envoyer(`/api/sis/colloscope/niveaux/${encodeURIComponent(niveau.niveau)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ debutLe: du, finLe: au }),
      });
      if (!r) {
        setDu(niveau.debutLe ?? "");
        setAu(niveau.finLe ?? "");
        return;
      }
      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setRefus(c.error ?? "indisponible");
        return;
      }
      await onFait();
    } catch {
      setRefus("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const champ = "min-w-0 rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="space-y-1 rounded-md border border-border px-3 py-2">
      {fenetre}
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-medium">{niveau.niveau}</span>
        <span className="text-xs tabular-nums text-muted-foreground" title={t("colloscope_semaines_aide")}>
          {t("colloscope_semaines", { s: niveau.semaines })}
        </span>
        {enCours && <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:max-w-sm">
        <input
          type="date"
          value={du}
          disabled={!peutEcrire || enCours}
          onChange={(e) => setDu(e.target.value)}
          onBlur={ecrire}
          aria-label={t("champ_du")}
          title={t("colloscope_bornes_du_aide")}
          className={cn(champ, "w-full")}
        />
        <span className="text-xs text-muted-foreground">→</span>
        <input
          type="date"
          value={au}
          disabled={!peutEcrire || enCours}
          onChange={(e) => setAu(e.target.value)}
          onBlur={ecrire}
          aria-label={t("champ_au")}
          title={t("colloscope_bornes_au_aide")}
          className={cn(champ, "w-full")}
        />
      </div>

      {refus && (
        <p role="alert" className="text-xs text-red-500">
          {t(`erreur_${refus}`)}
        </p>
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
  const { dialogProps: avertissement, confirm: avertir } = useConfirmDialog();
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
    // Publier envoie un courrier à chaque colleur et à chaque groupe : il ne se reprend pas (0.96).
    if (veut) {
      const colleurs = new Set(colloscope.lignes.flatMap((l) => l.creneaux.map((c) => c.colleurId).filter(Boolean))).size;
      const ok = await avertir({
        title: t("colloscope_publier_avertir_titre", { classe: colloscope.classe }),
        message: t("colloscope_publier_avertir", { colleurs, groupes: colloscope.groupes.length }),
        confirmText: t("devoir_publier"),
      });
      if (!ok) return;
    }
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
      <ConfirmDialog {...avertissement} />
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={cn("me-auto text-xs", etat === "integre" ? "text-primary font-medium" : "text-muted-foreground")}>
          {colloscope.debutLe && <>{t("colloscope_depuis", { jour: colloscope.debutLe.slice(5).split("-").reverse().join("/") })} · </>}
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
