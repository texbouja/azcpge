"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useApercuDuTemps } from "@/components/sis/apercu-du-temps";
import { Superposition } from "@/components/sis/superposition";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { cn } from "@/lib/utils";

const JOURS = [
  "jour_lundi",
  "jour_mardi",
  "jour_mercredi",
  "jour_jeudi",
  "jour_vendredi",
  "jour_samedi",
  "jour_dimanche",
];

export interface ColleAReprogrammer {
  creneauId: string;
  lundi: string;
  jour: string;
  debut: string;
  matiere: string;
  matiereId: string;
  groupeColle: string;
  colleurId: string | null;
  colleur: string | null;
  salle: string | null;
  etat: "a_lieu" | "en_vacances" | "remplacee" | "annulee";
  reprogrammee: boolean;
}

/**
 * **Reprogrammer une colle pour sa semaine** (chantier 0.03.3, lot C3) —
 * jour, heure, salle, colleur, ou *Pas de colle cette semaine*. L'aperçu dit
 * la semaine que le geste touche ; *Rétablir* rend la colle du colloscope.
 */
export function ModaleReprogrammation({
  classeId,
  nature,
  colle,
  colleurs,
  onFerme,
  onEcrite,
}: {
  classeId: string;
  nature: string;
  colle: ColleAReprogrammer;
  /** Les colleurs de la matière. */
  colleurs: Array<{ id: string; nom: string }>;
  onFerme: () => void;
  onEcrite: (prevenus: number | null) => void;
}) {
  const t = useTranslations("sis");
  const { envoyer, fenetre } = useApercuDuTemps();
  const [annulee, setAnnulee] = useState(colle.etat === "annulee");
  const [jour, setJour] = useState(rangDuJour(colle.jour) + 1);
  const [debut, setDebut] = useState(colle.debut.slice(11, 16));
  const [salle, setSalle] = useState(colle.salle ?? "");
  const [colleurId, setColleurId] = useState(colle.colleurId ?? "");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  // Le colleur en place reste proposé, même s'il ne colle pas la matière ailleurs.
  const proposes =
    colle.colleurId && !colleurs.some((p) => p.id === colle.colleurId)
      ? [{ id: colle.colleurId, nom: colle.colleur ?? "" }, ...colleurs]
      : colleurs;
  const url = `/api/sis/colloscope/${classeId}/semaine?nature=${nature}`;

  const ecrire = async (methode: "PUT" | "DELETE") => {
    setEnCours(true);
    setErreur(null);
    try {
      const r =
        methode === "PUT"
          ? await envoyer(url, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                ...getActiveAccountSlotHeaders(),
              },
              body: JSON.stringify({
                creneauId: colle.creneauId,
                semaine: colle.lundi,
                annulee,
                jour,
                debut,
                salle,
                colleurId,
              }),
            })
          : await envoyer(
              `${url}&creneauId=${colle.creneauId}&semaine=${colle.lundi}`,
              {
                method: "DELETE",
                headers: getActiveAccountSlotHeaders(),
              },
            );
      if (!r) return;
      const c = (await r.json().catch(() => ({}))) as {
        error?: string;
        prevenus?: number | null;
      };
      if (!r.ok) {
        setErreur(c.error ?? "indisponible");
        return;
      }
      onEcrite(c.prevenus ?? null);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const champ =
    "w-full min-w-0 rounded-md border border-border bg-background px-2 py-1.5 text-sm disabled:opacity-60";
  const etiquette = "block space-y-1 text-xs text-muted-foreground";

  return (
    <>
      <Superposition>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ecrire("PUT");
          }}
          className="w-full max-w-md max-h-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg"
        >
          <header className="border-b border-border px-4 py-3">
            <h2
              className="text-base font-semibold"
              title={t("colloscope_reprogrammer_aide")}
            >
              {t("colloscope_reprogrammer")}
            </h2>
            <p className="text-xs tabular-nums text-muted-foreground">
              {colle.matiere} · {colle.groupeColle} · {colle.lundi.slice(8, 10)}
              /{colle.lundi.slice(5, 7)} →{" "}
              {jourDecale(colle.lundi, 6).slice(8, 10)}/
              {jourDecale(colle.lundi, 6).slice(5, 7)}
            </p>
          </header>

          <div className="grid grid-cols-2 gap-3 px-4 py-4">
            <label className="col-span-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={annulee}
                onChange={(e) => setAnnulee(e.target.checked)}
              />
              {t("colloscope_pas_de_colle")}
            </label>
            <label className={etiquette}>
              <span>{t("champ_jour")}</span>
              <select
                value={jour}
                disabled={annulee}
                onChange={(e) => setJour(Number(e.target.value))}
                className={champ}
              >
                {JOURS.map((j, k) => {
                  const date = jourDecale(colle.lundi, k);
                  return (
                    <option key={j} value={k + 1}>
                      {t(j)} {date.slice(8, 10)}/{date.slice(5, 7)}
                    </option>
                  );
                })}
              </select>
            </label>
            <label className={etiquette}>
              <span>{t("champ_heure")}</span>
              <input
                type="time"
                required={!annulee}
                value={debut}
                disabled={annulee}
                onChange={(e) => setDebut(e.target.value)}
                className={champ}
              />
            </label>
            <label className={etiquette}>
              <span>{t("champ_salle")}</span>
              <input
                value={salle}
                maxLength={60}
                disabled={annulee}
                onChange={(e) => setSalle(e.target.value)}
                className={champ}
              />
            </label>
            <label className={etiquette}>
              <span>{t("champ_colleur")}</span>
              <select
                value={colleurId}
                disabled={annulee}
                onChange={(e) => setColleurId(e.target.value)}
                className={champ}
              >
                <option value="">{t("colloscope_a_def")}</option>
                {proposes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nom}
                  </option>
                ))}
              </select>
            </label>
            {erreur && (
              <p className="col-span-2 text-sm text-red-500">
                {t(`erreur_${erreur}`)}
              </p>
            )}
          </div>

          <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
            {colle.reprogrammee && (
              <button
                type="button"
                onClick={() => ecrire("DELETE")}
                disabled={enCours}
                className={cn(
                  "me-auto rounded-md border border-border px-3 py-2 text-sm hover:bg-muted",
                )}
              >
                {t("colloscope_retablir")}
              </button>
            )}
            <button
              type="button"
              onClick={onFerme}
              className="rounded-md px-3 py-2 text-sm hover:bg-muted"
            >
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
      </Superposition>
      {fenetre}
    </>
  );
}
