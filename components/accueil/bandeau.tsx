"use client";

import { useTranslations } from "next-intl";
import { Settings } from "lucide-react";
import { Link } from "@/i18n/navigation";

/**
 * **Le bandeau** (chantier 0.08, lot 2) — la personne, et rien d'autre : la
 * vignette de sa photo (ses initiales tant que les photos ne se gèrent pas),
 * son nom, son statut, ses classes ; et les Paramètres. Les couleurs sont
 * celles du thème du centre, en clair comme en sombre.
 */
export interface PersonneDuBandeau {
  prenom: string | null;
  nom: string;
  titre: string | null;
  statut: string | null;
  classes: string[];
}

const initiales = (p: PersonneDuBandeau) =>
  [p.prenom, p.nom]
    .filter(Boolean)
    .map((m) => (m as string).trim().charAt(0))
    .join("")
    .toUpperCase()
    .slice(0, 2);

export function Bandeau({ personne }: { personne: PersonneDuBandeau }) {
  const t = useTranslations("sis");
  const ts = useTranslations("sidebar");
  const statut = personne.titre ?? (personne.statut && t.has(`statut_${personne.statut}`) ? t(`statut_${personne.statut}`) : null);

  return (
    <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary via-primary/85 to-primary/60 px-4 py-5 text-primary-foreground shadow-sm sm:px-6">
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-primary-foreground/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-16 right-16 h-32 w-32 rounded-full bg-primary-foreground/10" />
      <div className="relative flex items-center gap-4">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-primary-foreground/60 bg-primary-foreground/15 text-xl font-semibold sm:h-20 sm:w-20 sm:text-2xl">
          {initiales(personne)}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <p className="truncate text-lg font-semibold sm:text-2xl">{[personne.prenom, personne.nom].filter(Boolean).join(" ")}</p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
            {statut && <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 font-medium">{statut}</span>}
            {personne.classes.map((c) => (
              <span key={c} className="rounded-full border border-primary-foreground/40 px-2 py-0.5 tabular-nums">
                {c}
              </span>
            ))}
          </div>
        </div>
        <Link
          href="/settings"
          title={ts("settings")}
          aria-label={ts("settings")}
          className="flex h-10 w-10 shrink-0 items-center justify-center self-start rounded-full bg-primary-foreground/15 transition-colors hover:bg-primary-foreground/25"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </div>
    </section>
  );
}
