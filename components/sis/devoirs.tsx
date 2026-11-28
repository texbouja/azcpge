"use client";

import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Loader2, Pin, UserRoundCheck } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { ModaleAppel } from "@/components/sis/modale-appel";
import { SaisieDesNotes } from "@/components/sis/saisie-des-notes";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les devoirs du centre — ce qui est programmé, et ce qui est corrigé.**
 *
 * Rien ne se crée ici : un devoir **naît dans l'agenda** (chantier 0.04,
 * règle 6), avec ses classes cibles. Cet écran le lit, et c'est de là que la
 * saisie des notes partira.
 *
 * Ce qu'on y voit tient en une ligne par devoir : sa matière, son jour, son
 * trimestre — **déduit, jamais saisi** —, les classes qu'il vise, son barème,
 * son coefficient, et combien de copies sont entrées.
 */
interface Devoir {
  id: string;
  periodeId: string;
  libelle: string;
  jour: string;
  heureDebut: string;
  heureFin: string;
  matiereId: string | null;
  matiere: string | null;
  matiereCourt: string | null;
  /** `null` tant que les notes ne sont pas saisies. */
  bareme: string | null;
  coefficient: string;
  /** La fourchette d'arrivée de l'harmonisation, sur 20. */
  noteMin20: string | null;
  noteMax20: string | null;
  classes: string[];
  /** Les séances à appeler — une par classe (règle 33). Vide : pas à l'emploi du temps. */
  seanceIds: string[];
  /** Vrai quand **toutes** ont été appelées : une salle oubliée n'est pas un appel fait. */
  appelFait: boolean;
  classeIds: string[];
  /** Le rang du trimestre, ou `null` quand le devoir tombe hors année. */
  trimestre: number | null;
  notes: number;
  /** Combien de copies l'épreuve attend — l'effectif de ses classes. */
  attendues: number;
  /** `colles` : les notes sont la moyenne des colles du trimestre (0.22, lot 9). */
  source: string | null;
  /** Le jour du centre où l’épreuve a été rendue (0.04.4) ; `null` : à rendre. */
  renduLe: string | null;
}

interface Etat {
  annee: string;
  devoirs: Devoir[];
  peutSaisir: boolean;
  peutRectifier: boolean;
  /** La surveillance des DS revient à la scolarité (règle 33). */
  peutAppeler: boolean;
  sansPortee?: boolean;
}

export function Devoirs() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  /**
   * **Un seul DS déroulé à la fois.** Une filière porte vingt-neuf DS dans
   * l'année ; deux grilles ouvertes côte à côte, ce sont soixante lignes de
   * saisie sans savoir laquelle on remplit.
   */
  const [deroule, setDeroule] = useState<string | null>(null);
  /** Le devoir dont on relève l'appel — une fenêtre, jamais un écran. */
  const [appelOuvert, setAppelOuvert] = useState<Devoir | null>(null);
  /** Relit la feuille après un enregistrement. */
  const [lue, setLue] = useState(0);
  /**
   * **Le filtre se pose en en-tête, il ne découpe pas d'office.**
   *
   * Ranger les DS par trimestre supposerait qu'on sait ce qu'on cherche ; le
   * filtre laisse la question ouverte. Il travaille sur la liste déjà
   * chargée — une année en porte quarante-neuf, pas quarante-neuf mille.
   */
  const [matiere, setMatiere] = useEtatDeLEcran("matiere");
  const [classe, setClasse] = useEtatDeLEcran("classe");
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre");
  const [reste, setReste] = useEtatDeLEcran("reste");

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/devoirs", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (corps.error ?? "indisponible"));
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

  if (etat.sansPortee) {
    return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("devoirs_vide")}</p>;
  }

  // Les options viennent de ce qui est là : proposer une matière qu'aucun
  // devoir ne porte ferait chercher une liste vide.
  const matieres = [
    ...new Map(
      etat.devoirs.filter((d) => d.matiereId).map((d) => [d.matiereId!, d.matiere ?? d.matiereId!])
    ).entries()
  ].sort((a, b) => a[1].localeCompare(b[1]));
  const lesClasses = [...new Set(etat.devoirs.flatMap((d) => d.classes))].sort();
  const trimestres = [...new Set(etat.devoirs.map((d) => d.trimestre))].filter((r) => r !== null).sort();

  const montres = etat.devoirs.filter(
    (d) =>
      (!matiere || d.matiereId === matiere) &&
      (!classe || d.classes.includes(classe)) &&
      (!trimestre || String(d.trimestre) === trimestre) &&
      (!reste ||
        (reste === "a_corriger" ? d.notes < d.attendues : d.attendues > 0 && d.notes >= d.attendues))
  );

  const filtre = "rounded-md border border-border bg-background px-2 py-1 text-xs";

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_devoirs")}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{etat.annee}</span>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          <select value={matiere} onChange={(e) => setMatiere(e.target.value)} className={filtre}>
            <option value="">{t("filtre_toutes_matieres")}</option>
            {matieres.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </select>

          <select value={classe} onChange={(e) => setClasse(e.target.value)} className={filtre}>
            <option value="">{t("filtre_toutes_classes")}</option>
            {lesClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} className={filtre}>
            <option value="">{t("filtre_toute_annee")}</option>
            {trimestres.map((r) => (
              <option key={r} value={String(r)}>
                {t("devoirs_trimestre", { rang: r })}
              </option>
            ))}
          </select>

          {/* C'est la question qu'on pose neuf fois sur dix devant la liste. */}
          <select value={reste} onChange={(e) => setReste(e.target.value)} className={filtre}>
            <option value="">{t("filtre_tout_etat")}</option>
            <option value="a_corriger">{t("filtre_a_corriger")}</option>
            <option value="corriges">{t("filtre_corriges")}</option>
          </select>

          {montres.length !== etat.devoirs.length && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {montres.length} / {etat.devoirs.length}
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-4">
        {/* **Ce qui attend un arbitrage passe devant.** Une demande en
            souffrance bloque un élève qui conteste sa note ; l'enterrer dans
            la liste reviendrait à ne pas la traiter. */}
        <AArbitrer onTranche={charger} />

        {montres.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {etat.devoirs.length === 0 ? t("devoirs_aucun") : t("filtre_sans_reponse")}
          </p>
        ) : (
          <ul className="space-y-1">
            {montres.map((d) => (
              <li key={d.id} className="rounded-md border border-border">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-sm">
                <button
                  onClick={() => setDeroule((ouvert) => (ouvert === d.id ? null : d.id))}
                  title={t(deroule === d.id ? "devoirs_replier" : "devoirs_derouler")}
                  aria-expanded={deroule === d.id}
                  className="-ms-1 rounded-md p-1 text-muted-foreground hover:bg-muted"
                >
                  {deroule === d.id ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                </button>

                <span className="font-medium">{d.matiereCourt ?? d.matiere ?? "—"}</span>
                <span className="text-muted-foreground tabular-nums">{d.jour}</span>

                {/* Déduit de la date, jamais saisi : hors année, on le dit. */}
                <span
                  title={t("devoirs_trimestre_aide")}
                  className={cn("text-xs tabular-nums", d.trimestre === null && "text-destructive")}
                >
                  {d.trimestre === null ? t("devoirs_hors_annee") : t("devoirs_trimestre", { rang: d.trimestre })}
                </span>

                <span className="text-muted-foreground">{d.classes.join(" · ") || "—"}</span>

                {/* **L'appel du devoir** (règle 33). Pendant un DS la
                    surveillance revient à la scolarité : les professeurs n'y
                    assistent pas, et c'est elle qui relève les absents. Le
                    geste appartient au devoir, pas à l'écran des absences. */}
                {etat.peutAppeler && (
                  <button
                    onClick={() => setAppelOuvert(d)}
                    disabled={d.seanceIds.length === 0}
                    title={t(d.seanceIds.length === 0 ? "devoirs_appel_sans_seance" : "devoirs_appel_aide")}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs",
                      "disabled:opacity-40",
                      d.appelFait ? "border-border hover:bg-muted" : "border-primary/50 text-primary hover:bg-primary/10"
                    )}
                  >
                    <UserRoundCheck className="w-3.5 h-3.5" />
                    {t(d.appelFait ? "absences_appel_refaire" : "absences_appel_faire")}
                  </button>
                )}

                {d.bareme && (
                  <span title={t("devoirs_bareme_aide")} className="ms-auto text-xs tabular-nums text-muted-foreground">
                    /{d.bareme}
                  </span>
                )}

                {/* « 0 » seul ne dit rien : intacte, ou sans candidat ? Le
                    rapport dit où en est la correction. Un devoir « Colles »
                    n'a pas de copies : il le dit à leur place. */}
                {d.source === "colles" ? (
                  <span title={t("devoirs_source_colles_aide")} className="text-xs text-muted-foreground">
                    {t("devoirs_source_colles")}
                  </span>
                ) : (
                <span
                  title={t("devoirs_notes_aide")}
                  className={cn(
                    "text-xs tabular-nums",
                    d.attendues > 0 && d.notes >= d.attendues && "text-muted-foreground"
                  )}
                >
                  {d.notes} / {d.attendues}
                </span>
                )}
                {d.renduLe && (
                  <span title={t("devoirs_rendue_aide")} className="text-xs text-primary tabular-nums">
                    {t("devoirs_rendue", { jour: d.renduLe })}
                  </span>
                )}
              </div>

              {/* Le détour « un DS prend la moyenne des colles » est retiré (0.04.14) : la colonne « Colle »
                  de chaque matière se pose d'elle-même. */}
              {deroule === d.id && etat.peutSaisir && d.source !== "colles" && (
                <SaisieDesNotes
                  devoirId={d.id}
                  libelle={d.libelle}
                  reglageInitial={{ bareme: d.bareme ?? "", noteMin20: d.noteMin20 ?? "", noteMax20: d.noteMax20 ?? "" }}
                  rendu={d.renduLe !== null}
                  copies={{ saisies: d.notes, attendues: d.attendues }}
                  onEnregistre={() => {
                    charger();
                    setLue((n) => n + 1);
                  }}
                />
              )}
              {/* La grille unique (0.13.6) : qui saisit y lit aussi /20 et rang ; la feuille reste à qui lit seulement. */}
              {deroule === d.id && d.source !== "colles" && !etat.peutSaisir && <Feuille key={lue} devoirId={d.id} />}
              {deroule === d.id && d.source === "colles" && etat.peutSaisir && <NotesDeLaDirection devoirId={d.id} />}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* **L'appel du devoir, en fenêtre** : on l'ouvre, on valide ou on
          annule, elle se referme et l'écran reprend. Une section par classe,
          parce qu'un surveillant tient une salle à la fois (règle 33). */}
      {appelOuvert && (
        <ModaleAppel
          seanceIds={appelOuvert.seanceIds}
          titre={`${appelOuvert.matiereCourt ?? appelOuvert.matiere ?? ""} — ${appelOuvert.jour}`}
          onFerme={() => setAppelOuvert(null)}
          onValide={() => {
            setAppelOuvert(null);
            charger();
          }}
        />
      )}
    </div>
  );
}

interface LigneDeNote {
  personneId: string;
  eleve: string;
  classe: string;
  classeId: string;
  /** `null` : pas encore corrigé. Ce n'est pas la même chose qu'absent. */
  valeur: string | null;
  absent: boolean;
  /** Qui a corrigé cette copie — décidé à la saisie, ligne par ligne. */
  correcteurId: string | null;
  /** `null` tant que rien n'est saisi : il n'y a alors rien à contester. */
  noteId: string | null;
  contestee: boolean;
  /** Recalculée à chaque lecture, jamais stockée (règle 3). */
  sur20: number | null;
  /** Un absent n'a pas de rang (règle 5). */
  rang: number | null;
  /** Fixée à la main (0.13.7). */
  fixee?: boolean;
}

interface FeuilleChargee {
  lignes: LigneDeNote[];
  attendues: number;
  saisies: number;
  absents: number;
  /**
   * **La liste fermée, la même pour toutes les copies** : les copies
   * s'anonymisent et se brassent avant correction, donc le professeur de MP1
   * corrige des copies de MP2.
   */
  correcteurs: Array<{ personneId: string; qui: string }>;
  /** L'étendue constatée — celle des copies, pas celle du barème. */
  etendue: { min: number; max: number; moyenne: number; copies: number } | null;
  cible: { min: number; max: number } | null;
  refusDHarmonisation: string | null;
  peutSaisir: boolean;
  peutRectifier: boolean;
}

/**
 * **La feuille d'un devoir — l'épreuve entière.**
 *
 * Tous les élèves de toutes les classes visées, et non ceux d'une seule :
 * l'harmonisation porte sur l'épreuve entière (règle 4), et saisir classe par
 * classe donnerait autant d'échelles que de classes.
 *
 * **La ligne naît à la première saisie** (règle 9). Tant qu'on n'a rien écrit,
 * il n'y a rien en base — et c'est ce qui distingue *pas encore corrigé* de
 * *copie non rendue*.
 */
/**
 * **Les notes que pose la direction** sur un devoir « Colles » (0.22,
 * lot 7.1) : pour l'élève sans aucune colle notée sur le trimestre, et lui
 * seul — la moyenne de colles fait la note de tous les autres. Rien ne se
 * rend pour qui n'est pas de la direction (404).
 */
function NotesDeLaDirection({ devoirId }: { devoirId: string }) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<{ notees: number; sansNote: Array<{ personneId: string; eleve: string; classe: string; note: string | null }> } | null>(null);
  const [saisies, setSaisies] = useState<Record<string, string>>({});
  const [fautif, setFautif] = useState<string | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/sis/devoirs/${devoirId}/colles`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return setEtat(null);
    const corps = (await r.json()) as NonNullable<typeof etat>;
    setEtat(corps);
    setSaisies(Object.fromEntries(corps.sansNote.map((e) => [e.personneId, e.note ?? ""])));
  }, [devoirId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (!etat) return null;

  const poser = async (personneId: string) => {
    const brute = (saisies[personneId] ?? "").trim().replace(",", ".");
    const n = Number(brute);
    if (brute !== "" && (!Number.isFinite(n) || n < 0 || n > 20)) return setFautif(personneId);
    setFautif(null);
    const r = await apiFetch(`/api/sis/devoirs/${devoirId}/notes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ personneId, valeur: brute === "" ? null : n }),
    });
    if (!r.ok) setFautif(personneId);
  };

  return (
    <div className="space-y-1 border-t border-border px-3 py-2 text-sm">
      <p className="text-xs tabular-nums text-muted-foreground">{t("devoirs_colles_notees", { n: etat.notees })}</p>
      {etat.sansNote.map((e) => (
        <label key={e.personneId} className="flex items-center gap-3" title={t("devoirs_colles_sans_note_aide")}>
          <span className="min-w-0 flex-1 truncate">{e.eleve}</span>
          <span className="text-xs text-muted-foreground">{e.classe}</span>
          <input
            type="text"
            inputMode="decimal"
            value={saisies[e.personneId] ?? ""}
            onChange={(x) => setSaisies((s) => ({ ...s, [e.personneId]: x.target.value }))}
            onBlur={() => void poser(e.personneId)}
            aria-invalid={fautif === e.personneId}
            className={cn("w-16 rounded-md border bg-background px-2 py-1 text-end tabular-nums", fautif === e.personneId ? "border-red-500" : "border-border")}
          />
          <span className="w-8 text-xs text-muted-foreground">/ 20</span>
        </label>
      ))}
    </div>
  );
}

function Feuille({ devoirId }: { devoirId: string }) {
  const t = useTranslations("sis");
  const [feuille, setFeuille] = useState<FeuilleChargee | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoirId}/notes`, {
        headers: getActiveAccountSlotHeaders(),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return;
      }

      setFeuille((await r.json()) as FeuilleChargee);
    } catch {
      setErreur("indisponible");
    }
  }, [devoirId]);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) {
    return (
      <p role="alert" className="mx-3 mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!feuille) {
    return (
      <div className="flex justify-center py-6">
        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="border-t border-border">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-xs text-muted-foreground tabular-nums">
        {/* Chaque chiffre porte son nom, court : une donnée, pas une phrase (28 nov.). */}
        <span title={t("feuille_saisies_aide")}>{t("feuille_copies", { n: feuille.saisies, total: feuille.attendues })}</span>
        {feuille.absents > 0 && <span title={t("feuille_absents_aide")}>{t("feuille_absents", { n: feuille.absents })}</span>}

        {/* **L'étendue constatée** — celle des copies, jamais celle du barème :
            une épreuve sur 40 dont personne n'a dépassé 20 s'harmonise sur ce
            que les copies disent. */}
        {feuille.etendue && (
          <span title={t("feuille_etendue_aide")}>
            {t("feuille_brut", { min: feuille.etendue.min, max: feuille.etendue.max, moyenne: feuille.etendue.moyenne })}
          </span>
        )}

        {feuille.cible && (
          <span title={t("feuille_cible_aide")}>
            {t("feuille_sur20", { min: feuille.cible.min, max: feuille.cible.max })}
          </span>
        )}

        {/* Le refus se nomme : l'écran doit pouvoir dire pourquoi la colonne
            harmonisée est vide. */}
        {feuille.refusDHarmonisation && (
          <span className="text-destructive">{t(`erreur_${feuille.refusDHarmonisation}`)}</span>
        )}
      </div>

      {/* Les colonnes se nomment une fois, en tête. */}
      <div className="hidden items-center gap-x-3 border-b border-border px-3 pb-1 text-[11px] text-muted-foreground sm:flex">
        <span className="hidden w-14 shrink-0 sm:block" />
        <span className="min-w-32 flex-1">{t("feuille_col_eleve")}</span>
        <span className="w-8" title={t("feuille_rang_aide")}>{t("feuille_col_rang")}</span>
        <span className="w-12 text-end" title={t("feuille_sur20_aide")}>{t("feuille_col_sur20")}</span>
        <span className="w-28" title={t("feuille_correcteur_aide")}>{t("feuille_col_correcteur")}</span>
        <span className="w-12 text-end">{t("feuille_col_brut")}</span>
      </div>
      <ul>
        {feuille.lignes.map((l, i) => (
          <li
            key={l.personneId}
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 text-sm",
              // La classe ne se répète pas à chaque ligne : elle se voit au
              // changement, là où elle apprend quelque chose.
              i > 0 && feuille.lignes[i - 1].classe !== l.classe && "border-t border-border"
            )}
          >
            {/* **La classe prend sa propre ligne sur un téléphone.** En
                colonne, elle réservait 3,5 rem sur *chaque* ligne pour un
                texte qui n'apparaît qu'au changement de classe — de la place
                perdue là où il y en a le moins. Au-dessus de `sm`, la colonne
                reprend : l'espace y est disponible et l'œil suit mieux. */}
            {(i === 0 || feuille.lignes[i - 1].classe !== l.classe) && (
              <span className="w-full sm:hidden text-xs font-medium text-muted-foreground">
                {l.classe}
              </span>
            )}
            <span className="hidden sm:block w-14 shrink-0 text-xs text-muted-foreground">
              {i === 0 || feuille.lignes[i - 1].classe !== l.classe ? l.classe : ""}
            </span>
            <span className="flex-1 min-w-32">{l.eleve}</span>

            {/* Calculées à chaque lecture, jamais stockées. */}
            <span title={t("feuille_rang_aide")} className="w-8 text-xs tabular-nums text-muted-foreground">
              {l.rang ?? ""}
            </span>
            <span title={l.fixee ? t("feuille_sur20_fixee") : t("feuille_sur20_aide")} className={cn("inline-flex w-12 items-center justify-end gap-0.5 text-xs tabular-nums", l.fixee && "text-amber-700 dark:text-amber-400")}>
              {l.fixee && <Pin className="h-3 w-3" aria-hidden />}
              {l.sur20 ?? ""}
            </span>

            <span className="w-28 truncate text-xs text-muted-foreground">
              {feuille.correcteurs.find((c) => c.personneId === l.correcteurId)?.qui ?? ""}
            </span>
            <span className="w-12 text-end text-xs tabular-nums">{l.absent ? t("absent") : (l.valeur ?? "—")}</span>

            {/* **Le professeur signale, il ne corrige pas** (règle 2).
                Le geste n'existe que sur une note qui existe. */}
            {feuille.peutRectifier && l.noteId && <Signalement ligne={l} onSignale={charger} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * **Signaler une note qu'on croit fausse** (règle 2).
 *
 * Le professeur ne corrige pas : il dit ce qu'il croit juste, la scolarité
 * tranche. Deux personnes qui corrigent la même note finissent par se
 * contredire, et le conflit se règle entre humains, pas entre versions.
 *
 * Tant que rien n'est tranché, **la note affichée ne bouge pas** : c'est celle
 * qui compte.
 */
function Signalement({ ligne, onSignale }: { ligne: LigneDeNote; onSignale: () => void }) {
  const t = useTranslations("sis");
  const { dialogProps: avertissement, confirm: avertir } = useConfirmDialog();
  const [ouvert, setOuvert] = useState(false);
  const [valeur, setValeur] = useState("");
  const [motif, setMotif] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  if (ligne.contestee) {
    return (
      <span title={t("rectif_en_attente_aide")} className="text-xs text-muted-foreground">
        {t("rectif_en_attente")}
      </span>
    );
  }

  if (!ouvert) {
    return (
      <button
        onClick={() => setOuvert(true)}
        title={t("rectif_signaler_aide")}
        className="rounded-md border border-border px-2 py-0.5 text-xs hover:bg-muted"
      >
        {t("rectif_signaler")}
      </button>
    );
  }

  const envoyer = async () => {
    // La demande part au professeur et ne se retire pas (0.96).
    if (!(await avertir({ title: t("rectif_avertir_titre"), message: t("rectif_avertir"), confirmText: t("rectif_envoyer") }))) return;
    setEnCours(true);
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/rectifications", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ noteId: ligne.noteId, valeurProposee: valeur, motif }),
      });

      if (r.ok) {
        setOuvert(false);
        onSignale();
        return;
      }

      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur(c.error ?? "indisponible");
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <ConfirmDialog {...avertissement} />
      <input
        inputMode="decimal"
        value={valeur}
        autoFocus
        title={t("rectif_valeur_aide")}
        onChange={(e) => setValeur(e.target.value)}
        className="w-16 rounded-md border border-border bg-background px-2 py-0.5 text-xs tabular-nums text-end"
      />
      <input
        value={motif}
        placeholder={t("rectif_motif")}
        onChange={(e) => setMotif(e.target.value)}
        className="w-40 rounded-md border border-border bg-background px-2 py-0.5 text-xs"
      />
      <button
        onClick={envoyer}
        disabled={enCours}
        className="rounded-md bg-primary px-2 py-0.5 text-xs text-primary-foreground disabled:opacity-60"
      >
        {t("rectif_envoyer")}
      </button>
      <button onClick={() => setOuvert(false)} className="rounded-md px-2 py-0.5 text-xs hover:bg-muted">
        {t("annuler")}
      </button>
      {erreur && <span className="text-xs text-destructive">{t(`erreur_${erreur}`)}</span>}
    </span>
  );
}

interface Demande {
  id: string;
  libelle: string;
  jour: string;
  matiere: string | null;
  classe: string;
  eleve: string;
  actuelle: string | null;
  actuelleAbsente: boolean;
  proposee: string | null;
  proposeeAbsente: boolean;
  motif: string | null;
  par: string;
  rendue: boolean;
}

/**
 * **Les demandes de rectification qui attendent** (règle 2).
 *
 * La scolarité tranche : elle accepte — et la note prend la valeur demandée —
 * ou elle refuse, et la note ne bouge pas. Dans les deux cas la demande reste
 * en base : c'est la trace du désaccord.
 *
 * La section ne se rend pas quand il n'y a rien : une rubrique vide annoncerait
 * un travail qui n'existe pas.
 */
function AArbitrer({ onTranche }: { onTranche: () => void }) {
  const t = useTranslations("sis");
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [peutTrancher, setPeutTrancher] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  /** Le motif écrit pour l'élève, par demande — sur une épreuve rendue (0.04.4). */
  const [motifs, setMotifs] = useState<Record<string, string>>({});

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/rectifications", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return;

      const c = (await r.json()) as { rectifications: Demande[]; peutTrancher: boolean };
      setDemandes(c.rectifications ?? []);
      setPeutTrancher(c.peutTrancher);
    } catch {
      // Une section annexe qui échoue ne doit pas emporter l'écran.
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const trancher = async (id: string, accepter: boolean) => {
    setEnCours(id);
    const demande = demandes.find((x) => x.id === id);
    const motif = motifs[id] ?? demande?.motif ?? "";

    try {
      const r = await apiFetch(`/api/sis/rectifications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ accepter, motif: accepter && demande?.rendue ? motif : undefined }),
      });

      if (r.ok) {
        await charger();
        onTranche();
      }
    } finally {
      setEnCours(null);
    }
  };

  if (demandes.length === 0) return null;

  const dit = (valeur: string | null, absente: boolean) => (absente ? t("absent") : (valeur ?? "—"));

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{t("rectif_a_arbitrer")}</h3>

      <ul className="space-y-1">
        {demandes.map((d) => (
          <li
            key={d.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2 text-sm"
          >
            <span className="font-medium">{d.eleve}</span>
            <span className="text-xs text-muted-foreground">{d.classe}</span>
            <span className="text-xs text-muted-foreground">{d.matiere ?? d.libelle}</span>
            <span className="text-xs text-muted-foreground tabular-nums">{d.jour}</span>

            <span className="tabular-nums">
              {dit(d.actuelle, d.actuelleAbsente)} → {dit(d.proposee, d.proposeeAbsente)}
            </span>

            {d.motif && <span className="text-xs text-muted-foreground">{d.motif}</span>}
            <span className="text-xs text-muted-foreground">{d.par}</span>

            {peutTrancher && d.rendue && (
              <input
                value={motifs[d.id] ?? d.motif ?? ""}
                onChange={(e) => setMotifs((m) => ({ ...m, [d.id]: e.target.value }))}
                placeholder={t("notes_motif")}
                title={t("notes_motif_aide")}
                maxLength={1000}
                className="w-full rounded-md border border-border bg-background px-2 py-1 text-xs"
              />
            )}

            {peutTrancher && (
              <span className="ms-auto inline-flex gap-2">
                <button
                  onClick={() => trancher(d.id, true)}
                  disabled={enCours === d.id || (d.rendue && !(motifs[d.id] ?? d.motif ?? "").trim())}
                  className="rounded-md bg-primary px-2 py-1 text-xs text-primary-foreground disabled:opacity-60"
                >
                  {t("rectif_accepter")}
                </button>
                <button
                  onClick={() => trancher(d.id, false)}
                  disabled={enCours === d.id}
                  className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-60"
                >
                  {t("rectif_refuser")}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
