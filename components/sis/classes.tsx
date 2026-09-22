"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, Loader2, Search, UserRound } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Fiche } from "@/components/sis/fiche";
import { cn } from "@/lib/utils";

/**
 * **Classes — une carte par élève, pas une ligne** (chantier 0.11).
 *
 * Ce n'est pas *Inscriptions* redessiné : c'est un écran neuf, qui réunit ce
 * que trois écrans séparés (Inscriptions, Moyennes, Absences) savaient déjà
 * produire, un élève à la fois. Rien ici ne recalcule — la grille de notes
 * et le bilan d'absences viennent tels quels de `chargerLesFichesDeClasse`.
 *
 * **La carte n'est pas la même pour tous.** `carteEntiere` (scolarité,
 * direction, administration) montre le contact et les informations des
 * parents ; un professeur voit les mêmes grilles, sans elles — `contact`
 * vaut alors `null`, jamais une valeur cachée à l'écran.
 *
 * **L'email se copie, il n'ouvre pas encore Mail.** Le plan (0.11, §2)
 * visait un lien qui ouvre le module Mail du socle sur un message déjà
 * adressé ; `components/mail/mail-app.tsx` ne sait pas aujourd'hui recevoir
 * un destinataire par l'URL, et c'est un composant large qu'on ne modifie
 * pas à l'aveugle, hors du périmètre annoncé de ce chantier. Copier
 * l'adresse fonctionne dès maintenant ; le lien direct est un second geste,
 * côté Mail, à faire à part.
 */
interface DevoirDeFiche {
  id: string;
  libelle: string;
  jour: string;
  note: number | null;
}

interface MatiereDeFiche {
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeFiche[];
  moyenne: number | null;
}

interface ChampDeFiche {
  id: string;
  libelle: string;
  type: string;
  valeur: string | null;
}

interface DetailEleve {
  mailSecondaire: string | null;
  champs: ChampDeFiche[];
  statut: string | null;
  classe: string | null;
  groupeTp: string | null;
  entreeLe: string | null;
}

interface FicheEleve {
  personneId: string;
  eleve: string;
  email: string;
  detail: DetailEleve | null;
  matieres: MatiereDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
}

interface Etat {
  classe: { id: string; nom: string };
  carteEntiere: boolean;
  fiches: FicheEleve[];
}

/** La moyenne indicative d'une fiche — simple, non pondérée : un aperçu, pas le chiffre du conseil. */
function apercu(matieres: MatiereDeFiche[]): number | null {
  const valeurs = matieres.map((m) => m.moyenne).filter((v): v is number => v !== null);
  if (valeurs.length === 0) return null;

  return Math.round((valeurs.reduce((s, v) => s + v, 0) / valeurs.length) * 100) / 100;
}

export function Classes({ classeId }: { classeId: string | null }) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");

  useEffect(() => {
    if (!classeId) return;

    let vivant = true;
    setEtat(null);
    setErreur(null);

    (async () => {
      try {
        const r = await apiFetch(`/api/sis/classes/${classeId}/fiches`, {
          headers: getActiveAccountSlotHeaders()
        });

        if (!vivant) return;

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
          return;
        }

        setEtat((await r.json()) as Etat);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [classeId]);

  const filtrees = useMemo(() => {
    if (!etat) return [];
    const q = recherche.trim().toLocaleLowerCase("fr");
    if (!q) return etat.fiches;

    return etat.fiches.filter((f) => f.eleve.toLocaleLowerCase("fr").includes(q));
  }, [etat, recherche]);

  if (!classeId) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-sm text-muted-foreground">{t("classes_choisir")}</p>
      </div>
    );
  }

  if (erreur) {
    return (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{etat.classe.nom}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t("classes_effectif", { effectif: etat.fiches.length })}
        </span>

        <div className="relative ms-auto w-full max-w-xs sm:w-56">
          <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={t("classes_filtrer")}
            className="w-full rounded-md border border-border bg-background py-1.5 pl-7 pr-2 text-xs"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-2">
        {filtrees.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {etat.fiches.length === 0 ? t("classes_vide") : t("filtre_sans_reponse")}
          </p>
        ) : (
          filtrees.map((f) => <CarteEleve key={f.personneId} fiche={f} />)
        )}
      </div>
    </div>
  );
}

/**
 * **Une carte d'élève.** Ce qu'elle montre ne dépend pas d'un drapeau qu'on
 * lui passe : `detail` vaut `null` quand le serveur a décidé de ne pas le
 * servir (un professeur). Une seule source décide, et l'écran ne peut pas la
 * contredire.
 */
function CarteEleve({ fiche }: { fiche: FicheEleve }) {
  const t = useTranslations("sis");
  const [ouverte, setOuverte] = useState(false);

  /**
   * **Le téléphone sort de la grille** pour rejoindre la ligne de contact :
   * c'est une façon de joindre quelqu'un, pas une donnée d'état civil. Il
   * reste déclaré comme les autres, il se présente seulement ailleurs.
   */
  const champs = fiche.detail?.champs ?? [];
  const telephone = champs.find((c) => c.id === "telephone")?.valeur ?? null;
  const autres = champs.filter((c) => c.id !== "telephone");

  const moyenne = apercu(fiche.matieres);
  const matiereSansNote = fiche.matieres.some((m) => m.moyenne === null);
  const signal = fiche.absences.nonJustifiees > 0 || matiereSansNote;

  return (
    <section className={cn("rounded-lg border transition-colors", signal ? "border-destructive/30" : "border-border")}>
      <button
        onClick={() => setOuverte((v) => !v)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-start hover:bg-muted/60"
        aria-expanded={ouverte}
      >
        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-primary/10 text-primary">
          <UserRound className="w-4 h-4" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{fiche.eleve}</span>
          {signal && (
            <span className="block truncate text-xs text-destructive">
              {fiche.absences.nonJustifiees > 0 &&
                t("classes_signal_absences", { n: fiche.absences.nonJustifiees })}
              {fiche.absences.nonJustifiees > 0 && matiereSansNote && " · "}
              {matiereSansNote && t("classes_signal_matiere")}
            </span>
          )}
        </span>

        {/* **Pas de moyenne, pas de tiret.** Sans note saisie, la colonne
            alignait un tiret par élève sur toute la hauteur de la page —
            le même mur que les champs vides ailleurs. */}
        {moyenne !== null && (
          <span className="flex-none text-sm font-semibold tabular-nums" title={t("classes_apercu_aide")}>
            {moyenne}
          </span>
        )}

        <ChevronDown className={cn("w-4 h-4 flex-none text-muted-foreground transition-transform", ouverte && "rotate-180")} />
      </button>

      {ouverte && (
        <div className="border-t border-border px-3 py-3">
          <Fiche
            contact={{
              email: fiche.email,
              telephone,
              mailSecondaire: fiche.detail?.mailSecondaire,
            }}
            blocs={
              fiche.detail
                ? [
                    {
                      titre: t("classes_section_scolarite"),
                      donnees: [
                        { libelle: t("champ_classe"), valeur: fiche.detail.classe },
                        { libelle: t("classes_groupe_tp"), valeur: fiche.detail.groupeTp },
                      ],
                    },
                    {
                      titre: t("classes_section_champs"),
                      donnees: autres.map((c) => ({ libelle: c.libelle, valeur: c.valeur, type: c.type })),
                    },
                  ]
                : []
            }
            usage="joindre"
            statut={fiche.detail?.statut ?? null}
            suivi={{ matieres: fiche.matieres, absences: fiche.absences }}
          />
        </div>
      )}
    </section>
  );
}
