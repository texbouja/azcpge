"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Loader2, Search, UserRound } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { blocTipe, Fiche, RangsAffiches } from "@/components/sis/fiche";
import type { RangsDeLEleve } from "@/lib/sis/rangs-des-moyennes";
import type { SectionTipe } from "@/lib/sis/tipe-suivi";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran, useListeDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { moyenneIndicative } from "@/lib/sis/moyennes";

/**
 * **Mes classes — une carte par élève, pas une ligne** (chantiers 0.11,
 * 0.13.2).
 *
 * Ce n'est pas *Inscriptions* redessiné : c'est un écran neuf, qui réunit ce
 * que trois écrans séparés (Inscriptions, Moyennes, Absences) savaient déjà
 * produire, un élève à la fois. Rien ici ne recalcule — la grille de notes
 * et le bilan d'absences viennent tels quels de `chargerLesFichesDeClasse`.
 *
 * **La carte n'est pas la même pour tous.** `carteEntiere` (scolarité,
 * direction, administration) montre le contact et les informations des
 * parents ; un professeur voit les mêmes grilles, sans elles — `contact`
 * vaut alors `null`, jamais une valeur cachée à l'écran.
 *
 * **L'email se copie, il n'ouvre pas encore Mail.** Le plan (0.11, §2)
 * visait un lien qui ouvre le module Mail du socle sur un message déjà
 * adressé ; `components/mail/mail-app.tsx` ne sait pas aujourd'hui recevoir
 * un destinataire par l'URL, et c'est un composant large qu'on ne modifie
 * pas à l'aveugle, hors du périmètre annoncé de ce chantier. Copier
 * l'adresse fonctionne dès maintenant ; le lien direct est un second geste,
 * côté Mail, à faire à part.
 */
interface DevoirDeFiche {
  id: string;
  libelle: string;
  jour: string;
  note: number | null;
}

interface MatiereDeFiche {
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeFiche[];
  moyenne: number | null;
  rang?: RangsDeLEleve | null;
}

interface ChampDeFiche {
  id: string;
  libelle: string;
  type: string;
  valeur: string | null;
}

interface DetailEleve {
  mailSecondaire: string | null;
  champs: ChampDeFiche[];
  statut: string | null;
  classe: string | null;
  groupeTp: string | null;
  groupeColle: string | null;
  entreeLe: string | null;
}

export interface FicheEleve {
  personneId: string;
  eleve: string;
  email: string;
  detail: DetailEleve | null;
  matieres: MatiereDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
  /** Le TIPE (0.90) : titre, matière, encadrant, prochaine échéance. */
  tipe: SectionTipe | null;
  /** Les rangs de sa moyenne de toutes les matières, par grille de coefficients (`''` : sans). */
  rangs: Record<string, RangsDeLEleve>;
}

/** Une grille de coefficients de la filière (*Paramètres › Coefficients*), qui pondère la moyenne indicative (0.04.5). */
export interface Grille {
  id: string;
  libelle: string;
  parDefaut: boolean;
  coefficients: Record<string, number>;
}

interface Etat {
  classe: { id: string; nom: string };
  niveau: string;
  carteEntiere: boolean;
  fiches: FicheEleve[];
  filiere: string | null;
  grilles: Grille[];
}

/** La grille choisie par filière — `""` : sans coefficients. Retenue par navigateur, un confort. */
const CLE_GRILLES = "sis.mes-classes.grilles";

export function grillesRetenues(): Record<string, string> {
  try {
    return JSON.parse(window.localStorage.getItem(CLE_GRILLES) ?? "{}") as Record<string, string>;
  } catch {
    return {};
  }
}

/** La sélection se retient par navigateur : un confort, jamais une donnée. */
const CLE_SELECTION = "sis.mes-classes";

function selectionRetenue(): string[] | null {
  try {
    const brut = window.localStorage.getItem(CLE_SELECTION);
    const v = brut ? (JSON.parse(brut) as unknown) : null;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
}

function retenir(ids: string[]) {
  try {
    window.localStorage.setItem(CLE_SELECTION, JSON.stringify(ids));
  } catch {
    // Sans stockage, la sélection vaut pour la visite.
  }
}

/**
 * **Mes classes** (chantier 0.13.2) — un seul écran, où l'on coche les
 * classes à montrer : une, plusieurs, toutes. Les classes sont celles de la
 * portée — toutes pour la scolarité, les siennes pour un professeur —, et une
 * section par classe cochée porte ses cartes.
 */
export function Classes({ classeId, integre = false, onCochees }: { classeId: string | null; /** Dans *Relevés de l'écrit*, qui porte le titre (0.04.10). */ integre?: boolean; /** Les classes cochées, pour l'export (0.04.11). */ onCochees?: (ids: string[]) => void }) {
  const t = useTranslations("sis");
  const [classes, setClasses] = useState<Array<{ id: string; nom: string; effectif: number }> | null>(null);
  const [cochees, setCochees] = useState<string[]>([]);
  useEffect(() => onCochees?.(cochees), [cochees, onCochees]);
  const [etats, setEtats] = useState<Record<string, Etat | "erreur">>({});
  // Dans l'adresse : précédent et suivant rouvrent les mêmes classes, la même recherche (0.11.1).
  const [dansLAdresse, poserDansLAdresse] = useListeDeLEcran("classes");
  const [recherche, setRecherche] = useEtatDeLEcran("q");
  /** La grille choisie, par filière (0.04.5) ; à défaut, celle par défaut de la filière. */
  const [choix, setChoix] = useState<Record<string, string>>({});
  useEffect(() => setChoix(grillesRetenues()), []);
  const choisir = (filiere: string, id: string) => {
    const apres = { ...choix, [filiere]: id };
    setChoix(apres);
    try {
      window.localStorage.setItem(CLE_GRILLES, JSON.stringify(apres));
    } catch {
      // Sans stockage, le choix vaut pour la visite.
    }
  };

  useEffect(() => {
    let vivant = true;
    (async () => {
      try {
        const r = await apiFetch("/api/sis/releves/classes", { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        const liste = r.ok ? (((await r.json()) as { classes?: Array<{ id: string; nom: string; effectif: number }> }).classes ?? []) : [];
        setClasses(liste);
        const connues = new Set(liste.map((c) => c.id));
        // Un permalien coche sa classe ; sinon, l'adresse (précédent, suivant) ;
        // sinon, ce qu'on avait coché ; sinon la première.
        const depart = classeId && connues.has(classeId)
          ? [classeId]
          : (dansLAdresse.length ? dansLAdresse : (selectionRetenue() ?? [])).filter((id) => connues.has(id));
        setCochees(depart.length ? depart : liste.slice(0, 1).map((c) => c.id));
      } catch {
        if (vivant) setClasses([]);
      }
    })();
    return () => {
      vivant = false;
    };
    // L'adresse ne se lit qu'au chargement : ensuite, c'est l'écran qui l'écrit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classeId]);

  // Chaque classe cochée se lit une fois ; décochée, elle garde sa lecture.
  useEffect(() => {
    for (const id of cochees) {
      if (etats[id]) continue;
      (async () => {
        try {
          const r = await apiFetch(`/api/sis/classes/${id}/fiches`, { headers: getActiveAccountSlotHeaders() });
          const etat = r.ok ? ((await r.json()) as Etat) : "erreur";
          setEtats((e) => ({ ...e, [id]: etat }));
        } catch {
          setEtats((e) => ({ ...e, [id]: "erreur" }));
        }
      })();
    }
  }, [cochees, etats]);

  const cocher = (ids: string[]) => {
    setCochees(ids);
    retenir(ids);
    poserDansLAdresse(ids);
  };

  const q = recherche.trim().toLocaleLowerCase("fr");
  const montrees = (classes ?? []).filter((c) => cochees.includes(c.id));
  /** Les filières des classes montrées, et leurs grilles de coefficients (0.04.5). */
  const filieres = [
    ...new Map(
      montrees
        .map((c) => etats[c.id])
        .filter((e): e is Etat => !!e && e !== "erreur" && !!e.filiere && e.grilles.length > 0)
        .map((e) => [e.filiere as string, e.grilles] as const)
    ).entries(),
  ];
  /** La grille d'une filière : celle choisie ; à défaut, celle par défaut ; `""`, aucune. */
  const laGrille = (filiere: string, grilles: Grille[]): Grille | null => {
    const voulue = choix[filiere];
    if (voulue === "") return null;
    return grilles.find((g) => g.id === voulue) ?? grilles.find((g) => g.parDefaut) ?? null;
  };
  const toutes = !!classes && classes.length > 1 && cochees.length === classes.length;

  if (!classes) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (classes.length === 0) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-sm text-muted-foreground">{t("classes_vide")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {/* Sur téléphone, la barre du haut porte déjà le titre. */}
        {!integre && <h2 className="hidden sm:block text-base font-semibold">{t("ecran_classes")}</h2>}
        {classes.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              aria-pressed={toutes}
              onClick={() => cocher(toutes ? classes.slice(0, 1).map((c) => c.id) : classes.map((c) => c.id))}
              className={cn(
                "rounded-full border px-3 py-1 text-xs",
                toutes ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"
              )}
            >
              {t("classes_toutes")}
            </button>
            {classes.map((c) => {
              const cochee = cochees.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={cochee}
                  onClick={() => cocher(cochee ? cochees.filter((x) => x !== c.id) : [...cochees, c.id])}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs tabular-nums",
                    cochee ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  {c.nom}
                  <span className="ms-1.5 opacity-70">{c.effectif}</span>
                </button>
              );
            })}
          </div>
        )}

        {filieres.map(([filiere, grilles]) => (
          <select
            key={filiere}
            value={laGrille(filiere, grilles)?.id ?? ""}
            onChange={(e) => choisir(filiere, e.target.value)}
            title={t("classes_grille_aide")}
            aria-label={t("classes_grille_aide")}
            className={cn("rounded-md border border-border bg-background px-2 py-1.5 text-xs", classes.length > 1 && "sm:ms-auto")}
          >
            {grilles.map((g) => (
              <option key={g.id} value={g.id}>
                {filieres.length > 1 ? `${filiere} · ` : ""}
                {g.libelle}
              </option>
            ))}
            <option value="">
              {filieres.length > 1 ? `${filiere} · ` : ""}
              {t("classes_sans_coefficients")}
            </option>
          </select>
        ))}

        <div className="relative ms-auto w-full max-w-xs sm:w-56">
          <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={t("classes_filtrer")}
            className="w-full rounded-md border border-border bg-background py-1.5 pl-7 pr-2 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-5">
        {montrees.length === 0 && <p className="text-sm text-muted-foreground">{t("classes_choisir")}</p>}
        {montrees.map((c) => {
          const etat = etats[c.id];
          const fiches = etat && etat !== "erreur" ? etat.fiches.filter((f) => !q || f.eleve.toLocaleLowerCase("fr").includes(q)) : [];
          return (
            <section key={c.id} className="space-y-2">
              <h2 className="flex items-baseline gap-2 text-sm font-semibold">
                {c.nom}
                <span className="text-xs font-normal text-muted-foreground tabular-nums">
                  {t("classes_effectif", { effectif: c.effectif })}
                </span>
              </h2>
              {!etat ? (
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              ) : etat === "erreur" ? (
                <p role="alert" className="text-sm text-destructive">{t("erreur_indisponible")}</p>
              ) : fiches.length === 0 ? (
                <p className="text-sm text-muted-foreground">{etat.fiches.length === 0 ? t("classes_vide") : t("filtre_sans_reponse")}</p>
              ) : (
                fiches.map((f) => <CarteEleve key={f.personneId} fiche={f} niveau={etat.niveau} grille={etat.filiere ? laGrille(etat.filiere, etat.grilles) : null} />)
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

/**
 * **Une carte d'élève.** Ce qu'elle montre ne dépend pas d'un drapeau qu'on
 * lui passe : `detail` vaut `null` quand le serveur a décidé de ne pas le
 * servir (un professeur). Une seule source décide, et l'écran ne peut pas la
 * contredire.
 */
export function CarteEleve({ fiche, grille, niveau, ouverteParDefaut = false }: { fiche: FicheEleve; grille: Grille | null; niveau: string; /** Dans la fenêtre de *Mes colles* (0.04.10), dépliée d'emblée. */ ouverteParDefaut?: boolean }) {
  const t = useTranslations("sis");
  const [ouverte, setOuverte] = useState(ouverteParDefaut);

  /**
   * **Le téléphone sort de la grille** pour rejoindre la ligne de contact :
   * c'est une façon de joindre quelqu'un, pas une donnée d'état civil. Il
   * reste déclaré comme les autres, il se présente seulement ailleurs.
   */
  const champs = fiche.detail?.champs ?? [];
  const telephone = champs.find((c) => c.id === "telephone")?.valeur ?? null;
  const autres = champs.filter((c) => c.id !== "telephone");

  // Pondérée par la grille choisie de la filière ; l'année entière (0.04.5).
  const moyenne = moyenneIndicative(fiche.matieres, grille?.coefficients ?? null);
  const matiereSansNote = fiche.matieres.some((m) => m.moyenne === null);
  const signal = fiche.absences.nonJustifiees > 0 || matiereSansNote;

  return (
    <section className={cn("rounded-lg border transition-colors", signal ? "border-destructive/30" : "border-border")}>
      <button
        onClick={() => setOuverte((v) => !v)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-muted/60"
        aria-expanded={ouverte}
      >
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserRound className="w-4 h-4" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{fiche.eleve}</span>
          {signal && (
            <span className="block truncate text-xs text-destructive">
              {fiche.absences.nonJustifiees > 0 &&
                t("classes_signal_absences", { n: fiche.absences.nonJustifiees })}
              {fiche.absences.nonJustifiees > 0 && matiereSansNote && " · "}
              {matiereSansNote && t("classes_signal_matiere")}
            </span>
          )}
        </span>

        {/* **Pas de moyenne, pas de tiret.** Sans note saisie, la colonne
            alignait un tiret par élève sur toute la hauteur de la page —
            le même mur que les champs vides ailleurs. */}
        {moyenne !== null && (
          <span
            className="flex-none text-sm font-semibold tabular-nums"
            title={grille ? t("classes_apercu_pondere_aide", { bareme: grille.libelle }) : t("classes_apercu_aide")}
          >
            {moyenne}
          </span>
        )}
        {moyenne !== null && fiche.rangs[grille?.id ?? ""] && <RangsAffiches rang={fiche.rangs[grille?.id ?? ""]} niveau={niveau} />}

        <ChevronDown className={cn("w-4 h-4 flex-none text-muted-foreground transition-transform", ouverte && "rotate-180")} />
      </button>

      {ouverte && (
        <div className="border-t border-border px-3 py-3">
          <Fiche
            contact={{
              email: fiche.email,
              telephone,
              mailSecondaire: fiche.detail?.mailSecondaire,
            }}
            blocs={[
              ...(fiche.tipe ? [blocTipe(fiche.tipe, t)] : []),
              ...(fiche.detail
                ? [
                    {
                      titre: t("classes_section_scolarite"),
                      donnees: [
                        { libelle: t("champ_classe"), valeur: fiche.detail.classe },
                        { libelle: t("classes_groupe_tp"), valeur: fiche.detail.groupeTp },
                        { libelle: t("champ_groupe_colle"), valeur: fiche.detail.groupeColle },
                      ],
                    },
                    {
                      titre: t("classes_section_champs"),
                      donnees: autres.map((c) => ({ libelle: c.libelle, valeur: c.valeur, type: c.type })),
                    },
                  ]
                : []),
            ]}
            usage="joindre"
            statut={fiche.detail?.statut ?? null}
            suivi={{ matieres: fiche.matieres, absences: fiche.absences, niveau }}
          />
        </div>
      )}
    </section>
  );
}
