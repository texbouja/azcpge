"use client";

import type { SectionTipe } from "@/lib/sis/tipe-suivi";
import { useState } from "react";
import { BoutonVoirCommeLaPersonne } from "@/components/identite/voir-comme";
import { useTranslations } from "next-intl";
import { Check, Copy, FileText, Mail, Phone } from "lucide-react";
import { toast } from "@/stores/toast-store";
import { cn } from "@/lib/utils";
import type { RangsDeLEleve } from "@/lib/sis/rangs-des-moyennes";
import type { QuizDeFiche } from "@/lib/formulaires/notes-des-quiz";

/**
 * **La fiche d'une personne — ce que le centre sait d'elle** (chantier 0.12).
 *
 * Un seul composant pour les deux endroits où cela se lit : la carte d'un
 * élève dans *Classes*, et *Ma fiche*, qui est depuis le 23 sept. 2026 la
 * porte du socle entier. Les deux montraient la même chose de deux façons,
 * et aucune ne savait ce que l'autre affichait.
 *
 * **Il reçoit une personne déjà chargée.** Il ne va pas la chercher : c'est
 * l'écran qui sait de qui il parle — *Classes* en charge trente d'un coup,
 * *Ma fiche* une seule, déduite du compte. Un composant qui appellerait
 * lui-même une route ne pourrait servir qu'un des deux.
 *
 * **Un champ vide ne se montre pas.** Ni tiret, ni intitulé en gris, ni liste
 * de ce qui manque : personne ne lit sa fiche pour apprendre que le centre
 * ignore sa moyenne du bac. Ce qui manque doit se voir là où on le saisit —
 * dans *Inscriptions* —, pas ici.
 */
export interface DonneeDeFiche {
  libelle: string;
  valeur: string | null;
  /** `texte` | `nombre` | `date` — sert à présenter, jamais à valider. */
  type?: string;
}

export interface BlocDeFiche {
  titre: string;
  donnees: DonneeDeFiche[];
}

export interface DevoirDeSuivi {
  id: string;
  libelle: string;
  jour: string;
  note: number | null;
  /** La dernière correction après le rendu (0.04.4) : son jour, et le motif écrit pour l'élève. */
  correction?: { le: string; motif: string } | null;
  /** Sa copie corrigée (0.99), livrée et le DS rendu. */
  copie?: string | null;
}

/**
 * **Le titre d'un devoir, numéroté s'il en partage le nom** (Sadik, 25 nov.)
 * — « DS Maths — MP n° 2 » : trois DS de maths se distinguent sur la fiche.
 * Le numéro suit les jours ; les tirets se valent (« — » et « - »). Un titre
 * seul de son nom reste tel quel. Pur.
 */
export function titresNumerotes(devoirs: Array<Pick<DevoirDeSuivi, "id" | "libelle" | "jour">>): Map<string, string> {
  const nom = (l: string) => l.replace(/\s*[-–—]\s*/g, " — ").replace(/\s+/g, " ").trim().toLowerCase();
  const parNom = new Map<string, typeof devoirs>();
  for (const d of [...devoirs].sort((a, b) => a.jour.localeCompare(b.jour))) parNom.set(nom(d.libelle), [...(parNom.get(nom(d.libelle)) ?? []), d]);
  const titres = new Map<string, string>();
  for (const meme of parNom.values()) meme.forEach((d, i) => titres.set(d.id, meme.length > 1 ? `${d.libelle} n° ${i + 1}` : d.libelle));
  return titres;
}

export interface MatiereDeSuivi {
  matiereId: string;
  matiere: string;
  devoirs: DevoirDeSuivi[];
  moyenne: number | null;
  /** Son rang dans la classe et dans le niveau (16 nov. 2026). */
  rang?: RangsDeLEleve | null;
  /** Dispensé : la moyenne est reprise de cette matière (0.04.15). */
  reprise?: string;
}

/** Une colle évaluée (0.22, lot 9) : la somme des rubriques, sur le barème de la grille. */
export interface ColleDeFiche {
  id: string;
  /** La séance : une absence à la colle se réclame par elle (0.23). */
  seanceId?: string;
  jour: string;
  colleur: string | null;
  absent: boolean;
  note: number | null;
  bareme: number;
  observations: string | null;
}

export interface CollesDeFiche {
  matiereId: string;
  matiere: string;
  colles: ColleDeFiche[];
  /** Sur 20 ; nulle quand elle ne se lit pas (rien de noté, ou pas toute la série). */
  moyenne: number | null;
}

export interface SuiviDeFiche {
  matieres: MatiereDeSuivi[];
  /** Le niveau de la classe (`MP`, `MPSI`…), qui nomme le second rang. */
  niveau?: string;
  /** La moyenne de toutes les matières et son rang — *Ma fiche* ; la carte de *Mes classes* la porte en tête. */
  generale?: { moyenne: number; rang: RangsDeLEleve | null } | null;
  colles?: CollesDeFiche[];
  /** Les notes des quiz (0.68) : à part, ni moyenne ni bulletin. */
  quiz?: QuizDeFiche[];
  absences: { justifiees: number; nonJustifiees: number };
}

export interface ContactDeFiche {
  /** L'adresse du centre — toujours là, c'est l'identité. */
  email: string;
  telephone?: string | null;
  mailSecondaire?: string | null;
}

/**
 * **Joindre quelqu'un, ou se relire.**
 *
 * Dans *Classes*, la scolarité regarde **un autre** : son adresse personnelle
 * ouvre un message, son téléphone ouvre un appel. Dans *Ma fiche*, on se
 * regarde soi — personne ne s'appelle lui-même, et les mêmes valeurs y
 * restent du texte inerte.
 */
/**
 * **Le rang, à côté de la note** (16 nov. 2026 : « en prépa, le rang compte
 * plus que la note ») : dans la classe, puis dans le niveau. La place seule,
 * les effectifs sont connus.
 */
export function RangsAffiches({ rang, niveau, className }: { rang: RangsDeLEleve; niveau?: string; className?: string }) {
  const t = useTranslations("sis");
  return (
    <span className={cn("flex-none whitespace-nowrap text-xs font-normal tabular-nums text-muted-foreground/80", className)} title={t("fiche_rangs_aide", { niveau: niveau ?? "" })}>
      {t("fiche_rangs", { classe: rang.classe[0], niveau: rang.niveau[0], nom: niveau ?? "" })}
    </span>
  );
}

/**
 * **Les notes du suivi** — par matière, ses devoirs, sa moyenne et ses rangs,
 * puis la moyenne générale : le bloc *Notes* de la fiche, et tout le relevé
 * de l'écrit d'un élève (0.04.10).
 */
export function NotesDuSuivi({
  suivi,
  reclamer,
}: {
  suivi: SuiviDeFiche;
  reclamer?: (cible: { nature: "note" | "colle" | "absence"; objetId: string }) => void;
}) {
  const t = useTranslations("sis");
  return (
    <>
      {suivi.matieres.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("classes_aucune_note")}</p>
      ) : (
        <div className="space-y-1">
          {suivi.matieres.map((m) => {
            const titres = titresNumerotes(m.devoirs);
            const titre = (d: DevoirDeSuivi) => titres.get(d.id) ?? d.libelle;
            return (
            <div
              key={m.matiereId}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 odd:bg-muted/40"
            >
              <span className="w-full sm:w-36 flex-none truncate text-sm font-medium">{m.matiere}</span>

              <div className="flex flex-1 flex-wrap items-center gap-1">
                {m.devoirs.map((d) => {
                  const classe = cn(
                    "rounded border px-2 py-0.5 text-xs tabular-nums",
                    d.note === null ? "border-dashed border-border text-muted-foreground" : "border-border bg-background"
                  );
                  // **La copie corrigée** (0.99) s'ouvre à côté de sa note.
                  const copie = d.copie ? (
                    <a
                      key={`copie-${d.id}`}
                      href={`/api/sis/corrections/${d.copie}/pdf`}
                      target="_blank"
                      rel="noopener"
                      title={t("fiche_copie_corrigee", { libelle: titre(d) })}
                      className="inline-flex h-6 w-6 items-center justify-center rounded text-muted-foreground hover:text-primary"
                    >
                      <FileText className="h-3.5 w-3.5" />
                    </a>
                  ) : null;
                  const puce = reclamer ? (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => reclamer({ nature: "note", objetId: d.id })}
                      title={`${titre(d)} — ${d.jour} · ${t("reclamer")}`}
                      className={cn(classe, "hover:border-primary")}
                    >
                      {d.note ?? "—"}
                    </button>
                  ) : (
                    <span key={d.id} title={`${titre(d)} — ${d.jour}`} className={classe}>
                      {d.note ?? "—"}
                    </span>
                  );
                  return copie ? [puce, copie] : puce;
                })}
              </div>

              {/* **Une note corrigée dit pourquoi** (0.04.4) — en clair, pas dans
                  un `title` : le motif est ce que l'élève doit lire, sur
                  téléphone aussi. */}
              {m.devoirs
                .filter((d) => d.correction)
                .map((d) => (
                  <p key={`c-${d.id}`} className="order-last w-full text-xs text-muted-foreground">
                    {t("fiche_note_corrigee", { libelle: titre(d), jour: d.correction!.le, motif: d.correction!.motif })}
                  </p>
                ))}

              {/* **La moyenne ferme la ligne**, et son `title` dit ce
                  qu'elle n'est pas : un chiffre vivant, pas celui d'un
                  bulletin, qu'aucun conseil n'a arrêté (règles 16 et 20). */}
              {m.moyenne !== null && (
                <span
                  className={cn("flex-none rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary", m.reprise && "italic")}
                  title={m.reprise ? t("conseils_reprise", { matiere: m.reprise }) : t("fiche_moyenne_vivante_aide")}
                >
                  {m.moyenne}
                </span>
              )}
              {m.rang && <RangsAffiches rang={m.rang} niveau={suivi.niveau} />}
            </div>
            );
          })}
          {suivi.generale && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border-t border-border px-2 pt-2">
              <span className="flex-1 text-sm font-semibold">{t("fiche_moyenne_generale")}</span>
              <span className="flex-none rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary" title={t("fiche_moyenne_vivante_aide")}>
                {suivi.generale.moyenne}
              </span>
              {suivi.generale.rang && <RangsAffiches rang={suivi.generale.rang} niveau={suivi.niveau} />}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export type UsageDeFiche = "joindre" | "relire";

export function Fiche({
  contact,
  blocs,
  suivi,
  usage,
  statut,
  reclamer,
}: {
  contact: ContactDeFiche;
  blocs: BlocDeFiche[];
  /** `null` pour qui ne suit pas de scolarité — un enseignant, l'administration. */
  suivi: SuiviDeFiche | null;
  usage: UsageDeFiche;
  /** Le statut, en sous-titre du nom — `1/2`, `3/2`, ou le titre de qui n'est pas élève. */
  statut?: string | null;
  /** *Ma fiche* d'un élève : une note se réclame (0.23). */
  reclamer?: (cible: { nature: "note" | "colle" | "absence"; objetId: string }) => void;
}) {
  const t = useTranslations("sis");
  const [copie, setCopie] = useState(false);

  const copierEmail = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopie(true);
      toast.success(t("classes_email_copie"));
      setTimeout(() => setCopie(false), 2000);
    } catch {
      toast.error(t("erreur_indisponible"));
    }
  };

  return (
    <div className="space-y-4">
      {/* **Le statut est le sous-titre du nom** (23 sept. 2026) : `1/2`,
          `3/2` pour un élève, son titre pour qui n'en est pas un. Le nom
          lui-même est rendu par l'écran qui entoure la fiche — une carte
          pliable le porte dans son en-tête, *Ma fiche* dans son titre. */}
      {statut && <p className="-mt-1 text-sm text-muted-foreground">{statut}</p>}

      {/* **Ce par quoi on joint la personne, en premier.** C'est l'action de
          la fiche ; le reste se lit. */}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          onClick={copierEmail}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 hover:bg-muted"
          title={t("classes_copier_email_aide")}
        >
          <Mail className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="font-medium">{contact.email}</span>
          {copie ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
        </button>

        {/* **Voir comme** (0.16) : à l'admin, tant que la personne l'a permis. */}
        {usage === "joindre" && <BoutonVoirCommeLaPersonne adresse={contact.email} />}

        {contact.telephone &&
          (usage === "joindre" ? (
            /* **Le téléphone appelle**, sur le téléphone de la scolarité. */
            <a
              href={`tel:${contact.telephone.replace(/\s/g, "")}`}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 hover:bg-muted"
              title={t("fiche_appeler_aide")}
            >
              <Phone className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="font-medium tabular-nums">{contact.telephone}</span>
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1">
              <Phone className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="font-medium tabular-nums">{contact.telephone}</span>
            </span>
          ))}

        {contact.mailSecondaire &&
          (usage === "joindre" ? (
            /* **L'adresse personnelle ouvre un message** : c'est par elle que
               la scolarité écrit à la famille. */
            <a
              href={`mailto:${contact.mailSecondaire}`}
              className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground hover:underline"
              title={t("fiche_ecrire_aide")}
            >
              <Mail className="w-3.5 h-3.5" />
              {contact.mailSecondaire}
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground" title={t("classes_mail_secondaire_aide")}>
              <Mail className="w-3.5 h-3.5" />
              {contact.mailSecondaire}
            </span>
          ))}
      </div>

      {/* **Un bloc dont rien n'est renseigné ne se rend pas.** Le filtre est
          ici et non dans `Bloc` : un élément React n'est jamais `null`, et
          `Bloc` ne peut donc pas deviner que son contenu le sera. */}
      {blocs
        .filter((bloc) => bloc.donnees.some((d) => d.valeur !== null && d.valeur !== ""))
        .map((bloc) => (
          <Bloc key={bloc.titre} titre={bloc.titre}>
            <Donnees valeurs={bloc.donnees} />
          </Bloc>
        ))}

      {suivi && (
        <>
          <Bloc titre={t("classes_section_notes")}>
            <NotesDuSuivi suivi={suivi} reclamer={reclamer} />
          </Bloc>

          {/* **Les colles, à côté des DS** (0.22, lot 9) : même forme de ligne,
              leur propre bloc — elles n'entrent pas au bulletin. */}
          {!!suivi.colles?.length && (
            <Bloc titre={t("fiche_section_colles")}>
              <div className="space-y-1">
                {suivi.colles.map((m) => (
                  <div key={m.matiereId} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 odd:bg-muted/40">
                    <span className="w-full sm:w-36 flex-none truncate text-sm font-medium">{m.matiere}</span>
                    <div className="flex flex-1 flex-wrap items-center gap-1">
                      {m.colles.map((c) => {
                        const titre = [
                          `${c.jour.slice(8, 10)}/${c.jour.slice(5, 7)}`,
                          c.colleur,
                          c.absent ? t("fiche_colle_absent") : `${c.note} / ${c.bareme}`,
                          c.observations,
                        ]
                          .filter(Boolean)
                          .join(" — ");
                        const classe = cn(
                          "rounded border px-2 py-0.5 text-xs tabular-nums",
                          c.absent ? "border-dashed border-border text-muted-foreground" : "border-border bg-background"
                        );
                        // Une colle notée se réclame par son évaluation ; une
                        // absence, par sa séance — comme toute absence.
                        const cible = c.absent ? (c.seanceId ? { nature: "absence" as const, objetId: c.seanceId } : null) : { nature: "colle" as const, objetId: c.id };
                        return reclamer && cible ? (
                          <button key={c.id} type="button" onClick={() => reclamer(cible)} title={`${titre} · ${t("reclamer")}`} className={cn(classe, "hover:border-primary")}>
                            {c.absent ? t("fiche_colle_abs") : c.note}
                          </button>
                        ) : (
                          <span key={c.id} title={titre} className={classe}>
                            {c.absent ? t("fiche_colle_abs") : c.note}
                          </span>
                        );
                      })}
                    </div>
                    {m.moyenne !== null && (
                      <span className="flex-none rounded bg-primary/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-primary" title={t("fiche_moyenne_colles_aide")}>
                        {m.moyenne}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </Bloc>
          )}

          {/* **Les quiz** (0.68) : leurs notes, à part — ni moyenne ni bulletin. */}
          {!!suivi.quiz?.length && (
            <Bloc titre={t("fiche_section_quiz")}>
              <div className="space-y-1">
                {suivi.quiz.map((q) => (
                  <div key={q.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-2 py-1.5 odd:bg-muted/40">
                    <span className="w-full sm:w-36 flex-none truncate text-sm font-medium">{q.matiere ?? "—"}</span>
                    <span className="min-w-0 flex-1 truncate text-sm" title={q.le}>{q.titre}</span>
                    {q.note !== null && <span className="flex-none rounded border border-border bg-background px-2 py-0.5 text-xs tabular-nums">{q.note}</span>}
                  </div>
                ))}
              </div>
            </Bloc>
          )}

          <Bloc titre={t("classes_section_absences")}>
            <div className="flex flex-wrap items-baseline gap-6 text-sm">
              <span className="tabular-nums">
                {t("classes_absences_justifiees", { n: suivi.absences.justifiees })}
              </span>
              <span
                className={cn(
                  "tabular-nums",
                  suivi.absences.nonJustifiees > 0 && "font-semibold text-destructive"
                )}
              >
                {t("classes_absences_non_justifiees", { n: suivi.absences.nonJustifiees })}
              </span>
            </div>
          </Bloc>
        </>
      )}
    </div>
  );
}

/**
 * **Un bloc de la fiche** — un intitulé en cartouche, puis son contenu.
 *
 * Le cartouche reprend la façon du bulletin : petites capitales, discrètes,
 * au-dessus de ce qu'elles nomment. C'est ce qui donne une hiérarchie sans
 * une ligne de prose (clause de forme, plan 0.11).
 *
 * **Il ne décide pas de sa propre absence** : c'est l'appelant qui écarte un
 * bloc dont rien n'est renseigné, parce que lui seul peut le savoir avant le
 * rendu.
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
 * **Une fiche se lit, elle ne se dépouille pas.**
 *
 * La première version étirait chaque intitulé et sa valeur aux deux bouts
 * d'une colonne : sur un écran large, « Classe » et « MPSI4 » se retrouvaient
 * séparés de six cents pixels de vide, et l'œil devait traverser la page pour
 * apparier deux mots. C'était un tableau qui débale des données.
 *
 * Ici la valeur se pose **sous son intitulé**, et les couples s'enchaînent au
 * fil de la largeur — la même façon que le bandeau du bulletin, qui se lit
 * bien sur papier pour la même raison. La valeur est à la **taille du
 * corps** : ce qu'on vient lire ne peut pas être plus petit que le reste.
 */
function Donnees({ valeurs }: { valeurs: DonneeDeFiche[] }) {
  const montrees = valeurs.filter((v) => v.valeur !== null && v.valeur !== "");

  if (montrees.length === 0) return null;

  return (
    <dl className="flex flex-wrap gap-x-10 gap-y-3">
      {montrees.map((v) => (
        <div key={v.libelle} className="min-w-[7rem]">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {v.libelle}
          </dt>
          <dd className={cn("text-sm", v.type === "nombre" && "tabular-nums")}>{v.valeur}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * **La section TIPE d'une fiche** (0.90, lot 8) — titre, matière,
 * encadrant, prochaine échéance ; les pièces restent sur la carte TIPE.
 */
export function blocTipe(s: SectionTipe, t: (cle: string) => string): BlocDeFiche {
  const p = s.prochaine;
  return {
    titre: t("theme_tipe"),
    donnees: [
      { libelle: t("tipe_titre"), valeur: s.titre },
      { libelle: t("champ_matiere"), valeur: s.matiere },
      { libelle: t("tipe_encadrant"), valeur: s.encadrant },
      {
        libelle: t("tipe_prochaine_echeance"),
        valeur: p
          ? `${p.libelle} · ${p.finLe.slice(8, 10)}/${p.finLe.slice(5, 7)} ${p.heureFin.slice(0, 5)}${p.sorte === "concours" ? ` · ${t("sorte_concours")}` : ""}`
          : null,
      },
    ],
  };
}
