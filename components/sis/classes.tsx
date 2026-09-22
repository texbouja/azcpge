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

interface ChampDeFiche {
  id: string;
  libelle: string;
  type: string;
  valeur: string | null;
}

interface DetailEleve {
  mailSecondaire: string | null;
  champs: ChampDeFiche[];
  statutCursus: string | null;
  anneeDeCycle: number | null;
  groupeTp: string | null;
  etatInvitation: string;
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

  /**
   * **Le téléphone sort de la grille** pour rejoindre la ligne de contact :
   * c'est une façon de joindre quelqu'un, pas une donnée d'état civil. Il
   * reste déclaré comme les autres, il se présente seulement ailleurs.
   */
  const champs = fiche.detail?.champs ?? [];
  const telephone = champs.find((c) => c.id === "telephone")?.valeur ?? null;
  const autres = champs.filter((c) => c.id !== "telephone");
  const renseignes = autres.filter((c) => c.valeur !== null && c.valeur !== "");
  const vides = autres.filter((c) => c.valeur === null || c.valeur === "");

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
          {/* **Ce par quoi on joint l'élève, en premier.** C'est l'action de
              cette carte ; le reste se lit. */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              onClick={copierEmail}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 hover:bg-muted"
              title={t("classes_copier_email_aide")}
            >
              <Mail className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="font-medium">{fiche.email}</span>
              {copie ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>

            {telephone && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1">
                <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="font-medium tabular-nums">{telephone}</span>
              </span>
            )}

            {fiche.detail?.mailSecondaire && (
              <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={t("classes_mail_secondaire_aide")}>
                <Mail className="w-3.5 h-3.5" />
                {fiche.detail.mailSecondaire}
              </span>
            )}
          </div>

          {/* La scolarité : ce qui situe l'élève dans le centre. */}
          {fiche.detail && (
            <Bloc titre={t("classes_section_scolarite")}>
              <Donnees
                valeurs={[
                  { libelle: t("classes_annee_de_cycle"), valeur: fiche.detail.anneeDeCycle?.toString() ?? null },
                  { libelle: t("classes_statut_cursus"), valeur: fiche.detail.statutCursus },
                  { libelle: t("classes_groupe_tp"), valeur: fiche.detail.groupeTp },
                  { libelle: t("classes_compte"), valeur: t(`invitation_${fiche.detail.etatInvitation}`) },
                ]}
              />
            </Bloc>
          )}

          {/* **Les champs du centre, tous.** Ceux qui sont renseignés se
              lisent ; ceux qui manquent se disent en une ligne plutôt qu'en
              une colonne de tirets — la fiche sert aussi à voir ce qui
              reste à saisir. */}
          {fiche.detail && renseignes.length > 0 && (
            <Bloc titre={t("classes_section_champs")}>
              <Donnees valeurs={renseignes.map((c) => ({ libelle: c.libelle, valeur: c.valeur, type: c.type }))} />
            </Bloc>
          )}

          {fiche.detail && vides.length > 0 && (
            <p className="text-xs text-muted-foreground">
              {t("classes_a_completer", { champs: vides.map((c) => c.libelle).join(", ") })}
            </p>
          )}

          <Bloc titre={t("classes_section_notes")}>
            {fiche.matieres.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t("classes_aucune_note")}</p>
            ) : (
              <div className="space-y-1">
                {fiche.matieres.map((m) => (
                  <div
                    key={m.matiereId}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 odd:bg-muted/40"
                  >
                    <span className="w-full sm:w-32 flex-none truncate text-xs font-medium">{m.matiere}</span>

                    <div className="flex flex-1 flex-wrap items-center gap-1">
                      {m.devoirs.map((d) => (
                        <span
                          key={d.id}
                          title={`${d.libelle} — ${d.jour}`}
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-[11px] tabular-nums",
                            d.note === null
                              ? "border-dashed border-border text-muted-foreground"
                              : "border-border bg-background"
                          )}
                        >
                          {d.note ?? "—"}
                        </span>
                      ))}
                    </div>

                    {/* La moyenne ferme la ligne : c'est ce qu'on y cherche. */}
                    <span
                      className={cn(
                        "flex-none rounded px-2 py-0.5 text-sm font-semibold tabular-nums",
                        m.moyenne === null ? "text-muted-foreground" : "bg-primary/10 text-primary"
                      )}
                      title={t("classes_moyenne_matiere_aide")}
                    >
                      {m.moyenne ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Bloc>

          <Bloc titre={t("classes_section_absences")}>
            <div className="flex flex-wrap items-baseline gap-4 text-xs">
              <span className="tabular-nums">
                {t("classes_absences_justifiees", { n: fiche.absences.justifiees })}
              </span>
              <span
                className={cn(
                  "tabular-nums",
                  fiche.absences.nonJustifiees > 0 && "font-semibold text-destructive"
                )}
              >
                {t("classes_absences_non_justifiees", { n: fiche.absences.nonJustifiees })}
              </span>
            </div>
          </Bloc>
        </div>
      )}
    </section>
  );
}

/**
 * **Un bloc de la carte** — un intitulé en cartouche, puis son contenu.
 *
 * Le cartouche reprend la façon du bulletin : petites capitales, discrètes,
 * au-dessus de ce qu'elles nomment. C'est ce qui donne à la carte une
 * hiérarchie sans une ligne de prose (clause de forme, plan 0.11).
 */
function Bloc({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{titre}</p>
      {children}
    </div>
  );
}

/**
 * **Une grille d'intitulés et de valeurs**, deux colonnes sur écran large,
 * une seule sur téléphone — un élève regarde la sienne sur son téléphone,
 * et la scolarité la lit sur un poste.
 */
function Donnees({
  valeurs,
}: {
  valeurs: Array<{ libelle: string; valeur: string | null; type?: string }>;
}) {
  const montrees = valeurs.filter((v) => v.valeur !== null && v.valeur !== "");

  if (montrees.length === 0) return null;

  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
      {montrees.map((v) => (
        <div key={v.libelle} className="flex items-baseline justify-between gap-3 border-b border-border/60 pb-1">
          <dt className="text-xs text-muted-foreground">{v.libelle}</dt>
          <dd className={cn("text-xs font-medium text-end", v.type === "nombre" && "tabular-nums")}>
            {v.valeur}
          </dd>
        </div>
      ))}
    </dl>
  );
}
