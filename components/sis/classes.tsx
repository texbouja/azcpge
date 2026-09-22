"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, Copy, Loader2, Mail, Phone, Search, UserRound } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { toast } from "@/stores/toast-store";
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

interface ContactEleve {
  telephone: string | null;
  professionPere: string | null;
  professionMere: string | null;
}

interface FicheEleve {
  personneId: string;
  eleve: string;
  email: string;
  contact: ContactEleve | null;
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
          filtrees.map((f) => <CarteEleve key={f.personneId} fiche={f} carteEntiere={etat.carteEntiere} />)
        )}
      </div>
    </div>
  );
}

function CarteEleve({ fiche, carteEntiere }: { fiche: FicheEleve; carteEntiere: boolean }) {
  const t = useTranslations("sis");
  const [ouverte, setOuverte] = useState(false);
  const [copie, setCopie] = useState(false);

  const copierEmail = async () => {
    try {
      await navigator.clipboard.writeText(fiche.email);
      setCopie(true);
      toast.success(t("classes_email_copie"));
      setTimeout(() => setCopie(false), 2000);
    } catch {
      toast.error(t("erreur_indisponible"));
    }
  };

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

        <span
          className="flex-none text-sm font-medium tabular-nums"
          title={t("classes_apercu_aide")}
        >
          {moyenne ?? "—"}
        </span>

        <ChevronDown className={cn("w-4 h-4 flex-none text-muted-foreground transition-transform", ouverte && "rotate-180")} />
      </button>

      {ouverte && (
        <div className="space-y-4 border-t border-border px-3 py-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              onClick={copierEmail}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 hover:bg-muted"
              title={t("classes_copier_email_aide")}
            >
              <Mail className="w-3.5 h-3.5" />
              {fiche.email}
              {copie ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>

            {carteEntiere && fiche.contact?.telephone && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Phone className="w-3.5 h-3.5" />
                {fiche.contact.telephone}
              </span>
            )}
          </div>

          {carteEntiere && fiche.contact && (fiche.contact.professionPere || fiche.contact.professionMere) && (
            <div className="space-y-0.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t("classes_section_parents")}
              </p>
              <p className="text-xs">
                {fiche.contact.professionPere && (
                  <span>{t("classes_profession_pere", { profession: fiche.contact.professionPere })}</span>
                )}
                {fiche.contact.professionPere && fiche.contact.professionMere && " · "}
                {fiche.contact.professionMere && (
                  <span>{t("classes_profession_mere", { profession: fiche.contact.professionMere })}</span>
                )}
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("classes_section_notes")}
            </p>

            {fiche.matieres.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("classes_aucune_note")}</p>
            ) : (
              <div className="space-y-1.5">
                {fiche.matieres.map((m) => (
                  <div key={m.matiereId} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="w-28 flex-none truncate text-xs font-medium">{m.matiere}</span>

                    <div className="flex flex-1 flex-wrap gap-1">
                      {m.devoirs.map((d) => (
                        <span
                          key={d.id}
                          title={`${d.libelle} — ${d.jour}`}
                          className={cn(
                            "rounded px-1.5 py-0.5 text-[11px] tabular-nums",
                            d.note === null ? "bg-muted text-muted-foreground" : "bg-muted"
                          )}
                        >
                          {d.note ?? "—"}
                        </span>
                      ))}
                    </div>

                    <span className="flex-none text-xs font-medium tabular-nums" title={t("classes_moyenne_matiere_aide")}>
                      {m.moyenne ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {t("classes_section_absences")}
            </p>
            <span>{t("classes_absences_justifiees", { n: fiche.absences.justifiees })}</span>
            <span className={cn(fiche.absences.nonJustifiees > 0 && "font-medium text-destructive")}>
              {t("classes_absences_non_justifiees", { n: fiche.absences.nonJustifiees })}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
