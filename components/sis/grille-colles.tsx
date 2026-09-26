"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { maximumLu, totalDesMaxima } from "@/lib/sis/grille-colles";
import { cn } from "@/lib/utils";
import { SettingsSection } from "@/components/settings/settings-section";

/**
 * **La grille des colles** (chantier 0.22, lot 2) — une section des
 * Réglages › SIS, à côté des barèmes : une décision de l'année.
 *
 * Une carte par matière : ses rubriques et leur maximum. La note d'une colle
 * est la somme des rubriques ; le total des maxima se montre comme une
 * donnée. Une matière s'enregistre en entier, d'un geste : ses rubriques
 * n'ont de sens qu'ensemble.
 */
interface Rubrique {
  id?: string;
  libelle: string;
  maximum: string;
}

interface Matiere {
  id: string;
  nom: string;
  nomCourt: string | null;
}

interface Etat {
  annee: string;
  matieres: Matiere[];
  grille: { matiereId: string; rubriques: Rubrique[] }[];
  peutEcrire: boolean;
}

export function GrilleColles() {
  const t = useTranslations("sis");
  const tr = useTranslations("settings.sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Sans droit sur la grille, la section ne se montre pas du tout.
  const [ferme, setFerme] = useState(false);
  /** Les matières en cours d'édition, rubriques telles que saisies. */
  const [brouillons, setBrouillons] = useState<Record<string, Rubrique[]>>({});
  const [ajout, setAjout] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/grille-colles", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        if (r.status === 404) setFerme(true);
        else setErreur(c.error ?? "indisponible");
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const enregistrer = useCallback(
    async (matiereId: string, rubriques: Rubrique[]) => {
      setEnCours(matiereId);

      try {
        const r = await apiFetch("/api/sis/grille-colles", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ matiereId, rubriques }),
        });

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(c.error ?? "indisponible");
          return;
        }

        setErreur(null);
        setBrouillons(({ [matiereId]: _, ...reste }) => reste);
        await charger();
      } catch {
        setErreur("indisponible");
      } finally {
        setEnCours(null);
      }
    },
    [charger]
  );

  if (ferme) return null;

  if (!etat) {
    return (
      <SettingsSection title={tr("grille_colles_title")}>
        {erreur ? (
          <p role="alert" className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        )}
      </SettingsSection>
    );
  }

  const posees = new Map(etat.grille.map((g) => [g.matiereId, g.rubriques]));
  // Les matières montrées : celles qui ont une grille, et celles qu'on est en
  // train d'ajouter — dans l'ordre des matières du centre.
  const montrees = etat.matieres.filter((m) => posees.has(m.id) || brouillons[m.id]);
  const absentes = etat.matieres.filter((m) => !posees.has(m.id) && !brouillons[m.id]);

  return (
    <SettingsSection title={tr("grille_colles_title")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs tabular-nums text-muted-foreground">{etat.annee}</span>

        {etat.peutEcrire && absentes.length > 0 && (
          <div className="flex items-center gap-2 ms-auto">
            <select
              value={ajout}
              onChange={(e) => setAjout(e.target.value)}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs"
            >
              <option value="">{t("grille_colles_matiere")}</option>
              {absentes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nom}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                if (!ajout) return;
                setBrouillons((b) => ({ ...b, [ajout]: [{ libelle: "", maximum: "" }] }));
                setAjout("");
              }}
              disabled={!ajout}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("grille_colles_ajouter_matiere")}
            </button>
          </div>
        )}
      </div>

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      {montrees.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("grille_colles_aucune")}</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {montrees.map((m) => (
            <CarteMatiere
              key={m.id}
              matiere={m}
              posees={posees.get(m.id) ?? []}
              brouillon={brouillons[m.id]}
              peutEcrire={etat.peutEcrire}
              enCours={enCours === m.id}
              onEdite={(rubriques) => setBrouillons((b) => ({ ...b, [m.id]: rubriques }))}
              onAnnule={() => setBrouillons(({ [m.id]: _, ...reste }) => reste)}
              onEnregistre={(rubriques) => enregistrer(m.id, rubriques)}
            />
          ))}
        </ul>
      )}
    </SettingsSection>
  );
}

function CarteMatiere({
  matiere,
  posees,
  brouillon,
  peutEcrire,
  enCours,
  onEdite,
  onAnnule,
  onEnregistre,
}: {
  matiere: Matiere;
  posees: Rubrique[];
  brouillon: Rubrique[] | undefined;
  peutEcrire: boolean;
  enCours: boolean;
  onEdite: (rubriques: Rubrique[]) => void;
  onAnnule: () => void;
  onEnregistre: (rubriques: Rubrique[]) => void;
}) {
  const t = useTranslations("sis");
  const rubriques = brouillon ?? posees;
  const total = totalDesMaxima(
    rubriques.flatMap((r) => {
      const maximum = maximumLu(r.maximum);
      return maximum ? [{ maximum }] : [];
    })
  );

  const changer = (i: number, champ: "libelle" | "maximum", valeur: string) =>
    onEdite(rubriques.map((r, j) => (j === i ? { ...r, [champ]: valeur } : r)));

  const champ = "min-w-0 rounded-md border border-border bg-background px-2 py-1 text-sm";

  return (
    <li className="rounded-md border border-border">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <span className="font-medium truncate">{matiere.nom}</span>
        <span className="ms-auto text-sm tabular-nums text-muted-foreground" title={t("grille_colles_total_aide")}>
          /{total.toLocaleString("fr-FR")}
        </span>
      </div>

      <ul className="space-y-1.5 px-3 py-2">
        {rubriques.map((r, i) => (
          <li key={r.id ?? `nouvelle-${i}`} className="flex items-center gap-2 text-sm">
            {peutEcrire ? (
              <>
                <input
                  value={r.libelle}
                  onChange={(e) => changer(i, "libelle", e.target.value)}
                  placeholder={t("grille_colles_rubrique")}
                  className={cn(champ, "flex-1")}
                />
                <input
                  value={r.maximum}
                  inputMode="decimal"
                  onChange={(e) => changer(i, "maximum", e.target.value)}
                  placeholder={t("grille_colles_maximum")}
                  title={t("grille_colles_maximum")}
                  className={cn(champ, "w-16 text-center tabular-nums")}
                />
                <button
                  onClick={() => onEdite(rubriques.filter((_, j) => j !== i))}
                  title={t("grille_colles_retirer_rubrique")}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 min-w-0">{r.libelle}</span>
                <span className="tabular-nums text-muted-foreground">{Number(r.maximum).toLocaleString("fr-FR")}</span>
              </>
            )}
          </li>
        ))}
      </ul>

      {peutEcrire && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2">
          <button
            onClick={() => onEdite([...rubriques, { libelle: "", maximum: "" }])}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
          >
            <Plus className="w-3.5 h-3.5" />
            {t("grille_colles_ajouter_rubrique")}
          </button>

          {brouillon && (
            <div className="ms-auto flex items-center gap-2">
              <button onClick={onAnnule} className="rounded-md px-3 py-1 text-xs hover:bg-muted">
                {t("annuler")}
              </button>
              <button
                onClick={() => onEnregistre(brouillon)}
                disabled={enCours}
                className="rounded-md bg-primary px-3 py-1 text-xs text-primary-foreground disabled:opacity-40"
              >
                {t("enregistrer")}
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
