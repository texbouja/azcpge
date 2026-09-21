"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Loader2, UserRoundCheck } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { ModaleAppel } from "@/components/sis/modale-appel";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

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
  /**
   * **Le filtre se pose en en-tête, il ne découpe pas d'office.**
   *
   * Ranger les DS par trimestre supposerait qu'on sait ce qu'on cherche ; le
   * filtre laisse la question ouverte. Il travaille sur la liste déjà
   * chargée — une année en porte quarante-neuf, pas quarante-neuf mille.
   */
  const [matiere, setMatiere] = useState("");
  const [classe, setClasse] = useState("");
  const [trimestre, setTrimestre] = useState("");
  const [reste, setReste] = useState("");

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

                {/* **Ce qui juge se règle ici**, pas à l'agenda : le poids du
                    devoir, et le barème une fois le sujet écrit. */}
                {etat.peutSaisir ? (
                  <Reglage devoir={d} onRegle={charger} />
                ) : (
                  <>
                    {d.bareme && (
                      <span
                        title={t("devoirs_bareme_aide")}
                        className="ms-auto text-xs tabular-nums text-muted-foreground"
                      >
                        /{d.bareme}
                      </span>
                    )}
                  </>
                )}

                {/* « 0 » seul ne dit rien : intacte, ou sans candidat ? Le
                    rapport dit où en est la correction. */}
                <span
                  title={t("devoirs_notes_aide")}
                  className={cn(
                    "text-xs tabular-nums",
                    d.attendues > 0 && d.notes >= d.attendues && "text-muted-foreground"
                  )}
                >
                  {d.notes} / {d.attendues}
                </span>
              </div>

              {deroule === d.id && <Feuille devoirId={d.id} onSaisi={charger} />}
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

/**
 * **Le poids et le barème, réglés sur la ligne.**
 *
 * Pas de fenêtre : ce sont deux nombres, et les ouvrir ailleurs ferait un
 * geste de plus pour ce qui se corrige d'un caractère. Ils partent à la
 * sortie du champ — on ne valide pas un chiffre qu'on vient de taper.
 */
function Reglage({ devoir, onRegle }: { devoir: Devoir; onRegle: () => void }) {
  const t = useTranslations("sis");
  const [bareme, setBareme] = useState(devoir.bareme ?? "");
  const [min20, setMin20] = useState(devoir.noteMin20 ?? "");
  const [max20, setMax20] = useState(devoir.noteMax20 ?? "");
  const [refuse, setRefuse] = useState(false);

  /**
   * **Le coefficient n'est plus ici.** Il se règle dans *Moyennes*, où l'on
   * voit son effet : sur une feuille d'épreuve, il ne dit rien. Ce qui reste
   * touche à la **correction de cette épreuve**, et se décide quand les copies
   * sont là.
   */
  const dejaLa: Record<string, string> = {
    bareme: devoir.bareme ?? "",
    noteMin20: devoir.noteMin20 ?? "",
    noteMax20: devoir.noteMax20 ?? "",
  };

  const poser = async (champ: keyof typeof dejaLa, valeur: string) => {
    if (valeur === dejaLa[champ]) return;

    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoir.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ [champ]: valeur }),
      });

      setRefuse(!r.ok);
      if (r.ok) onRegle();
    } catch {
      setRefuse(true);
    }
  };

  const champ = cn(
    "w-14 rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums text-end",
    refuse ? "border-red-500" : "border-border"
  );

  return (
    <span className="ms-auto inline-flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground">/</span>
      <input
        inputMode="decimal"
        value={bareme}
        title={t("devoirs_bareme_aide")}
        onChange={(e) => setBareme(e.target.value)}
        onBlur={() => poser("bareme", bareme)}
        className={champ}
      />
      {/* **La fourchette se règle où le barème se règle** : les deux se
          décident quand les copies sont là, pas à la programmation. */}
      <span className="text-xs text-muted-foreground">→</span>
      <input
        inputMode="decimal"
        value={min20}
        title={t("feuille_cible_aide")}
        onChange={(e) => setMin20(e.target.value)}
        onBlur={() => poser("noteMin20", min20)}
        className={champ}
      />
      <span className="text-xs text-muted-foreground">–</span>
      <input
        inputMode="decimal"
        value={max20}
        title={t("feuille_cible_aide")}
        onChange={(e) => setMax20(e.target.value)}
        onBlur={() => poser("noteMax20", max20)}
        className={champ}
      />
    </span>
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
function Feuille({ devoirId, onSaisi }: { devoirId: string; onSaisi: () => void }) {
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

  const poser = async (
    personneId: string,
    corps: { valeur?: string; absent?: boolean; correcteurId?: string }
  ) => {
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoirId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ personneId, ...corps }),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return;
      }

      await charger();
      // Le compte de la ligne repliée suit : il dit où en est la correction.
      onSaisi();
    } catch {
      setErreur("indisponible");
    }
  };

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
        <span title={t("feuille_saisies_aide")}>
          {feuille.saisies} / {feuille.attendues}
        </span>
        {feuille.absents > 0 && <span title={t("feuille_absents_aide")}>{feuille.absents}</span>}

        {/* **L'étendue constatée** — celle des copies, jamais celle du barème :
            une épreuve sur 40 dont personne n'a dépassé 20 s'harmonise sur ce
            que les copies disent. */}
        {feuille.etendue && (
          <span title={t("feuille_etendue_aide")}>
            {feuille.etendue.min} – {feuille.etendue.max} · {feuille.etendue.moyenne}
          </span>
        )}

        {feuille.cible && (
          <span title={t("feuille_cible_aide")}>
            → {feuille.cible.min} – {feuille.cible.max}
          </span>
        )}

        {/* Le refus se nomme : l'écran doit pouvoir dire pourquoi la colonne
            harmonisée est vide. */}
        {feuille.refusDHarmonisation && (
          <span className="text-destructive">{t(`erreur_${feuille.refusDHarmonisation}`)}</span>
        )}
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
            <span title={t("feuille_sur20_aide")} className="w-12 text-xs tabular-nums text-end">
              {l.sur20 ?? ""}
            </span>

            {feuille.peutSaisir ? (
              <CaseDeNote ligne={l} correcteurs={feuille.correcteurs} onPose={poser} />
            ) : (
              <>
                <span className="text-xs text-muted-foreground">
                  {feuille.correcteurs.find((c) => c.personneId === l.correcteurId)?.qui ?? ""}
                </span>
                <span className="text-xs tabular-nums">
                  {l.absent ? t("absent") : (l.valeur ?? "—")}
                </span>

                {/* **Le professeur signale, il ne corrige pas** (règle 2).
                    Le geste n'existe que sur une note qui existe. */}
                {feuille.peutRectifier && l.noteId && (
                  <Signalement ligne={l} onSignale={charger} />
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Une note, et l'absence à côté.
 *
 * **Vider le champ revient à « pas encore corrigé »** : la ligne s'en va. Ce
 * n'est pas un zéro, et ce n'est pas une absence — c'est une copie qui attend.
 */
function CaseDeNote({
  ligne,
  correcteurs,
  onPose,
}: {
  ligne: LigneDeNote;
  correcteurs: Array<{ personneId: string; qui: string }>;
  onPose: (
    personneId: string,
    corps: { valeur?: string; absent?: boolean; correcteurId?: string }
  ) => Promise<void>;
}) {
  const t = useTranslations("sis");
  const [valeur, setValeur] = useState(ligne.valeur ?? "");

  useEffect(() => {
    setValeur(ligne.valeur ?? "");
  }, [ligne.valeur]);

  return (
    <span className="inline-flex items-center gap-2">
      <input
        inputMode="decimal"
        value={valeur}
        disabled={ligne.absent}
        title={t("feuille_note_aide")}
        onChange={(e) => setValeur(e.target.value)}
        onBlur={() => {
          if (valeur !== (ligne.valeur ?? "")) onPose(ligne.personneId, { valeur });
        }}
        className={cn(
          "w-16 rounded-md border border-border bg-background px-2 py-1 text-sm tabular-nums text-end",
          "disabled:opacity-40"
        )}
      />

      {/* **Le correcteur se décide à la saisie**, sur la ligne (règle 26).
          La liste est la même pour toutes les copies : elles se brassent
          avant correction. */}
      <select
        value={ligne.correcteurId ?? ""}
        title={t("feuille_correcteur_aide")}
        onChange={(e) => onPose(ligne.personneId, { correcteurId: e.target.value })}
        className="w-36 rounded-md border border-border bg-background px-1.5 py-1 text-xs"
      >
        <option value="">{t("feuille_sans_correcteur")}</option>
        {correcteurs.map((c) => (
          <option key={c.personneId} value={c.personneId}>
            {c.qui}
          </option>
        ))}
      </select>

      {/* **L'absence ne se coche plus ici** (règle 33). Elle se constate à
          l'appel, dans l'en-tête du devoir : la case écrivait une absence
          hors du sous-système des absences — invisible aux justifications,
          au bilan, aux parents. Elle se **montre** encore, parce qu'elle
          explique un champ éteint. */}
      {ligne.absent && (
        <span className="text-xs text-destructive" title={t("feuille_absent_aide")}>
          {t("absent")}
        </span>
      )}
    </span>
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

    try {
      const r = await apiFetch(`/api/sis/rectifications/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ accepter }),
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

            {peutTrancher && (
              <span className="ms-auto inline-flex gap-2">
                <button
                  onClick={() => trancher(d.id, true)}
                  disabled={enCours === d.id}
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
