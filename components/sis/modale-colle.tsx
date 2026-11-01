"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { jourDecale } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

/**
 * **Une colle, corrigée dans l'emploi du temps** (chantier 0.03.9, lot 3) —
 * comme une séance de règle : jour, heure, salle, colleur, sur la semaine de
 * la séance ou une période ; *Pas de colle* ; *Rétablir*. Le colloscope la
 * reprogramme, semaine par semaine : *Colloscope* et *Mes colles* la voient.
 *
 * *Remplacer* : pas de colle sur la période, puis la fenêtre de la règle,
 * remplie — une autre activité prend le créneau (lot 4).
 */
export interface SeanceDeColle {
  id: string;
  debut: string;
  fin: string;
}

/** Ce que *Remplacer* passe à la fenêtre de la règle. */
export interface CreneauLibere {
  du: string;
  au: string;
  /** 1 = lundi. */
  jour: number;
  heureDebut: string;
  heureFin: string;
}

interface Lue {
  jour: number;
  debut: string;
  salle: string | null;
  colleurId: string | null;
  colleurs: Array<{ id: string; nom: string }>;
}

type Issue = "faite" | "passee" | "servie" | "pas_de_colle";

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi"];

export function ModaleColle({ seance, titre, onFerme, onFait }: { seance: SeanceDeColle; titre: string; onFerme: () => void; onFait: (libere?: CreneauLibere) => void }) {
  const t = useTranslations("sis");
  const { dialogProps, confirm } = useConfirmDialog();
  const [lue, setLue] = useState<Lue | null>(null);
  const [jour, setJour] = useState(1);
  const [debut, setDebut] = useState("");
  const [salle, setSalle] = useState("");
  const [colleurId, setColleurId] = useState("");
  const semaine = lundiDe(seance.debut.slice(0, 10));
  const [du, setDu] = useState(semaine);
  const [au, setAu] = useState(jourDecale(semaine, 6));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  /** Les semaines laissées telles quelles : passées, ou déjà tenues. */
  const [laissees, setLaissees] = useState<{ passee: number; servie: number } | null>(null);

  useEffect(() => {
    void apiFetch(`/api/sis/edt/colle?seance=${encodeURIComponent(seance.id)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return setErreur("indisponible");
        const l = (await r.json()) as Lue;
        setLue(l);
        setJour(l.jour);
        setDebut(l.debut);
        setSalle(l.salle ?? "");
        setColleurId(l.colleurId ?? "");
      })
      .catch(() => setErreur("indisponible"));
  }, [seance.id]);

  /** Ce que *Fermer* passe ensuite, quand des semaines restées telles quelles se disent d'abord. */
  const [libereEnAttente, setLibereEnAttente] = useState<CreneauLibere | undefined>(undefined);

  /** Le geste : la reprogrammation de chaque semaine de la période ; rend les semaines laissées, ou nul s'il n'a pas pris. */
  const reprogrammer = async (corps: Record<string, unknown> | null): Promise<{ passee: number; servie: number } | null> => {
    setEnCours(true);
    setErreur(null);
    try {
      const r = corps
        ? await apiFetch("/api/sis/edt/colle", {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({ seance: seance.id, du, au, ...corps }),
          })
        : await apiFetch(`/api/sis/edt/colle?seance=${encodeURIComponent(seance.id)}&du=${du}&au=${au}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
      const c = (await r.json().catch(() => ({}))) as { error?: string; semaines?: Array<{ issue: Issue }> };
      if (!r.ok) {
        setErreur(c.error ?? "indisponible");
        return null;
      }
      const issues = c.semaines ?? [];
      if (!issues.some((s) => s.issue === "faite")) {
        setErreur(issues.some((s) => s.issue === "servie") ? "colle_servie" : issues.some((s) => s.issue === "passee") ? "colle_passee" : "pas_de_colle");
        return null;
      }
      return { passee: issues.filter((s) => s.issue === "passee").length, servie: issues.filter((s) => s.issue === "servie").length };
    } catch {
      setErreur("indisponible");
      return null;
    } finally {
      setEnCours(false);
    }
  };

  /** Fini : fermer — sauf si des semaines sont restées telles quelles, qui se disent d'abord. */
  const fini = (bilan: { passee: number; servie: number } | null, libere?: CreneauLibere) => {
    if (!bilan) return;
    if (!bilan.passee && !bilan.servie) return onFait(libere);
    setLaissees(bilan);
    setLibereEnAttente(libere);
  };

  const deplacer = async () => fini(await reprogrammer({ jour, debut, salle, colleurId }));
  const supprimer = async (remplacer: boolean) => {
    const titreDuGeste = t(remplacer ? "colle_remplacer" : "colloscope_pas_de_colle");
    if (!(await confirm({ title: titreDuGeste, message: `${titre} · ${du} → ${au}`, confirmText: titreDuGeste, variant: "destructive" }))) return;
    const heure = (m: string) => m.slice(11, 16);
    fini(await reprogrammer({ annulee: true }), remplacer ? { du, au, jour: lue?.jour ?? jour, heureDebut: heure(seance.debut), heureFin: heure(seance.fin) } : undefined);
  };
  const retablir = async () => fini(await reprogrammer(null));

  const champ = "w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm";
  const cleErreur = erreur ? `erreur_${erreur}` : null;

  return (
    <Superposition>
      <ConfirmDialog {...dialogProps} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void deplacer();
        }}
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("colle_corriger")}</h2>
          <p className="truncate text-xs text-muted-foreground">{titre}</p>
        </header>
        <div className="space-y-3 px-4 py-4">
          {!lue ? (
            !erreur && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_jour")}</span>
                  <select value={jour} onChange={(e) => setJour(Number(e.target.value))} className={champ}>
                    {JOURS.map((cle, i) => (
                      <option key={cle} value={i + 1}>
                        {t(cle)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_heure")}</span>
                  <input type="time" value={debut} onChange={(e) => setDebut(e.target.value)} required className={champ} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_salle")}</span>
                  <input value={salle} onChange={(e) => setSalle(e.target.value)} maxLength={60} className={champ} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_colleur")}</span>
                  <select value={colleurId} onChange={(e) => setColleurId(e.target.value)} className={champ}>
                    <option value="">—</option>
                    {lue.colleurs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3" title={t("regle_periode_aide")}>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_du")}</span>
                  <input type="date" value={du} onChange={(e) => setDu(e.target.value)} required className={champ} />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_au")}</span>
                  <input type="date" value={au} min={du} onChange={(e) => setAu(e.target.value)} required className={champ} />
                </label>
              </div>
            </>
          )}
          {laissees && (
            <p className="text-sm">
              {t("colle_laissees", { passees: laissees.passee, servies: laissees.servie })}
            </p>
          )}
          {cleErreur && <p role="alert" className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {laissees ? (
            <button type="button" onClick={() => onFait(libereEnAttente)} className="ms-auto rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
              {t("fermer")}
            </button>
          ) : (
            <>
              <button type="button" onClick={() => void supprimer(false)} disabled={enCours || !lue} className="rounded-md px-2.5 py-1.5 text-sm text-destructive hover:bg-muted disabled:opacity-50">
                {t("colloscope_pas_de_colle")}
              </button>
              <button type="button" onClick={() => void supprimer(true)} disabled={enCours || !lue} title={t("colle_remplacer_aide")} className="rounded-md px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
                {t("colle_remplacer")}
              </button>
              <button type="button" onClick={() => void retablir()} disabled={enCours || !lue} title={t("colle_retablir_aide")} className="rounded-md px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
                {t("colle_retablir")}
              </button>
              <button type="button" onClick={onFerme} className="ms-auto rounded-md px-3 py-1.5 text-sm hover:bg-muted">
                {t("annuler")}
              </button>
              <button type="submit" disabled={enCours || !lue || !debut} className={cn("inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50")}>
                {enCours && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("enregistrer")}
              </button>
            </>
          )}
        </footer>
      </form>
    </Superposition>
  );
}
