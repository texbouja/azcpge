"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { KEYWORD_PALETTE } from "@/stores/settings-store";
import { hrefDuCours } from "@/lib/lms/barre";
import type { DonneesCours } from "@/components/lms/types";

/**
 * **L'écran d'une classe, pour la direction** (Sadik, 28 sept.) — une carte
 * par matière, comme les classes de Google Classroom : la matière, qui
 * l'enseigne, une couleur par matière. La carte mène au cours.
 *
 * La couleur tient à la matière, pas à la classe : les maths ont la même dans
 * chaque classe. Elle se tire de l'ordre des matières du centre (`rang`) ;
 * aucune couleur n'est stockée.
 */
const COULEURS = ["blue", "red", "green", "amber", "purple", "teal", "orange", "indigo", "pink", "cyan", "lime", "yellow"];

export function couleurDeLaMatiere(rangs: number[], rang: number): string {
  const ordre = [...new Set(rangs)].sort((a, b) => a - b);
  return COULEURS[Math.max(0, ordre.indexOf(rang)) % COULEURS.length];
}

export function LmsClasse({ classeId, donnees }: { classeId: string; donnees: DonneesCours }) {
  const t = useTranslations("lms");
  const cours = donnees.cours
    .filter((c) => c.classeId === classeId)
    .sort((a, b) => a.rang - b.rang || a.matiere.localeCompare(b.matiere, "fr"));
  const rangs = donnees.cours.map((c) => c.rang);

  if (cours.length === 0) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("sans_cours")}</p>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-4">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cours.map((c) => {
          const couleur = KEYWORD_PALETTE[couleurDeLaMatiere(rangs, c.rang)];
          const profs = donnees.enseignants?.[`${c.classeId}|${c.matiereId}`] ?? [];
          return (
            <li key={c.matiereId}>
              <Link
                href={hrefDuCours(c)}
                className="block overflow-hidden rounded-lg border border-border bg-background transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <div className={`${couleur.dot} px-4 py-5`}>
                  <span className="block truncate text-lg font-semibold text-white">{c.matiere}</span>
                </div>
                <div className="px-4 py-3 text-sm text-muted-foreground truncate" title={profs.join(", ")}>
                  {profs.length ? profs.join(", ") : "—"}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
