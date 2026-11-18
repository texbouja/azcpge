"use client";

import { useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";
import { EspaceDeFormulaires } from "@/components/formulaires/espace-de-formulaires";
import { useEtatDeLEcran, useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { useRouter } from "@/i18n/navigation";
import { hrefDesQuizDeLActivite, hrefDesQuizDuCours } from "@/lib/lms/barre";
import type { DonneesCours } from "@/components/lms/types";

/**
 * **Les quiz** (chantier 0.68.1) — leur écran à eux, et non plus un onglet
 * de chaque cours, où ils côtoyaient *Annonce* et *Publier* qui ne les
 * concernent pas (Sadik, 18 nov. 2026).
 *
 * - **Un cours, une activité** (`cible`, tirée de l'adresse
 *   `/lms/quiz/cours/…` ou `/lms/quiz/activite/…`) : une entrée de la
 *   section *Quiz* de la barre.
 * - **La direction** (`/lms/quiz`, sans cible) : le cours se choisit en
 *   tête, comme le cahier de textes ; le choix vit dans l'adresse
 *   (`?pour=classe|matiere` ou `?pour=activite:id`), le dernier se retrouve.
 *   Qui n'est pas de la direction et arrive ici par une adresse d'avant est
 *   mené à l'écran du cours.
 *
 * Le quiz ouvert vit dans l'adresse (`?formulaire=…`) et prend l'écran : ses
 * vues (*Édition*, *Essayer*, *Résultats*) en sont les onglets.
 */
const MEMOIRE = "azcpge.lms.quiz.pour";

export type CibleDuQuiz = { cle: string; libelle: string; groupe: "cours" | "activites" } & ({ classeId: string; matiereId: string } | { cohorteId: string });

/** Ce que l'on peut choisir : les cours de l'année, puis les activités vivantes. Pur. */
export function ciblesDesQuiz(donnees: Pick<DonneesCours, "cours" | "cohortes" | "anneeCourante" | "aujourdhui" | "quizCours">): CibleDuQuiz[] {
  const annee = donnees.anneeCourante;
  const jour = donnees.aujourdhui ?? "";
  // Les cours et activités ouverts aux quiz (0.68.2).
  const ouverts = new Set(donnees.quizCours ?? []);
  return [
    ...donnees.cours
      .filter((c) => c.annee === annee && ouverts.has(`${c.classeId}|${c.matiereId}`))
      .map((c) => ({ cle: `${c.classeId}|${c.matiereId}`, libelle: `${c.classe} · ${c.matiere}`, groupe: "cours" as const, classeId: c.classeId, matiereId: c.matiereId })),
    ...(donnees.cohortes ?? [])
      .filter((k) => k.quiz && k.annee === annee && k.finLe >= jour)
      .map((k) => ({ cle: `activite:${k.id}`, libelle: k.nom, groupe: "activites" as const, cohorteId: k.id })),
  ];
}

export function LmsQuiz({ titre, donnees, cible }: { titre: string; donnees: DonneesCours; cible?: { classeId: string; matiereId: string } | { cohorteId: string } | null }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const cibles = useMemo(() => ciblesDesQuiz(donnees), [donnees]);
  const [pour, setPour] = useEtatDeLEcran("pour");
  const [ouvert] = useEtatFacultatifDeLEcran("formulaire");
  const fixee = cible ? cibles.find((c) => ("cohorteId" in cible ? "cohorteId" in c && c.cohorteId === cible.cohorteId : "classeId" in c && c.classeId === cible.classeId && c.matiereId === cible.matiereId)) : undefined;

  // L'adresse d'abord, puis le dernier choisi, puis le premier.
  const choisie = cible ? fixee : cibles.find((c) => c.cle === pour);
  // Une adresse à sélecteur d'avant, hors de la direction : l'écran du cours.
  useEffect(() => {
    if (cible || donnees.tout || !choisie) return;
    const href = "cohorteId" in choisie ? hrefDesQuizDeLActivite(choisie.cohorteId) : hrefDesQuizDuCours(choisie);
    router.replace(`${href}${ouvert ? `?formulaire=${encodeURIComponent(ouvert)}` : ""}` as never);
  }, [cible, donnees.tout, choisie, ouvert, router]);
  useEffect(() => {
    if (cible || choisie || !cibles.length) return;
    let retenue: string | null = null;
    try {
      retenue = localStorage.getItem(MEMOIRE);
    } catch {
      /* préférence de confort : sans stockage, le premier */
    }
    setPour((cibles.find((c) => c.cle === retenue) ?? cibles[0]).cle);
  }, [cible, choisie, cibles, setPour]);
  useEffect(() => {
    if (!choisie || cible) return;
    try {
      localStorage.setItem(MEMOIRE, choisie.cle);
    } catch {
      /* préférence de confort */
    }
  }, [choisie, cible]);

  const groupes = (["cours", "activites"] as const).map((g) => ({ g, liste: cibles.filter((c) => c.groupe === g) })).filter((x) => x.liste.length);

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-3">
      {!ouvert && (
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
          {cible ? null : cibles.length > 1 ? (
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
      {(cible ? !fixee : !cibles.length) && <p className="py-8 text-center text-sm text-muted-foreground">{t("sans_cours")}</p>}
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
