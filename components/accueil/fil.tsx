"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, ClipboardCheck, GraduationCap, ListTodo, Mail, Megaphone, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * **Le fil de l'accueil** (chantier 0.08, lot 3) — des cartes : qui, quoi,
 * quand, et le lien vers la chose. Le fil mène, il ne refait aucun écran
 * (Sadik, 2 nov.). En tête, ce qui tombe aujourd'hui : les tâches dues, les
 * colles du jour ; dessous, ce qui est arrivé dans la semaine.
 *
 * Les heures sont murales, celles du centre, telles que le serveur les a
 * données : l'écran ne les convertit pas.
 */
export type GenreDuFil = "publication" | "annonce" | "tache" | "colle" | "note" | "courrier";

export interface CarteDuFil {
  cle: string;
  genre: GenreDuFil;
  /** Heure murale du centre, `AAAA-MM-JJTHH:MM`. */
  quand: string;
  titre: string;
  /** Qui l'a faite, un mot qui situe : une ligne de données. */
  details: string[];
  lien: string;
  /** Une puce : « En retard ». */
  marque?: string | null;
}

const ICONES: Record<GenreDuFil, LucideIcon> = {
  publication: BookOpen,
  annonce: Megaphone,
  tache: ListTodo,
  colle: ClipboardCheck,
  note: GraduationCap,
  courrier: Mail,
};

const COULEURS: Record<GenreDuFil, string> = {
  publication: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  annonce: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  tache: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
  colle: "bg-violet-500/15 text-violet-600 dark:text-violet-400",
  note: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  courrier: "bg-sky-500/15 text-sky-600 dark:text-sky-400",
};

/**
 * `14:05` aujourd'hui, `hier 14:05`, sinon `03/11 14:05` ; un jour sans
 * heure (`AAAA-MM-JJ`) se dit sans elle. Calculé sur les chaînes murales :
 * aucun fuseau n'entre ici. Pur.
 */
export function quandLisible(quand: string, maintenant: string, mots: { aujourdhui: string; hier: string }): string {
  const jour = quand.slice(0, 10);
  const heure = quand.slice(11, 16);
  const aujourdhui = maintenant.slice(0, 10);
  const veille = new Date(`${aujourdhui}T12:00:00Z`);
  veille.setUTCDate(veille.getUTCDate() - 1);
  const libelle = jour === aujourdhui ? (heure ? "" : mots.aujourdhui) : jour === veille.toISOString().slice(0, 10) ? mots.hier : `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;
  return [libelle, heure].filter(Boolean).join(" ");
}

function Carte({ carte, maintenant }: { carte: CarteDuFil; maintenant: string }) {
  const t = useTranslations("accueil");
  const Icone = ICONES[carte.genre];
  return (
    <li>
      <Link href={carte.lien as never} className="flex items-start gap-3 rounded-lg border border-border bg-background px-3 py-3 transition-colors hover:bg-muted/50">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", COULEURS[carte.genre])}>
          <Icone className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0 flex-1 space-y-0.5">
          <span className="flex items-start gap-2">
            <span className="min-w-0 flex-1 break-words text-sm font-medium">{carte.titre}</span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{quandLisible(carte.quand, maintenant, { aujourdhui: t("aujourdhui"), hier: t("hier") })}</span>
          </span>
          {(carte.details.length > 0 || carte.marque) && (
            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
              {carte.marque && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-medium text-rose-600 dark:text-rose-400">{carte.marque}</span>}
              {carte.details.map((d, i) => (
                <span key={i} className="truncate">
                  {d}
                </span>
              ))}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}

export function Fil({ aujourdhui, semaine, maintenant, precedente }: { aujourdhui: CarteDuFil[]; semaine: CarteDuFil[]; maintenant: string; precedente?: string | null }) {
  const t = useTranslations("accueil");
  // **La dernière visite** (lot 5) : un trait daté, là où commence ce qui était déjà là.
  const vues = precedente ? semaine.findIndex((c) => c.quand.slice(0, 16) <= precedente) : -1;
  const trait = vues > 0 ? vues : -1;
  const mots = { aujourdhui: t("aujourdhui"), hier: t("hier") };
  return (
    <div className="space-y-5">
      {aujourdhui.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("aujourdhui")}</h2>
          <ul className="space-y-2">
            {aujourdhui.map((c) => (
              <Carte key={c.cle} carte={c} maintenant={maintenant} />
            ))}
          </ul>
        </section>
      )}
      {semaine.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("recemment")}</h2>
          <ul className="space-y-2">
            {semaine.map((c, i) => (
              <Fragment key={c.cle}>
                {i === trait && precedente && (
                  <li aria-hidden className="flex items-center gap-2 py-1 text-[11px] tabular-nums text-muted-foreground">
                    <span className="h-px flex-1 bg-border" />
                    {quandLisible(precedente, maintenant, mots)}
                    <span className="h-px flex-1 bg-border" />
                  </li>
                )}
                <Carte carte={c} maintenant={maintenant} />
              </Fragment>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
