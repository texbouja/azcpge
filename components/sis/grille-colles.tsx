"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Plus, Star, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { maximumLu, totalDesMaxima } from "@/lib/sis/grille-colles";
import { cn } from "@/lib/utils";
import { SettingsSection } from "@/components/settings/settings-section";

/**
 * **Les grilles des colles** (chantier 0.22, lot 2 ; 0.22.12) — une section
 * des Réglages › SIS, à côté des barèmes : une décision de l'année.
 *
 * Une carte par matière, une grille par type de colle : ses rubriques et
 * leur maximum ; l'une est la grille par défaut. La note d'une colle est la
 * somme des rubriques ; le total des maxima se montre comme une donnée. Une
 * grille s'enregistre en entier, d'un geste : ses rubriques n'ont de sens
 * qu'ensemble. Une grille employée qu'on modifie en devient une nouvelle.
 */
interface Rubrique {
  id?: string;
  libelle: string;
  maximum: string;
}

interface Grille {
  id: string;
  nom: string | null;
  parDefaut: boolean;
  employee: boolean;
  rubriques: Rubrique[];
}

interface Matiere {
  id: string;
  nom: string;
  nomCourt: string | null;
}

interface Etat {
  annee: string;
  matieres: Matiere[];
  grille: { matiereId: string; grilles: Grille[] }[];
  peutEcrire: boolean;
}

/** Une grille en cours d'édition : son nom et ses rubriques, telles que saisies. */
interface Brouillon {
  nom: string;
  rubriques: Rubrique[];
}

/** La clé d'un brouillon : la grille, ou `nouvelle:<matière>` pour une grille à ajouter. */
const cleNouvelle = (matiereId: string) => `nouvelle:${matiereId}`;

export function GrilleColles() {
  const t = useTranslations("sis");
  const tr = useTranslations("settings.sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // Sans droit sur la grille, la section ne se montre pas du tout.
  const [ferme, setFerme] = useState(false);
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>({});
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

  const envoyer = useCallback(
    async (cle: string, methode: "PUT" | "PATCH", corps: Record<string, unknown>) => {
      setEnCours(cle);

      try {
        const r = await apiFetch("/api/sis/grille-colles", {
          method: methode,
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify(corps),
        });

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(c.error ?? "indisponible");
          return;
        }

        setErreur(null);
        setBrouillons(({ [cle]: _, ...reste }) => reste);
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

  const posees = new Map(etat.grille.map((g) => [g.matiereId, g.grilles]));
  // Les matières montrées : celles qui ont une grille, et celles qu'on est en
  // train d'ajouter — dans l'ordre des matières du centre.
  const montrees = etat.matieres.filter((m) => posees.has(m.id) || brouillons[cleNouvelle(m.id)]);
  const absentes = etat.matieres.filter((m) => !posees.has(m.id) && !brouillons[cleNouvelle(m.id)]);
  const vide = (): Brouillon => ({ nom: "", rubriques: [{ libelle: "", maximum: "" }] });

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
                setBrouillons((b) => ({ ...b, [cleNouvelle(ajout)]: vide() }));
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
          {montrees.map((m) => {
            const grilles = posees.get(m.id) ?? [];
            const nouvelle = brouillons[cleNouvelle(m.id)];
            const plusieurs = grilles.length + (nouvelle ? 1 : 0) > 1;
            return (
              <li key={m.id} className="rounded-md border border-border">
                <div className="flex items-center gap-2 border-b border-border px-3 py-2">
                  <span className="font-medium truncate">{m.nom}</span>
                  {etat.peutEcrire && grilles.length > 0 && !nouvelle && (
                    <button
                      onClick={() => setBrouillons((b) => ({ ...b, [cleNouvelle(m.id)]: vide() }))}
                      className="ms-auto inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t("grille_colles_ajouter_grille")}
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-border">
                  {grilles.map((g, i) => (
                    <CarteGrille
                      key={g.id}
                      rang={i + 1}
                      grille={g}
                      nommee={plusieurs}
                      brouillon={brouillons[g.id]}
                      peutEcrire={etat.peutEcrire}
                      enCours={enCours === g.id}
                      onEdite={(b) => setBrouillons((x) => ({ ...x, [g.id]: b }))}
                      onAnnule={() => setBrouillons(({ [g.id]: _, ...reste }) => reste)}
                      onEnregistre={(b) => envoyer(g.id, "PUT", { matiereId: m.id, grilleId: g.id, nom: b.nom, rubriques: b.rubriques })}
                      onRetire={() => {
                        // Employée, elle se retire et ses colles la gardent (0.22.19) ; libre, elle s'efface.
                        if (window.confirm(t(g.employee ? "grille_colles_retirer_employee_confirmer" : "grille_colles_retirer_confirmer"))) void envoyer(g.id, "PUT", { matiereId: m.id, grilleId: g.id, rubriques: [] });
                      }}
                      onParDefaut={() => envoyer(g.id, "PATCH", { grilleId: g.id })}
                    />
                  ))}
                  {nouvelle && (
                    <CarteGrille
                      rang={grilles.length + 1}
                      grille={null}
                      nommee={plusieurs}
                      brouillon={nouvelle}
                      peutEcrire={etat.peutEcrire}
                      enCours={enCours === cleNouvelle(m.id)}
                      onEdite={(b) => setBrouillons((x) => ({ ...x, [cleNouvelle(m.id)]: b }))}
                      onAnnule={() => setBrouillons(({ [cleNouvelle(m.id)]: _, ...reste }) => reste)}
                      onEnregistre={(b) => envoyer(cleNouvelle(m.id), "PUT", { matiereId: m.id, nom: b.nom, rubriques: b.rubriques })}
                    />
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </SettingsSection>
  );
}

function CarteGrille({
  rang,
  grille,
  nommee,
  brouillon,
  peutEcrire,
  enCours,
  onEdite,
  onAnnule,
  onEnregistre,
  onRetire,
  onParDefaut,
}: {
  rang: number;
  /** Rien pour une grille à ajouter. */
  grille: Grille | null;
  /** La matière a plusieurs grilles : chacune montre son nom. */
  nommee: boolean;
  brouillon: Brouillon | undefined;
  peutEcrire: boolean;
  enCours: boolean;
  onEdite: (b: Brouillon) => void;
  onAnnule: () => void;
  onEnregistre: (b: Brouillon) => void;
  onRetire?: () => void;
  onParDefaut?: () => void;
}) {
  const t = useTranslations("sis");
  const courant: Brouillon = brouillon ?? { nom: grille?.nom ?? "", rubriques: grille?.rubriques ?? [] };
  const total = totalDesMaxima(
    courant.rubriques.flatMap((r) => {
      const maximum = maximumLu(r.maximum);
      return maximum ? [{ maximum }] : [];
    })
  );

  const changer = (i: number, champ: "libelle" | "maximum", valeur: string) =>
    onEdite({ ...courant, rubriques: courant.rubriques.map((r, j) => (j === i ? { ...r, [champ]: valeur } : r)) });

  const champ = "min-w-0 rounded-md border border-border bg-background px-2 py-1 text-sm";
  const intitule = courant.nom || `${t("grille_colles_grille")} ${rang}`;

  return (
    <li>
      {(nommee || peutEcrire) && (
        <div className="flex flex-wrap items-center gap-2 px-3 pt-2">
          {peutEcrire ? (
            <input
              value={courant.nom}
              onChange={(e) => onEdite({ ...courant, nom: e.target.value })}
              placeholder={`${t("grille_colles_grille")} ${rang}`}
              title={t("grille_colles_nom")}
              className={cn(champ, "flex-1 font-medium")}
            />
          ) : (
            <span className="flex-1 min-w-0 truncate text-sm font-medium">{intitule}</span>
          )}
          {grille?.parDefaut && nommee && (
            <span className="inline-flex items-center gap-1 text-xs text-primary" title={t("grille_colles_par_defaut")}>
              <Star className="w-3.5 h-3.5 fill-current" />
            </span>
          )}
          {peutEcrire && grille && !grille.parDefaut && !brouillon && onParDefaut && (
            <button onClick={onParDefaut} disabled={enCours} title={t("grille_colles_rendre_par_defaut")} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
              <Star className="w-3.5 h-3.5" />
            </button>
          )}
          {peutEcrire && grille && !brouillon && onRetire && (
            <button onClick={onRetire} disabled={enCours} title={t("grille_colles_retirer_grille")} className="rounded-md p-1 text-muted-foreground hover:bg-muted">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <span className="text-sm tabular-nums text-muted-foreground" title={t("grille_colles_total_aide")}>
            /{total.toLocaleString("fr-FR")}
          </span>
        </div>
      )}

      <ul className="space-y-1.5 px-3 py-2">
        {courant.rubriques.map((r, i) => (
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
                  onClick={() => onEdite({ ...courant, rubriques: courant.rubriques.filter((_, j) => j !== i) })}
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
        <div className="flex flex-wrap items-center gap-2 px-3 pb-2">
          <button
            onClick={() => onEdite({ ...courant, rubriques: [...courant.rubriques, { libelle: "", maximum: "" }] })}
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
                // Une grille employée ne se réécrit pas : l'enregistrer en crée une nouvelle (0.22.12).
                title={grille?.employee ? t("grille_colles_employee_aide") : undefined}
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
