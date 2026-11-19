"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Definition } from "@/lib/formulaires/questions";
import { definitionDeLaPeriode, heuresDeLaPeriode, joursDeLaPeriode, periodeSuivante, titreDeLaPeriode } from "@/lib/formulaires/periode";

/** Les jours de la semaine, du lundi au dimanche (0 : dimanche). */
const SEMAINE = [1, 2, 3, 4, 5, 6, 0] as const;

export interface FormulaireDeLaPeriode {
  titre: string;
  definition: Definition;
  ouvreLe: string | null;
  fermeLe: string | null;
}

/**
 * **Un formulaire pour une période** (Sadik, 19 nov. 2026) — à la place de
 * *Dupliquer* pour la restauration : on choisit les jours, le reste se
 * calcule à partir du formulaire ouvert, le modèle (ses repas, son public,
 * ses réglages). La semaine suivante est proposée.
 */
export function NouvellePeriode({ modele, reglages, onCreer, onFermer }: { modele: Definition; reglages: { ouvreLe: string | null; fermeLe: string | null }; onCreer: (f: FormulaireDeLaPeriode) => Promise<boolean>; onFermer: () => void }) {
  const t = useTranslations("formulaires");
  const id = useId();
  const proposee = useMemo(() => periodeSuivante(modele, reglages), [modele, reglages]);
  const [du, setDu] = useState(proposee?.du ?? "");
  const [au, setAu] = useState(proposee?.au ?? "");
  const [jours, setJours] = useState<number[]>(proposee?.jours ?? [1, 2, 3, 4, 5, 6]);
  const [ouvreLe, setOuvreLe] = useState(proposee?.ouvreLe ?? "");
  const [fermeLe, setFermeLe] = useState(proposee?.fermeLe ?? "");
  const [titreSaisi, setTitreSaisi] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const dialogue = useFocusTrap({ isActive: true, onEscape: onFermer, restoreFocus: true });

  const liste = useMemo(() => (du && au ? joursDeLaPeriode(du, au, jours) : []), [du, au, jours]);
  const titre = titreSaisi ?? (liste.length ? titreDeLaPeriode(liste[0], liste[liste.length - 1]) : "");

  // Le premier jour change : l'ouverture et la fermeture le suivent, comme dans le modèle.
  const changerDu = (v: string) => {
    setDu(v);
    if (au && v > au) setAu(v);
    const h = heuresDeLaPeriode(modele, reglages, v);
    if (h.ouvreLe) setOuvreLe(h.ouvreLe);
    if (h.fermeLe) setFermeLe(h.fermeLe);
  };

  useEffect(() => {
    const dehors = (e: MouseEvent) => {
      if (dialogue.current && !dialogue.current.contains(e.target as Node)) onFermer();
    };
    document.addEventListener("mousedown", dehors);
    return () => document.removeEventListener("mousedown", dehors);
  }, [dialogue, onFermer]);

  const creer = async () => {
    setEnCours(true);
    const ok = await onCreer({ titre: titre.trim(), definition: definitionDeLaPeriode(liste, modele), ouvreLe: ouvreLe || null, fermeLe: fermeLe || null });
    setEnCours(false);
    if (ok) onFermer();
  };

  const champ = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm";
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
      <div ref={dialogue} role="dialog" aria-modal="true" aria-labelledby={`${id}-titre`} className="w-full max-w-md space-y-4 rounded-lg border border-border bg-background p-5 shadow-xl">
        <h2 id={`${id}-titre`} className="text-base font-semibold">{t("nouvelle_periode")}</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-0.5">
            <span className="block text-xs text-muted-foreground">{t("periode_du")}</span>
            <input type="date" value={du} onChange={(e) => changerDu(e.target.value)} className={champ} />
          </label>
          <label className="space-y-0.5">
            <span className="block text-xs text-muted-foreground">{t("periode_au")}</span>
            <input type="date" value={au} min={du || undefined} onChange={(e) => setAu(e.target.value)} className={champ} />
          </label>
        </div>
        <div role="group" aria-label={t("periode_jours")} className="flex flex-wrap gap-1">
          {SEMAINE.map((j) => {
            const pris = jours.includes(j);
            return (
              <button key={j} type="button" aria-pressed={pris} onClick={() => setJours(pris ? jours.filter((x) => x !== j) : [...jours, j])} className={cn("h-8 min-w-10 rounded-md border px-2 text-sm", pris ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-muted")}>
                {t(`jour_court_${j}`)}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-0.5">
            <span className="block text-xs text-muted-foreground">{t("ouvre_le")}</span>
            <input type="datetime-local" value={ouvreLe} onChange={(e) => setOuvreLe(e.target.value)} className={champ} />
          </label>
          <label className="space-y-0.5">
            <span className="block text-xs text-muted-foreground">{t("ferme_le")}</span>
            <input type="datetime-local" value={fermeLe} onChange={(e) => setFermeLe(e.target.value)} className={champ} />
          </label>
        </div>
        <label className="block space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("titre")}</span>
          <input value={titre} onChange={(e) => setTitreSaisi(e.target.value)} maxLength={200} className={champ} />
        </label>
        <p className="text-xs tabular-nums text-muted-foreground">{t("periode_n_jours", { n: liste.length })}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onFermer}>{t("periode_renoncer")}</Button>
          <Button onClick={() => void creer()} disabled={enCours || !liste.length || !titre.trim()}>
            {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("periode_creer")}
          </Button>
        </div>
      </div>
    </div>
  );
}
