"use client";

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
} from "@/lib/sis/moyennes";
import { cn } from "@/lib/utils";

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
 * **Enregistrer la gèle.** C'est l'acte du conseil, global à la page : il
 * arrête les chiffres d'un trimestre et écrase ceux qui s'y trouvaient. Tant
 * que rien n'est gelé, aucune moyenne n'entre au bulletin.
 *
 * **Le professeur lit.** Les coefficients se règlent par la scolarité, et sa
 * page ne lui propose que sa matière dans ses classes : sa barre de filtre est
 * masquée, parce qu'elle ne servirait qu'à lui montrer qu'il existe autre
 * chose.
 */
interface Gelee {
  trimestre: number;
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
  personneId: string;
  valeur: number;
  geleeLe: string;
}

/** Une case que le gel refuse : ni note ni absence (règle 30). */
interface Trou {
  personneId: string;
  eleve: string;
  devoirId: string;
  devoir: string;
  jour: string;
  classe: string;
  matiere: string;
}

interface Etat {
  annee: string;
  grilles: Grille[];
  gelees: Gelee[];
  regleLesCoefficients: boolean;
  peutGeler: boolean;
  filtreOuvert: boolean;
}

const coefficientsDe = (grilles: Grille[]): Record<string, string> =>
  Object.fromEntries(grilles.flatMap((g) => g.devoirs.map((d) => [d.id, d.coefficient])));

export function Moyennes() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [classe, setClasse] = useState("");
  const [matiere, setMatiere] = useState("");
  const [trimestre, setTrimestre] = useState("");
  const [enGel, setEnGel] = useState(false);
  /** Les cases que le dernier gel a refusées (règle 30). */
  const [trous, setTrous] = useState<Trou[]>([]);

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
      setTrous([]);
      setSaisis(coefficientsDe(frais.grilles));
      setAppliques(coefficientsDe(frais.grilles));
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const montrees = useMemo(() => {
    if (!etat) return [];

    return etat.grilles
      .filter((g) => (!classe || g.classe === classe) && (!matiere || g.matiereId === matiere))
      .map((g) =>
        trimestre
          ? { ...g, devoirs: g.devoirs.filter((d) => String(d.trimestre) === trimestre) }
          : g
      )
      .filter((g) => g.devoirs.length > 0);
  }, [etat, classe, matiere, trimestre]);

  /**
   * **On ne gèle pas ce qui n'est pas appliqué.** Un coefficient tapé mais non
   * appliqué donne à l'écran une colonne et à la base une autre : le gel
   * écrirait au bulletin un nombre que personne n'a vu.
   */
  const enAttente = useMemo(
    () => montrees.some((g) => g.devoirs.some((d) => saisis[d.id] !== appliques[d.id])),
    [montrees, saisis, appliques]
  );

  const geler = async () => {
    if (!trimestre) return;

    setEnGel(true);
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/moyennes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          trimestre: Number(trimestre),
          grilles: montrees.map((g) => ({ classeId: g.classeId, matiereId: g.matiereId })),
        }),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string; trous?: Trou[] };
        setErreur(c.error ?? "indisponible");
        // Le refus nomme les cases : l'écran les marque plutôt que de
        // renvoyer à une relecture à l'œil.
        setTrous(c.trous ?? []);
        return;
      }

      setTrous([]);
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnGel(false);
    }
  };

  /**
   * **Dégeler** (règle 31) : rendre la grille à son état d'avant le conseil.
   * Sans cela, une grille corrigée reste bloquée sur un chiffre périmé.
   */
  const degeler = async (classeId: string, matiereId: string) => {
    setEnGel(true);
    setErreur(null);

    try {
      const r = await apiFetch(
        `/api/sis/moyennes?trimestre=${trimestre}&classeId=${encodeURIComponent(classeId)}&matiereId=${encodeURIComponent(matiereId)}`,
        { method: "DELETE", headers: getActiveAccountSlotHeaders() }
      );

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return;
      }

      setTrous([]);
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnGel(false);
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

  const lesClasses = [...new Set(etat.grilles.map((g) => g.classe))].sort();
  const lesMatieres = [...new Map(etat.grilles.map((g) => [g.matiereId, g.matiere])).entries()].sort(
    (a, b) => a[1].localeCompare(b[1])
  );
  const lesTrimestres = [...new Set(etat.grilles.flatMap((g) => g.devoirs.map((d) => d.trimestre)))]
    .filter((r): r is number => r !== null)
    .sort();

  const filtre = "rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_moyennes")}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{etat.annee}</span>

        {/* **Masquée pour le professeur** : sa page ne lui propose que sa
            matière dans ses classes, et un filtre ne servirait qu'à lui
            montrer qu'il existe autre chose. */}
        {etat.filtreOuvert && (
          <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
            <select value={classe} onChange={(e) => setClasse(e.target.value)} className={filtre}>
              <option value="">{t("filtre_toutes_classes")}</option>
              {lesClasses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select value={matiere} onChange={(e) => setMatiere(e.target.value)} className={filtre}>
              <option value="">{t("filtre_toutes_matieres")}</option>
              {lesMatieres.map(([id, nom]) => (
                <option key={id} value={id}>
                  {nom}
                </option>
              ))}
            </select>

            <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} className={filtre}>
              <option value="">{t("filtre_toute_annee")}</option>
              {lesTrimestres.map((r) => (
                <option key={r} value={String(r)}>
                  {t("devoirs_trimestre", { rang: r })}
                </option>
              ))}
            </select>

            {/* **Le gel, global à la page.** Un trimestre est exigé : une
                moyenne d'année n'est celle d'aucun conseil. */}
            {etat.peutGeler && (
              <button
                onClick={geler}
                disabled={!trimestre || enAttente || enGel || montrees.length === 0}
                title={t(trimestre ? "moyennes_geler_aide" : "moyennes_geler_sans_trimestre")}
                className="inline-flex items-center gap-2 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
              >
                {enGel && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t("moyennes_geler")}
              </button>
            )}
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
              trous={trous.filter((x) => x.classe === g.classe && x.matiere === g.matiere)}
              peutGeler={etat.peutGeler}
              onDegeler={() => degeler(g.classeId, g.matiereId)}
              gelees={etat.gelees.filter(
                (x) =>
                  x.classeId === g.classeId &&
                  x.matiereId === g.matiereId &&
                  (!trimestre || x.trimestre === Number(trimestre))
              )}
              regleLesCoefficients={etat.regleLesCoefficients}
              saisis={saisis}
              onSaisir={(id, v) => setSaisis((s) => ({ ...s, [id]: v }))}
              appliques={appliques}
              onApplique={() => setAppliques(saisis)}
              onErreur={setErreur}
            />
          ))
        )}
      </div>
    </div>
  );
}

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
  trous,
  peutGeler,
  onDegeler,
  gelees,
  regleLesCoefficients,
  saisis,
  onSaisir,
  appliques,
  onApplique,
  onErreur,
}: {
  grille: Grille;
  trimestre: number | null;
  trous: Trou[];
  peutGeler: boolean;
  onDegeler: () => void;
  gelees: Gelee[];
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

  const moyennes = useMemo(
    () => moyennesDeLaGrille(grille, (d: DevoirDeGrille) => Number(appliques[d.id] ?? 1)),
    [grille, appliques]
  );

  /**
   * **Les cases qui empêcheraient le gel** — celles que le refus a nommées,
   * et, à défaut, celles que la page voit elle-même. Les montrer avant
   * d'essayer vaut mieux que de les montrer après : on corrige, puis on gèle.
   */
  const manquantes = useMemo(() => {
    const vues = trous.length
      ? trous
      : trimestre !== null
        ? trousDeLaGrille(grille, trimestre)
        : [];

    return new Set(vues.map((x) => `${x.personneId}\u0000${x.devoirId}`));
  }, [trous, grille, trimestre]);

  /** Ce que le conseil a arrêté, par élève — pour le trimestre qu'on regarde. */
  const arretees = useMemo(
    () => new Map(gelees.map((g) => [g.personneId, g])),
    [gelees]
  );

  const geleeLe = gelees.length
    ? gelees.reduce((a, b) => (a.geleeLe > b.geleeLe ? a : b)).geleeLe.slice(0, 10)
    : null;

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

        {/* Une donnée, pas une phrase : la date du gel, et rien de plus. */}
        {geleeLe && trimestre !== null && (
          <>
            <span className="text-xs text-muted-foreground tabular-nums" title={t("moyennes_gelee_aide")}>
              {t("moyennes_gelee_le", { jour: geleeLe })}
            </span>

            {/* **Dégeler** (règle 31) : sans lui, une grille corrigée reste
                bloquée sur un chiffre que plus rien ne soutient. */}
            {peutGeler && (
              <button
                onClick={onDegeler}
                title={t("moyennes_degeler_aide")}
                className="rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
              >
                {t("moyennes_degeler")}
              </button>
            )}
          </>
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
                    <div className="tabular-nums" title={d.libelle}>
                      {d.jour.slice(5)}
                      {d.trimestre !== null && (
                        <span className="ms-1">{t("devoirs_trimestre", { rang: d.trimestre })}</span>
                      )}
                    </div>

                    {/* **Le coefficient se règle ici** : c'est là qu'on voit
                        son effet. Un par défaut, le cas courant. */}
                    {regleLesCoefficients ? (
                      <input
                        inputMode="decimal"
                        value={saisis[d.id] ?? ""}
                        title={t("devoirs_coefficient_aide")}
                        onChange={(e) => onSaisir(d.id, e.target.value)}
                        className={cn(
                          "w-14 rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums text-center",
                          saisis[d.id] !== appliques[d.id] ? "border-primary" : "border-border"
                        )}
                      />
                    ) : (
                      <div className="tabular-nums">×{d.coefficient}</div>
                    )}
                  </div>
                </th>
              ))}

              <th className="px-2 py-1 font-normal text-end whitespace-nowrap" title={t("moyennes_colonne_aide")}>
                {t("moyennes_colonne")}
              </th>
            </tr>
          </thead>

          <tbody>
            {grille.eleves.map((e) => {
              const calculee: Moyenne | null = moyennes.get(e.personneId) ?? null;
              const arretee = arretees.get(e.personneId);
              // Le chiffre a bougé depuis que le conseil l'a arrêté : c'est
              // une donnée, et la taire ferait croire le bulletin à jour.
              const derive = !!arretee && calculee !== null && arretee.valeur !== calculee.valeur;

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
                          // Ni note ni absence : la case bloque le gel, et
                          // c'est elle qu'il faut aller remplir (règle 30).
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

                  <td
                    className={cn(
                      "px-2 py-1 text-end tabular-nums font-medium",
                      derive && "text-primary"
                    )}
                    title={
                      derive
                        ? t("moyennes_derive_aide", { gelee: arretee!.valeur })
                        : undefined
                    }
                  >
                    {calculee?.valeur ?? ""}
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
