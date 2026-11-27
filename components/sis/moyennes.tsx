"use client";

import { rangsDuConseil } from "@/lib/sis/conseil";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import {
  moyennesDeLaGrille,
  trousDeLaGrille,
  type DevoirDeGrille,
  type Grille,
  type Moyenne,
  numerosDesDevoirs,
} from "@/lib/sis/moyennes";
import { cn } from "@/lib/utils";
import { ChoixDesClasses, ChoixDesMatieres } from "@/components/sis/choix-des-releves";
import type { Rang, RangsDeLaGrille } from "@/lib/sis/rangs-des-moyennes";
import { useEtatDeLEcran, useListeDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les moyennes — les notes rangées, et ce qu'elles pèsent.**
 *
 * Une grille par matière et par classe : tous les DS de la matière côte à
 * côte, un par colonne. C'est ainsi qu'on suit une classe dans la durée.
 *
 * **La dernière colonne n'est pas une donnée** (règle 28). Elle se calcule
 * ici, à partir des coefficients de l'en-tête, et seulement quand on le
 * demande — sinon elle clignoterait à chaque frappe.
 *
 * **Un aperçu, pas un acte.** Rien ne se gèle ici : le gel arrête les tuples
 * d'un conseil à sa clôture, pas les moyennes de cet écran. Cette page ne
 * sert donc qu'à préparer — poser les coefficients, repérer les trous avant
 * que le conseil ne les refuse à son tour.
 *
 * **Le professeur lit.** Les coefficients se règlent par la scolarité, et sa
 * page ne lui propose que sa matière dans ses classes : sa barre de filtre est
 * masquée, parce qu'elle ne servirait qu'à lui montrer qu'il existe autre
 * chose.
 */
/** La grille, son niveau, et les rangs de ses élèves, calculés au serveur sur le niveau entier. */
type GrilleRangee = Grille & { niveau: string; rangs: RangsDeLaGrille; numeros?: Map<string, number | "colle"> };

interface Etat {
  annee: string;
  grilles: GrilleRangee[];
  regleLesCoefficients: boolean;
  filtreOuvert: boolean;
}

const coefficientsDe = (grilles: Grille[]): Record<string, string> =>
  Object.fromEntries(grilles.flatMap((g) => g.devoirs.map((d) => [d.id, d.coefficient])));

export interface SelectionParMatiere {
  classes: string[];
  matieres: string[];
  trimestre: string;
}

export function Moyennes({
  integre = false,
  onSelection,
}: {
  /** Dans *Relevés de l'écrit*, qui porte le titre (0.04.10). */
  integre?: boolean;
  /** Ce qui est montré — l'export ne prend que cela (0.04.11). */
  onSelection?: (s: SelectionParMatiere) => void;
} = {}) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Les mêmes choix que *Par élève* et *Relevés de colles* (0.04.11) : des
  // classes à boutons, des matières à cases ; la sélection vit dans l'adresse.
  const [classesCochees, cocherClasses] = useListeDeLEcran("classes");
  const [matieresCochees, cocherMatieres] = useListeDeLEcran("matieres");
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre");

  /** Ce qui est tapé dans les en-têtes, avant qu'on l'applique. */
  const [saisis, setSaisis] = useState<Record<string, string>>({});
  /** Ce qui sert au calcul — il ne bouge qu'à « Appliquer ». */
  const [appliques, setAppliques] = useState<Record<string, string>>({});

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/moyennes", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      const frais = (await r.json()) as Etat;
      setEtat(frais);
      setSaisis(coefficientsDe(frais.grilles));
      setAppliques(coefficientsDe(frais.grilles));
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const lesClasses = useMemo(
    () =>
      [...new Map((etat?.grilles ?? []).map((g) => [g.classeId, { id: g.classeId, nom: g.classe, effectif: g.eleves.length }])).values()].sort((a, b) =>
        a.nom.localeCompare(b.nom, "fr", { numeric: true })
      ),
    [etat]
  );
  // Sans classe cochée, la première — comme *Par élève*.
  const classesVues = useMemo(() => (classesCochees.length ? classesCochees : lesClasses.slice(0, 1).map((c) => c.id)), [classesCochees, lesClasses]);

  const montrees = useMemo(() => {
    if (!etat) return [];

    const classes = classesVues;
    return etat.grilles
      .filter((g) => classes.includes(g.classeId) && (!matieresCochees.length || matieresCochees.includes(g.matiereId)))
      // Les numéros se comptent sur l'année : le DS du T2 reste « DS 3 », trimestre filtré ou non.
      .map((g) => ({ ...g, numeros: numerosDesDevoirs(g.devoirs) }))
      .map((g) =>
        trimestre
          ? { ...g, devoirs: g.devoirs.filter((d) => String(d.trimestre) === trimestre) }
          : g
      )
      .filter((g) => g.devoirs.length > 0);
  }, [etat, classesVues, matieresCochees, trimestre]);

  useEffect(() => onSelection?.({ classes: classesVues, matieres: matieresCochees, trimestre }), [classesVues, matieresCochees, trimestre, onSelection]);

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

  const lesMatieres = [...new Map(etat.grilles.map((g) => [g.matiereId, { id: g.matiereId, nom: g.matiere }])).values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  const lesTrimestres = [...new Set(etat.grilles.flatMap((g) => g.devoirs.map((d) => d.trimestre)))]
    .filter((r): r is number => r !== null)
    .sort();

  const filtre = "rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {!integre && <span className="text-base font-semibold">{t("ecran_moyennes")}</span>}
        <span className="text-xs text-muted-foreground tabular-nums">{etat.annee}</span>

        {/* **Masquée pour le professeur** : sa page ne lui propose que sa
            matière dans ses classes, et un filtre ne servirait qu'à lui
            montrer qu'il existe autre chose. */}
        {etat.filtreOuvert && (
          <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
            <ChoixDesClasses classes={lesClasses} cochees={classesVues} onCocher={cocherClasses} />
            <ChoixDesMatieres matieres={lesMatieres} cochees={matieresCochees} onCocher={cocherMatieres} />

            <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} className={filtre}>
              <option value="">{t("filtre_toute_annee")}</option>
              {lesTrimestres.map((r) => (
                <option key={r} value={String(r)}>
                  {t("devoirs_trimestre", { rang: r })}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-6">
        {montrees.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {etat.grilles.length === 0 ? t("moyennes_aucune") : t("filtre_sans_reponse")}
          </p>
        ) : (
          montrees.map((g) => (
            <GrilleDeMatiere
              key={`${g.classeId}-${g.matiereId}`}
              grille={g}
              trimestre={trimestre ? Number(trimestre) : null}
              regleLesCoefficients={etat.regleLesCoefficients}
              saisis={saisis}
              onSaisir={(id, v) => setSaisis((s) => ({ ...s, [id]: v }))}
              appliques={appliques}
              onApplique={() => {
                setAppliques(saisis);
                // Les rangs se calculent au serveur, sur les coefficients en base.
                charger();
              }}
              onErreur={setErreur}
            />
          ))
        )}
      </div>
    </div>
  );
}

/** La place seule : les effectifs sont connus et ne bougent pas de l'année (Sadik). Rien pour qui n'est pas classé. */
const rangAffiche = (r: Rang | undefined) => (r ? String(r[0]) : "");

/**
 * **Une grille : une classe, une matière, tous ses DS.**
 *
 * Les coefficients vivent dans l'en-tête, modifiables par la scolarité. La
 * colonne des moyennes est **calculée ici** et ne se rafraîchit que sur
 * *Appliquer* : recalculer à chaque frappe la ferait clignoter pendant qu'on
 * tape.
 */
function GrilleDeMatiere({
  grille,
  trimestre,
  regleLesCoefficients,
  saisis,
  onSaisir,
  appliques,
  onApplique,
  onErreur,
}: {
  grille: GrilleRangee;
  trimestre: number | null;
  regleLesCoefficients: boolean;
  saisis: Record<string, string>;
  onSaisir: (devoirId: string, valeur: string) => void;
  appliques: Record<string, string>;
  onApplique: () => void;
  onErreur: (code: string | null) => void;
}) {
  const t = useTranslations("sis");
  const [enCours, setEnCours] = useState(false);

  const enAttente = grille.devoirs.some((d) => saisis[d.id] !== appliques[d.id]);
  const numeros = grille.numeros ?? numerosDesDevoirs(grille.devoirs);

  const rangs = grille.rangs[trimestre === null ? "" : String(trimestre)] ?? {};

  /**
   * **Des coefficients à soi** (27 nov. 2026) : qui ne règle pas les coefficients du centre peut en
   * essayer d'autres ; la page recalcule, rien ne part au serveur. La direction, elle, les applique.
   */
  const locaux = !regleLesCoefficients && grille.devoirs.some((d) => (saisis[d.id] ?? d.coefficient) !== d.coefficient);
  const enVigueur = regleLesCoefficients ? appliques : saisis;
  const moyennes = useMemo(
    () => moyennesDeLaGrille(grille, (d: DevoirDeGrille) => Number(enVigueur[d.id] ?? d.coefficient ?? 1)),
    [grille, enVigueur]
  );
  /** Avec des coefficients à soi, le rang de classe se recalcule ici ; celui du niveau demanderait les autres classes. */
  const rangsLocaux = useMemo(
    () => (locaux ? rangsDuConseil(grille.eleves.map((e) => ({ personneId: e.personneId, moyenne: moyennes.get(e.personneId)?.valeur ?? null }))) : null),
    [locaux, grille, moyennes]
  );

  /**
   * **Les cases qui empêcheraient un conseil de geler** (règle 30, portée au
   * conseil) : ni note ni absence. Les montrer ici, en préparation, vaut
   * mieux que de les découvrir au refus de la clôture.
   */
  const trous = useMemo(
    () => (trimestre !== null ? trousDeLaGrille(grille, trimestre) : []),
    [grille, trimestre]
  );

  const manquantes = useMemo(
    () => new Set(trous.map((x) => `${x.personneId}\u0000${x.devoirId}`)),
    [trous]
  );

  const appliquer = async () => {
    setEnCours(true);
    onErreur(null);

    try {
      // Les coefficients sont une propriété du devoir : on les écrit, puis la
      // page recalcule. Le calcul, lui, reste dans la page.
      for (const d of grille.devoirs) {
        if (saisis[d.id] === d.coefficient) continue;

        const r = await apiFetch(`/api/sis/devoirs/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ coefficient: saisis[d.id] }),
        });

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          onErreur(c.error ?? "indisponible");
          return;
        }
      }

      onApplique();
    } catch {
      onErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{grille.classe}</h3>
        <span className="text-sm text-muted-foreground">{grille.matiere}</span>

        {locaux && (
          <button
            onClick={() => grille.devoirs.forEach((d) => onSaisir(d.id, d.coefficient))}
            title={t("moyennes_retablir_aide")}
            className="ms-auto rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
          >
            {t("moyennes_retablir")}
          </button>
        )}
        {regleLesCoefficients && (
          <button
            onClick={appliquer}
            disabled={!enAttente || enCours}
            title={t("moyennes_appliquer_aide")}
            className="ms-auto inline-flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            {enCours && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t("moyennes_appliquer")}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="text-start font-normal py-1 pe-3 w-full">{t("absences_eleve")}</th>

              {grille.devoirs.map((d) => (
                <th key={d.id} className="px-2 py-1 font-normal whitespace-nowrap">
                  <div className="space-y-1">
                    {/* « DS n », la date en sous-titre ; « Colle » seule pour la moyenne de colles. */}
                    <div title={d.libelle}>
                      <div className="font-medium text-foreground">
                        {numeros.get(d.id) === "colle" ? t("moyennes_colle") : t("moyennes_ds", { n: numeros.get(d.id) as number })}
                      </div>
                      {/* La colonne des colles n'a pas de date : son trimestre seul la distingue (0.04.14). */}
                      <div className="tabular-nums">
                        {numeros.get(d.id) !== "colle" && `${d.jour.slice(8, 10)}/${d.jour.slice(5, 7)}`}
                        {d.trimestre !== null && <span className={numeros.get(d.id) !== "colle" ? "ms-1" : undefined}>{t("devoirs_trimestre", { rang: d.trimestre })}</span>}
                      </div>
                    </div>

                    {/* **Le coefficient se règle ici** : c'est là qu'on voit
                        son effet. Un par défaut, le cas courant. */}
                    <input
                      inputMode="decimal"
                      value={saisis[d.id] ?? ""}
                      title={t(regleLesCoefficients ? "devoirs_coefficient_aide" : "moyennes_coefficient_local_aide")}
                      onChange={(e) => onSaisir(d.id, e.target.value)}
                      className={cn(
                        "w-14 rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums text-center",
                        saisis[d.id] !== (regleLesCoefficients ? appliques[d.id] : d.coefficient) ? "border-primary" : "border-border"
                      )}
                    />
                  </div>
                </th>
              ))}

              <th className="px-2 py-1 font-normal text-end whitespace-nowrap" title={t("moyennes_colonne_aide")}>
                {t("moyennes_colonne")}
              </th>
              <th className="px-2 py-1 font-normal text-end whitespace-nowrap">{t("moyennes_rang_classe")}</th>
              <th className="px-2 py-1 font-normal text-end whitespace-nowrap">{t("moyennes_rang_niveau", { niveau: grille.niveau })}</th>
            </tr>
          </thead>

          <tbody>
            {grille.eleves.map((e) => {
              const calculee: Moyenne | null = moyennes.get(e.personneId) ?? null;

              return (
                <tr key={e.personneId} className="border-t border-border">
                  <td className="py-1 pe-3">{e.eleve}</td>

                  {grille.devoirs.map((d) => {
                    const trouee = manquantes.has(`${e.personneId}\u0000${d.id}`);

                    return (
                      <td
                        key={d.id}
                        className={cn(
                          "px-2 py-1 text-center tabular-nums text-muted-foreground",
                          // Ni note ni absence : la case bloquerait la
                          // clôture du conseil (règle 30).
                          trouee && "bg-destructive/10 text-destructive"
                        )}
                        title={trouee ? t("moyennes_trou_aide") : undefined}
                      >
                        {/* Sans fourchette, rien n'est sur 20 : le dire vaut mieux
                            qu'un blanc qu'on prendrait pour une absence. */}
                        {d.sansEchelle ? (
                          <span title={t("moyennes_sans_echelle_aide")}>—</span>
                        ) : trouee ? (
                          "?"
                        ) : (
                          (e.notes[d.id] ?? "")
                        )}
                      </td>
                    );
                  })}

                  <td className="px-2 py-1 text-end tabular-nums font-semibold">{calculee?.valeur ?? ""}</td>
                  <td className="px-2 py-1 text-end text-xs font-normal tabular-nums text-muted-foreground/80 whitespace-nowrap">
                    {rangsLocaux ? (rangsLocaux.get(e.personneId) ?? "") : rangAffiche(rangs[e.personneId]?.classe)}
                  </td>
                  <td className="px-2 py-1 text-end text-xs font-normal tabular-nums text-muted-foreground/80 whitespace-nowrap" title={rangsLocaux ? t("moyennes_rang_niveau_local_aide") : undefined}>
                    {rangsLocaux ? "—" : rangAffiche(rangs[e.personneId]?.niveau)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
