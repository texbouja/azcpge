"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { KEYWORD_PALETTE } from "@/stores/settings-store";
import { hrefDuCours } from "@/lib/lms/barre";
import { jourMuralEnMots } from "@/lib/lms/affichage";
import { DisqueCategorie } from "@/components/lms/lms-categorie";
import type { DonneesCours } from "@/components/lms/types";

/**
 * **L'écran d'une classe, pour la direction** (Sadik, 28 sept.) — une carte
 * par matière, comme les classes de Google Classroom : en tête, la matière en
 * grand et qui l'enseigne, sur la couleur de la matière ; au corps, la
 * dernière publication du cours. La carte mène au cours.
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
  const locale = useLocale();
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
          const derniere = donnees.dernieres?.[`${c.classeId}|${c.matiereId}`];
          const cahier = donnees.cahiers?.[`${c.classeId}|${c.matiereId}`];
          const categorie = derniere && donnees.categories.find((k) => k.id === derniere.categorieId);
          return (
            <li key={c.matiereId}>
              <Link
                href={hrefDuCours(c)}
                className={cn(
                  "block overflow-hidden border border-border bg-background transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary",
                  cahier ? "rounded-t-lg" : "rounded-lg"
                )}
              >
                <div className={`${couleur.dot} px-4 pt-4 pb-3`}>
                  <span className="block truncate text-3xl font-semibold leading-tight text-white">{c.matiere}</span>
                  <span className="mt-1 block truncate text-sm text-white/90" title={profs.join(", ")}>
                    {profs.join(", ")}
                  </span>
                </div>
                <div className="min-h-[4.5rem] px-4 py-3 text-sm">
                  {derniere ? (
                    <>
                      <span className="flex items-start gap-2">
                        {categorie && <DisqueCategorie categorie={categorie} petit />}
                        <span className="line-clamp-2 font-medium text-foreground">{derniere.titre}</span>
                      </span>
                      <span className="mt-1 block text-xs tabular-nums text-muted-foreground">
                        {jourMuralEnMots(derniere.publieeLeMurale, locale)}
                      </span>
                    </>
                  ) : (
                    <span className="text-muted-foreground">{t("carte_sans_publication")}</span>
                  )}
                </div>
              </Link>
              {/* **Le cahier de textes** (0.25) : ses trous, en donnée ; le lien ouvre sa frise. */}
              {cahier && (
                <Link href={`${hrefDuCours(c)}?vue=cahier`} className="-mt-px flex items-center gap-3 rounded-b-lg border border-t-0 border-border px-4 py-2 text-xs tabular-nums text-muted-foreground hover:bg-muted/50">
                  <span className="font-medium text-foreground">{t("cahier")}</span>
                  <span>{t("cahier_seances", { n: cahier.passees })}</span>
                  <span className={cn(cahier.sansEntree > 0 && "font-medium text-destructive")}>{t("cahier_sans_entree", { n: cahier.sansEntree })}</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
