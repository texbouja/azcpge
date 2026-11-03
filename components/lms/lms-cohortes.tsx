"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Pencil, Plus } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Link } from "@/i18n/navigation";
import { FormulaireCohorte, type CohorteExistante, type ContexteFormulaire } from "@/components/sis/formulaire-cohorte";
import { TexteDeMessage } from "@/components/fils/texte";

/**
 * **Activités** (chantier 0.20.1, 0.20.3) — les cohortes que le professeur
 * forme ou encadre ; toutes, pour la direction. Le mot visible est
 * « activité » (Sadik, 28 sept.). Une activité passée sa fin est une archive :
 * elle se lit, rien de plus.
 *
 * Trois écrans (0.20.3) : **une nature** — ses activités vivantes, et de
 * quoi en former une de cette nature ; **Nouvelle activité** — la modale,
 * puis l'activité formée ; **Archives**. La modale est celle de *Groupes*, en
 * mode professeur.
 *
 * L'élève lit ce que la barre sait déjà (`siennes`) : ses activités, par
 * nature, et ses archives ; la route de gestion ne lui est pas ouverte.
 *
 * **La carte** (0.20.6) : une barre — le nom, le crayon ; un corps — la
 * fiche, puis les objectifs que l'auteur a écrits. Le crayon d'une archive
 * la rouvre, sa fin repoussée (0.20.9).
 */
type Cohorte = CohorteExistante & { serie: string; creePar: string; modifiable: boolean; retirable: boolean };

interface Etat extends Omit<ContexteFormulaire, "finDeLAnnee"> {
  annee: string;
  cohortes: Cohorte[];
  peutFormer: boolean;
}

const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

const hrefDeLActivite = (id: string) => `/lms/activite/${id}`;

/** La carte d'une activité : sa barre, puis son corps — la fiche, les objectifs. */
function Carte({ id, nom, outil, fiche, objectifs }: { id: string; nom: string; outil?: React.ReactNode; fiche: Array<[string, string]>; objectifs: string }) {
  return (
    <li className="overflow-hidden rounded-md border border-border bg-background">
      <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-3 py-2">
        <Link href={hrefDeLActivite(id)} className="min-w-0 flex-1 truncate font-semibold text-primary hover:underline" title={nom}>
          {nom}
        </Link>
        {outil}
      </div>
      <div className="space-y-3 px-3 py-3">
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
          {fiche.map(([cle, valeur]) => (
            <div key={cle} className="contents">
              <dt className="text-muted-foreground">{cle}</dt>
              <dd className="min-w-0 break-words tabular-nums">{valeur}</dd>
            </div>
          ))}
        </dl>
        {objectifs.trim() !== "" && (
          <div className="border-t border-border pt-3">
            <TexteDeMessage texte={objectifs} />
          </div>
        )}
      </div>
    </li>
  );
}

export function LmsCohortes({
  titre,
  archives = false,
  nature,
  nouvelle = false,
  natures,
  siennes,
  aujourdhui,
  onChange,
  onCreee,
}: {
  titre: string;
  archives?: boolean;
  /** La nature dont on liste les activités vivantes (0.20.3). */
  nature?: string;
  /** *Nouvelle activité* : la modale s'ouvre d'elle-même. */
  nouvelle?: boolean;
  natures: Array<{ id: string; nom: string }>;
  siennes?: Array<{ id: string; nom: string; annee: string; debutLe: string; finLe: string; objectifs: string; nature: string }>;
  aujourdhui: string;
  onChange?: () => void;
  /** Une activité formée : on s'y rend. */
  onCreee?: (id: string) => void;
}) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  const [edite, setEdite] = useState<{ cohorte: Cohorte | null } | null>(nouvelle ? { cohorte: null } : null);
  const nomDeLaNature = new Map(natures.map((n) => [n.id, n.nom]));

  const charger = useCallback(async () => {
    if (siennes) return;
    try {
      const r = await apiFetch("/api/lms/cohortes", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur(true);
    }
  }, [siennes]);

  useEffect(() => {
    charger();
  }, [charger]);

  const entete = (bouton?: React.ReactNode) => (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
      <span className="me-auto" />
      {bouton}
    </div>
  );

  if (siennes) {
    // L'élève : les activités vivantes d'une nature, ou ses archives.
    const vues = siennes.filter((k) => (archives ? k.finLe < aujourdhui : k.finLe >= aujourdhui && (!nature || k.nature === nature)));
    return (
      <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
        {entete()}
        {vues.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("activites_vide")}</p>
        ) : (
          <ul className="space-y-3">
            {vues.map((k) => (
              <Carte
                key={k.id}
                id={k.id}
                nom={k.nom}
                objectifs={k.objectifs ?? ""}
                fiche={[
                  ...(archives ? ([[ts("champ_nature"), nomDeLaNature.get(k.nature) ?? k.nature]] as Array<[string, string]>) : []),
                  [ts("champ_periode"), archives ? k.annee : k.debutLe ? `${court(k.debutLe)} → ${court(k.finLe)}` : `→ ${court(k.finLe)}`],
                ]}
              />
            ))}
          </ul>
        )}
      </div>
    );
  }

  if (erreur) return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!etat)
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const classeDe = new Map(etat.classes.map((c) => [c.id, c.nom]));
  const listees = etat.cohortes.filter((c) => (archives ? c.finLe < etat.aujourdhui : c.finLe >= etat.aujourdhui && (!nature || c.nature === nature)));
  const matiereDe = new Map(etat.matieres.map((m) => [m.id, m.nom]));
  // Les animateurs, choisis à la création de l'activité parmi les enseignants.
  const enseignantDe = new Map(etat.enseignants.map((p) => [p.id, p.nom]));

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-3">
      {entete(
        etat.peutFormer && !archives && (
          <button
            onClick={() => setEdite({ cohorte: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("nouvelle_activite")}
          </button>
        ),
      )}

      {listees.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("activites_vide")}</p>
      ) : (
        <ul className="space-y-3">
          {listees.map((c) => (
            <Carte
              key={c.id}
              id={c.id}
              nom={c.nom}
              objectifs={c.objectifs ?? ""}
              outil={
                c.modifiable && (
                  <button
                    onClick={() => setEdite({ cohorte: c })}
                    title={ts("editer")}
                    aria-label={ts("editer")}
                    className="shrink-0 rounded-md border border-border bg-background p-1 hover:bg-muted"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )
              }
              fiche={[
                ...(!nature ? ([[ts("champ_nature"), nomDeLaNature.get(c.nature) ?? c.nature]] as Array<[string, string]>) : []),
                ...(c.matiereId ? ([[ts("champ_matiere"), matiereDe.get(c.matiereId) ?? ""]] as Array<[string, string]>) : []),
                [ts("champ_classes"), c.classeIds.map((id) => classeDe.get(id) ?? id).join(", ")],
                [ts("champ_periode"), `${court(c.debutLe)} → ${court(c.finLe)}`],
                [ts("champ_eleves"), String(c.membres.length)],
                ...(c.animateurs.length
                  ? ([[ts("champ_animateurs"), c.animateurs.map((id) => enseignantDe.get(id)).filter(Boolean).join(", ")]] as Array<[string, string]>)
                  : []),
              ]}
            />
          ))}
        </ul>
      )}

      {/* La direction corrige ce que les professeurs ont formé, sans en former elle-même. */}
      {edite && (etat.peutFormer || edite.cohorte) && (
        <FormulaireCohorte
          mode="professeur"
          adresse="/api/lms/cohortes"
          cohorte={edite.cohorte}
          natureInitiale={nature}
          retirable={edite.cohorte ? edite.cohorte.retirable : true}
          contexte={{ ...etat, finDeLAnnee: `${etat.annee.slice(5, 9)}-06-30` }}
          onFerme={() => setEdite(null)}
          onEcrite={(id) => {
            setEdite(null);
            charger();
            // La barre range les activités par nature : elle se recharge aussi.
            onChange?.();
            if (id) onCreee?.(id);
          }}
        />
      )}
    </div>
  );
}
