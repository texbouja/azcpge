"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { NATURES_DE_PERIODE } from "@/lib/sis/natures";

/**
 * **La saisie d'une période de l'année.**
 *
 * Une période a une durée et pas de récurrence : un trimestre, des vacances,
 * un concours blanc sur trois jours. Elle naît **planifiée** — une période qui
 * descendrait en naissant retirerait à la scolarité le temps de se relire.
 */

export interface PeriodeExistante {
  id: string;
  annee: string;
  libelle: string;
  type: string;
  debutLe: string;
  finLe: string;
  heureDebut: string;
  heureFin: string;
  etat: string;
  classeIds?: string[];
}

export interface ModalePeriodeProps {
  periode?: PeriodeExistante | null;
  onFerme: () => void;
  onPosee: () => void;
}

export function ModalePeriode({ periode = null, onFerme, onPosee }: ModalePeriodeProps) {
  const t = useTranslations("sis");
  const [classes, setClasses] = useState<Array<{ id: string; nom: string; annee: string }>>([]);
  const [libelle, setLibelle] = useState(periode?.libelle ?? "");
  const [type, setType] = useState(periode?.type ?? "vacance");
  const [debutLe, setDebutLe] = useState(periode?.debutLe ?? "");
  const [finLe, setFinLe] = useState(periode?.finLe ?? "");
  const [heureDebut, setHeureDebut] = useState(periode?.heureDebut ?? "08:00");
  const [heureFin, setHeureFin] = useState(periode?.heureFin ?? "18:00");
  const [choisies, setChoisies] = useState<Set<string>>(new Set(periode?.classeIds ?? []));
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const r = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;
      const c = (await r.json()) as { classes: Array<{ id: string; nom: string; annee: string }> };
      setClasses(c.classes ?? []);
    })();

  }, []);

  const champ = (nom: string) =>
    cn(
      "w-full rounded-md border bg-background px-3 py-2 text-sm",
      champsFautifs.includes(nom) ? "border-red-500" : "border-border"
    );

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    const corps = {
      libelle,
      type,
      debutLe,
      finLe,
      heureDebut,
      heureFin,
      annee: periode?.annee ?? classes[0]?.annee,
      // Un trimestre encadre tout le centre : ses classes ne se choisissent
      // pas, elles sont toutes.
      // **La face métier n'est pas ici.** Un événement est une durée et des
      // classes ; ce qui fait de lui un devoir — sa matière, son poids — vit
      // dans l'acte de publication, qui l'exige et le refuse bruyamment.
      classeIds: type === "trimestre" ? classes.map((c) => c.id) : [...choisies],
    };

    try {
      const r = await apiFetch(periode ? `/api/sis/periodes/${periode.id}` : "/api/sis/periodes", {
        method: periode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      });

      if (r.ok) {
        onPosee();
        return;
      }

      const c = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(c.error ?? "indisponible");
      setChampsFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={envoyer}
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{periode ? t("periode_corriger") : t("periode_poser")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_libelle")}</span>
            <input value={libelle} onChange={(e) => setLibelle(e.target.value)} className={champ("libelle")} />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_type_periode")}</span>
            <select value={type} onChange={(e) => setType(e.target.value)} className={champ("type")}>
              {NATURES_DE_PERIODE.map((v) => (
                <option key={v} value={v}>{t(`periode_${v}`)}</option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_du")}</span>
              <input type="date" value={debutLe} onChange={(e) => setDebutLe(e.target.value)} className={champ("debutLe")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_au")}</span>
              <input type="date" value={finLe} onChange={(e) => setFinLe(e.target.value)} className={champ("finLe")} />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_heure_debut")}</span>
              <input type="time" value={heureDebut} onChange={(e) => setHeureDebut(e.target.value)} className={champ("heureDebut")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_heure_fin")}</span>
              <input type="time" value={heureFin} onChange={(e) => setHeureFin(e.target.value)} className={champ("heureFin")} />
            </label>
          </div>

          {/* **Un trimestre vaut pour toutes les classes** : le demander
              serait proposer un choix qui n'en est pas un. */}
          {type === "trimestre" ? (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t("trimestre_encadre")}
            </p>
          ) : (
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("champ_classes_concernees")}</legend>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {classes.map((c) => (
                <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={choisies.has(c.id)}
                    onChange={() =>
                      setChoisies((avant) => {
                        const apres = new Set(avant);
                        if (apres.has(c.id)) apres.delete(c.id);
                        else apres.add(c.id);
                        return apres;
                      })
                    }
                  />
                  {c.nom}
                </label>
              ))}
            </div>
          </fieldset>
          )}

          {periode?.etat === "integree" && (
            <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {t("periode_corriger_avertit")}
            </p>
          )}

          {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </form>
    </div>
  );
}
