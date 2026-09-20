"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { moyenne, pourAfficher } from "@/lib/sis/calcul";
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
 * **Le professeur lit.** Les coefficients se règlent par la scolarité, et sa
 * page ne lui propose que sa matière dans ses classes : sa barre de filtre est
 * masquée, parce qu'elle ne servirait qu'à lui montrer qu'il existe autre
 * chose.
 */
interface DevoirDeGrille {
  id: string;
  libelle: string;
  jour: string;
  trimestre: number | null;
  coefficient: string;
  /** Vrai quand l'épreuve n'a pas de fourchette : rien n'est sur 20. */
  sansEchelle: boolean;
}

interface EleveDeGrille {
  personneId: string;
  eleve: string;
  notes: Record<string, number | null>;
}

interface Grille {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeGrille[];
  eleves: EleveDeGrille[];
}

interface Etat {
  annee: string;
  grilles: Grille[];
  regleLesCoefficients: boolean;
  filtreOuvert: boolean;
}

export function Moyennes() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [classe, setClasse] = useState("");
  const [matiere, setMatiere] = useState("");
  const [trimestre, setTrimestre] = useState("");

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/moyennes", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      setEtat((await r.json()) as Etat);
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

  if (erreur) {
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
  const lesTrimestres = [
    ...new Set(etat.grilles.flatMap((g) => g.devoirs.map((d) => d.trimestre)))
  ].filter((r): r is number => r !== null).sort();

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
          </div>
        )}
      </div>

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
              regleLesCoefficients={etat.regleLesCoefficients}
              onCoefficients={charger}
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
  regleLesCoefficients,
  onCoefficients,
}: {
  grille: Grille;
  regleLesCoefficients: boolean;
  onCoefficients: () => void;
}) {
  const t = useTranslations("sis");
  /** Ce qui est tapé dans l'en-tête, avant qu'on l'applique. */
  const [saisis, setSaisis] = useState<Record<string, string>>(() =>
    Object.fromEntries(grille.devoirs.map((d) => [d.id, d.coefficient]))
  );
  /** Ce qui sert au calcul — il ne bouge qu'à « Appliquer ». */
  const [appliques, setAppliques] = useState(saisis);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    const frais = Object.fromEntries(grille.devoirs.map((d) => [d.id, d.coefficient]));
    setSaisis(frais);
    setAppliques(frais);
  }, [grille.devoirs]);

  const enAttente = grille.devoirs.some((d) => saisis[d.id] !== appliques[d.id]);

  const moyennes = useMemo(() => {
    const parEleve = new Map<string, number | null>();

    for (const e of grille.eleves) {
      // **Une absence sort du numérateur et du dénominateur** (règle 5) : une
      // note manquante n'entre pas dans la liste, donc son coefficient ne pèse
      // nulle part.
      const pesees = grille.devoirs
        .filter((d) => e.notes[d.id] !== null && e.notes[d.id] !== undefined)
        .map((d) => ({ note: e.notes[d.id]!, coefficient: Number(appliques[d.id] ?? 1) }))
        .filter((p) => Number.isFinite(p.coefficient) && p.coefficient > 0);

      const m = moyenne(pesees);
      parEleve.set(e.personneId, m === null ? null : pourAfficher(m));
    }

    return parEleve;
  }, [grille, appliques]);

  const appliquer = async () => {
    setEnCours(true);
    setErreur(null);

    try {
      // Les coefficients sont une propriété du devoir : on les écrit, puis la
      // page se relit. Le calcul, lui, reste dans la page.
      for (const d of grille.devoirs) {
        if (saisis[d.id] === d.coefficient) continue;

        const r = await apiFetch(`/api/sis/devoirs/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ coefficient: saisis[d.id] }),
        });

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(c.error ?? "indisponible");
          return;
        }
      }

      setAppliques(saisis);
      onCoefficients();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{grille.classe}</h3>
        <span className="text-sm text-muted-foreground">{grille.matiere}</span>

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

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="text-start font-normal py-1 pe-3">{t("absences_eleve")}</th>

              {grille.devoirs.map((d) => (
                <th key={d.id} className="px-2 py-1 font-normal">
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
                        onChange={(e) => setSaisis((s) => ({ ...s, [d.id]: e.target.value }))}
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

              <th className="px-2 py-1 font-normal text-end" title={t("moyennes_colonne_aide")}>
                {t("moyennes_colonne")}
              </th>
            </tr>
          </thead>

          <tbody>
            {grille.eleves.map((e) => (
              <tr key={e.personneId} className="border-t border-border">
                <td className="py-1 pe-3">{e.eleve}</td>

                {grille.devoirs.map((d) => (
                  <td key={d.id} className="px-2 py-1 text-center tabular-nums text-muted-foreground">
                    {/* Sans fourchette, rien n'est sur 20 : le dire vaut mieux
                        qu'un blanc qu'on prendrait pour une absence. */}
                    {d.sansEchelle ? (
                      <span title={t("moyennes_sans_echelle_aide")}>—</span>
                    ) : (
                      (e.notes[d.id] ?? "")
                    )}
                  </td>
                ))}

                <td className="px-2 py-1 text-end tabular-nums font-medium">
                  {moyennes.get(e.personneId) ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
