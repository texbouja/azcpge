"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { LmsCahier } from "@/components/lms/lms-cahier";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";

/**
 * **Le cahier de textes du professeur** (chantier 0.25.2) — son écran à lui,
 * dans *Mes cours*, et non plus un onglet de chaque cours : le cahier
 * s'écrit après chaque séance, les publications de loin en loin. Un cours à
 * la fois, choisi en tête ; le dernier choisi se retrouve.
 *
 * `?classe=…&matiere=…&seance=…` : une tâche de *Mes tâches* vise ce cours
 * et l'entrée de cette séance.
 */
export interface CoursDuCahier {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
}

const MEMOIRE = "azcpge.lms.cahier.cours";
const cle = (c: Pick<CoursDuCahier, "classeId" | "matiereId">) => `${c.classeId}|${c.matiereId}`;

export function LmsCahierDuProfesseur({ titre, cours }: { titre: string; cours: CoursDuCahier[] }) {
  const t = useTranslations("lms");
  const depuis = useDepuisLaListe();
  const [classeDemandee, matiereDemandee] = [depuis.parametre("classe"), depuis.parametre("matiere")];
  const [choisi, setChoisi] = useState<string | null>(null);

  // La demande d'une tâche d'abord, puis le dernier choisi, puis le premier.
  useEffect(() => {
    const demande = classeDemandee && matiereDemandee ? `${classeDemandee}|${matiereDemandee}` : null;
    let retenu: string | null = null;
    try {
      retenu = localStorage.getItem(MEMOIRE);
    } catch {
      /* préférence de confort : sans stockage, le premier cours */
    }
    const connu = (k: string | null) => (k && cours.some((c) => cle(c) === k) ? k : null);
    setChoisi(connu(demande) ?? connu(retenu) ?? (cours[0] ? cle(cours[0]) : null));
  }, [classeDemandee, matiereDemandee, cours]);

  useEffect(() => {
    if (!choisi) return;
    try {
      localStorage.setItem(MEMOIRE, choisi);
    } catch {
      /* préférence de confort */
    }
  }, [choisi]);

  const courant = cours.find((c) => cle(c) === choisi);

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        {cours.length > 1 ? (
          <select
            value={choisi ?? ""}
            onChange={(e) => setChoisi(e.target.value)}
            aria-label={t("programme_cours")}
            className="md:ms-auto rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            {cours.map((c) => (
              <option key={cle(c)} value={cle(c)}>
                {c.classe} · {c.matiere}
              </option>
            ))}
          </select>
        ) : (
          courant && (
            <span className="md:ms-auto text-sm font-medium">
              {courant.classe} · {courant.matiere}
            </span>
          )
        )}
      </div>
      {courant && <LmsCahier key={cle(courant)} classeId={courant.classeId} matiereId={courant.matiereId} />}
    </div>
  );
}
