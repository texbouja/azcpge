"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { EspaceDeFormulaires } from "@/components/formulaires/espace-de-formulaires";
import { useEtatDeLEcran, useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import type { DonneesCours } from "@/components/lms/types";

/**
 * **Les quiz** (chantier 0.68.1) — leur écran à eux, et non plus un onglet
 * de chaque cours, où ils côtoyaient *Annonce* et *Publier* qui ne les
 * concernent pas (Sadik, 18 nov. 2026). Un cours ou une activité à la fois,
 * choisi en tête, comme le cahier de textes ; le dernier choisi se retrouve.
 *
 * Le choix vit dans l'adresse (`?pour=classe|matiere` ou `?pour=activite:id`),
 * le quiz ouvert aussi (`&formulaire=…`) : précédent, suivant et un lien
 * copié rouvrent le même écran (0.11.1). Un quiz ouvert prend l'écran : ses
 * vues (*Édition*, *Essayer*, *Résultats*) en sont les onglets.
 */
const MEMOIRE = "azcpge.lms.quiz.pour";

export type CibleDuQuiz = { cle: string; libelle: string; groupe: "cours" | "activites" } & ({ classeId: string; matiereId: string } | { cohorteId: string });

/** Ce que l'on peut choisir : les cours de l'année, puis les activités vivantes. Pur. */
export function ciblesDesQuiz(donnees: Pick<DonneesCours, "cours" | "cohortes" | "anneeCourante" | "aujourdhui">): CibleDuQuiz[] {
  const annee = donnees.anneeCourante;
  const jour = donnees.aujourdhui ?? "";
  return [
    ...donnees.cours
      .filter((c) => c.annee === annee)
      .map((c) => ({ cle: `${c.classeId}|${c.matiereId}`, libelle: `${c.classe} · ${c.matiere}`, groupe: "cours" as const, classeId: c.classeId, matiereId: c.matiereId })),
    ...(donnees.cohortes ?? [])
      .filter((k) => k.annee === annee && k.finLe >= jour)
      .map((k) => ({ cle: `activite:${k.id}`, libelle: k.nom, groupe: "activites" as const, cohorteId: k.id })),
  ];
}

export function LmsQuiz({ titre, donnees }: { titre: string; donnees: DonneesCours }) {
  const t = useTranslations("lms");
  const cibles = useMemo(() => ciblesDesQuiz(donnees), [donnees]);
  const [pour, setPour] = useEtatDeLEcran("pour");
  const [ouvert] = useEtatFacultatifDeLEcran("formulaire");

  // L'adresse d'abord, puis le dernier choisi, puis le premier.
  const choisie = cibles.find((c) => c.cle === pour);
  useEffect(() => {
    if (choisie || !cibles.length) return;
    let retenue: string | null = null;
    try {
      retenue = localStorage.getItem(MEMOIRE);
    } catch {
      /* préférence de confort : sans stockage, le premier */
    }
    setPour((cibles.find((c) => c.cle === retenue) ?? cibles[0]).cle);
  }, [choisie, cibles, setPour]);
  useEffect(() => {
    if (!choisie) return;
    try {
      localStorage.setItem(MEMOIRE, choisie.cle);
    } catch {
      /* préférence de confort */
    }
  }, [choisie]);

  const groupes = (["cours", "activites"] as const).map((g) => ({ g, liste: cibles.filter((c) => c.groupe === g) })).filter((x) => x.liste.length);

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-3">
      {!ouvert && (
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
          {cibles.length > 1 ? (
            <select value={choisie?.cle ?? ""} onChange={(e) => setPour(e.target.value)} aria-label={t("quiz_pour")} className="md:ms-auto max-w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm">
              {groupes.map(({ g, liste }) => (
                <optgroup key={g} label={t(g === "cours" ? "section_cours" : "section_activites")}>
                  {liste.map((c) => (
                    <option key={c.cle} value={c.cle}>
                      {c.libelle}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          ) : (
            choisie && <span className="md:ms-auto text-sm font-medium">{choisie.libelle}</span>
          )}
        </div>
      )}
      {!cibles.length && <p className="py-8 text-center text-sm text-muted-foreground">{t("sans_cours")}</p>}
      {choisie && (
        <EspaceDeFormulaires
          key={choisie.cle}
          ou={"cohorteId" in choisie ? { espace: "lms", cohorteId: choisie.cohorteId } : { espace: "lms", classeId: choisie.classeId, matiereId: choisie.matiereId }}
          nature="quiz"
          cadre={false}
        />
      )}
    </div>
  );
}
