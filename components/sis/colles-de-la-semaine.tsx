"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { rangDuJour } from "@/lib/sis/recurrence";
import { ProgrammeLu, type ProgrammeDeColle } from "@/components/lms/lms-programme-de-colle";

/**
 * **Les colles d'un élève, une semaine** (chantier 0.22.2, lot 1) — la liste
 * que le SIS montre dans *Colles*, et que *Mes colles* du LMS recopie à
 * l'affichage. Les heures sont murales : elles se lisent telles qu'écrites.
 */
export interface ColleDeLEleve {
  id: string;
  nature: string;
  debut: string;
  fin: string;
  matiere: string | null;
  salle: string | null;
  colleur: string | null;
  groupe: string | null;
  programme: ProgrammeDeColle | null;
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const jourDe = (mural: string) => mural.slice(0, 10);
const heure = (mural: string) => mural.slice(11, 16);
const jj_mm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

/** `pied` : ce que le module ajoute sous chaque colle — le fil, au LMS. */
export function CollesDeLaSemaine({ colles, vide, pied }: { colles: ColleDeLEleve[]; vide: string; pied?: (c: ColleDeLEleve) => ReactNode }) {
  const t = useTranslations("sis");
  if (colles.length === 0) return <p className="text-sm text-muted-foreground">{vide}</p>;
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      {colles.map((c) => (
        <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-3 py-2 text-sm">
          <span className="w-28 shrink-0 font-medium">{`${t(JOURS[rangDuJour(jourDe(c.debut))])} ${jj_mm(jourDe(c.debut))}`}</span>
          <span className="tabular-nums">{heure(c.debut)}–{heure(c.fin)}</span>
          {c.matiere && <span className="font-medium">{c.matiere}</span>}
          {c.colleur && <span className="text-muted-foreground">{c.colleur}</span>}
          {c.salle && <span className="text-muted-foreground">{c.salle}</span>}
          {c.groupe && <span className="text-muted-foreground">{c.groupe}</span>}
          {c.nature === "simulation" && <span className="text-xs text-muted-foreground">{t("mes_colles_simulation")}</span>}
          {c.programme && <ProgrammeLu programme={c.programme} className="basis-full pt-1 text-muted-foreground" />}
          {pied?.(c)}
        </li>
      ))}
    </ul>
  );
}
