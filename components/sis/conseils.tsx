"use client";

import { OeilPdf } from "@/components/lms/lecture-pdf";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, FileDown, Link as LinkIcon, Loader2, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { Cloture } from "@/components/sis/cloture";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { toast } from "@/stores/toast-store";
import { cn } from "@/lib/utils";
import { useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/** Un PDF du conseil, lu dans la liseuse (0.37.3) : la même adresse que son lien. */
const pdfDe = (adresse: string) => async () => {
  const r = await apiFetch(adresse, { headers: getActiveAccountSlotHeaders() });
  if (!r.ok) throw new Error(String(r.status));
  return r.blob();
};

/**
 * **Le conseil de classe — un écran qui se tient sur du vivant** (règle 16).
 *
 * C'est un **carrousel** : un bulletin par écran, on avance élève par élève.
 * Les coefficients ne sont pas au premier plan — une entrée *Grille* dans
 * l'en-tête ouvre le catalogue, on en charge un jeu, il se déroule dans la
 * page, et il s'édite.
 *
 * **Préparé et réactif à la fois.** Les bulletins se chargent d'un coup, pour
 * qu'avancer et revenir soient instantanés devant une équipe ; et *Recalculer*
 * les reprend tous, parce qu'une note corrigée déplace des rangs. Rien n'est
 * figé : rien de ce qui se calcule ne se stocke (règle 3).
 */
interface Colonne {
  matiereId: string;
  matiere: string;
  coefficient: number;
  moyenne: number | null;
  rang: number | null;
  moyenneDeClasse: number | null;
  minimale: number | null;
  maximale: number | null;
  appreciation: string;
}

interface Bulletin {
  personneId: string;
  eleve: string;
  classeId: string;
  classe: string;
  matieres: Colonne[];
  moyenneGenerale: number | null;
  manquantes: string[];
  rangGeneral: number | null;
  absences: { justifiees: number; nonJustifiees: number };
  appreciation: string;
  decision: string | null;
  classeDestinationId: string | null;
}

interface Conseil {
  id: string;
  libelle: string;
  jour: string;
  annee: string;
  trimestre: number;
  etat: "delibere" | "attente_validations" | "clos";
  exception: boolean;
  classes: string[];
  filiere: string | null;
}

interface Etat {
  conseil: Conseil;
  enTete: Array<{ matiereId: string; matiere: string; coefficient: number }>;
  bulletins: Bulletin[];
  grilles: Array<{ id: string; libelle: string; ecole: string | null; aVerifier: boolean; parDefaut: boolean }>;
  destinations: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
  peutTenir: boolean;
}

/** Un conseil de la liste : un par trimestre et par niveau (0.04.13), ouvert ou non. */
interface Ligne {
  cle: string;
  niveau: string;
  libelle: string;
  classes: string[];
  filiere: string | null;
  trimestre: number | null;
  conseilId: string | null;
  etat: string | null;
  exception: boolean;
  matieres: number;
  closLe: string | null;
  decompte: { pourcentage: number; atteint: boolean; poidsAppele: number } | null;
}

export function Conseils() {
  const t = useTranslations("sis");
  const [liste, setListe] = useState<{ conseils: Ligne[]; peutTenir: boolean } | null>(null);
  const [ouvert, setOuvert] = useEtatFacultatifDeLEcran("conseil");
  /** Le conseil dont on regarde la clôture — l'écran de validation (règle 17). */
  const [clot, setClot] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/conseils", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      setListe((await r.json()) as { conseils: Ligne[]; peutTenir: boolean });
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const ouvrir = async (c: Ligne) => {
    const r = await apiFetch("/api/sis/conseils", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ trimestre: c.trimestre, niveau: c.niveau }),
    });

    if (!r.ok) {
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur(c.error ?? "indisponible");
      return;
    }

    const { id } = (await r.json()) as { id: string };
    await charger();
    setOuvert(id);
  };

  if (erreur && !liste) {
    return (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!liste) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (clot) {
    return <Cloture conseilId={clot} onFerme={() => { setClot(null); charger(); }} />;
  }

  if (ouvert) {
    return <Delibere conseilId={ouvert} onFerme={() => { setOuvert(null); charger(); }} />;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_conseils")}</span>
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {liste.conseils.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("conseils_aucun")}</p>
        ) : (
          <ul className="space-y-1">
            {liste.conseils.map((c) => (
              <li
                key={c.cle}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium">{c.libelle}</span>
                <span className="text-muted-foreground">{c.classes.join(" · ")}</span>

                {/* Une donnée, pas une phrase : l'état du conseil. */}
                {c.etat && (
                  <span
                    className={cn(
                      "rounded border px-1.5 py-0.5 text-xs",
                      c.etat === "clos" ? "border-border text-muted-foreground" : "border-primary/50 text-primary"
                    )}
                  >
                    {t(`conseils_etat_${c.etat}`)}
                  </span>
                )}

                {c.matieres > 0 && (
                  <span className="text-xs tabular-nums text-muted-foreground" title={t("conseils_matieres_aide")}>
                    {c.matieres}
                  </span>
                )}

                {/* Où en est la clôture — une donnée, pas une phrase. */}
                {c.decompte && c.decompte.poidsAppele > 0 && (
                  <span
                    className={cn("text-xs tabular-nums", c.decompte.atteint ? "text-primary" : "text-muted-foreground")}
                    title={t("cloture_seuil_aide")}
                  >
                    {Math.round(c.decompte.pourcentage)} %
                  </span>
                )}

                {c.conseilId ? (
                  <span className="ms-auto flex items-center gap-2">
                    <button
                      onClick={() => setClot(c.conseilId)}
                      title={t("cloture_aide")}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                    >
                      {t("cloture")}
                    </button>

                    <button
                      onClick={() => setOuvert(c.conseilId)}
                      className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                    >
                      {t("conseils_tenir")}
                    </button>
                  </span>
                ) : (
                  liste.peutTenir && (
                    <button
                      onClick={() => ouvrir(c)}
                      title={t("conseils_ouvrir_aide")}
                      className="ms-auto rounded-md border border-primary/50 px-2 py-1 text-xs text-primary hover:bg-primary/10"
                    >
                      {t("conseils_ouvrir")}
                    </button>
                  )
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** Le carrousel : un bulletin par écran, sur du rendu qui se recalcule. */
function Delibere({ conseilId, onFerme }: { conseilId: string; onFerme: () => void }) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [enTeteOuvert, setEnTeteOuvert] = useState(false);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/conseils/${conseilId}`, {
        headers: getActiveAccountSlotHeaders(),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, [conseilId]);

  useEffect(() => {
    charger();
  }, [charger]);

  const poser = useCallback(
    async (corps: Record<string, unknown>, rechargeTout = false) => {
      setEnCours(true);

      try {
        const r = await apiFetch(`/api/sis/conseils/${conseilId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify(corps),
        });

        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(c.error ?? "indisponible");
          return false;
        }

        setErreur(null);
        // **Un coefficient déplace tous les bulletins.** Une appréciation ne
        // déplace qu'elle : la recharger toute la page ferait clignoter un
        // écran qu'une équipe regarde.
        if (rechargeTout) await charger();
        return true;
      } catch {
        setErreur("indisponible");
        return false;
      } finally {
        setEnCours(false);
      }
    },
    [conseilId, charger]
  );

  const bulletin = useMemo(() => etat?.bulletins[index] ?? null, [etat, index]);

  if (erreur && !etat) {
    return (
      <div className="px-4 py-4 space-y-3">
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t(`erreur_${erreur}`)}
        </p>
        <button onClick={onFerme} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
          {t("retour")}
        </button>
      </div>
    );
  }

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { conseil } = etat;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <button onClick={onFerme} className="rounded-md p-1 text-muted-foreground hover:bg-muted" title={t("retour")}>
          <ChevronLeft className="w-4 h-4" />
        </button>

        <span className="text-base font-semibold">{conseil.libelle}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {t("devoirs_trimestre", { rang: conseil.trimestre })}
        </span>
        <span className="rounded border border-border px-1.5 py-0.5 text-xs">
          {t(`conseils_etat_${conseil.etat}`)}
        </span>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          {/* **Les coefficients ne sont pas au premier plan** (règle 16). */}
          <button
            onClick={() => setEnTeteOuvert((v) => !v)}
            title={t("conseils_grille_aide")}
            className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
          >
            {t("conseils_grille")} {etat.enTete.length > 0 && `· ${etat.enTete.length}`}
          </button>

          {/* Une note corrigée déplace des rangs : ce qu'on lit doit être vrai. */}
          <button
            onClick={charger}
            disabled={enCours}
            title={t("conseils_recalculer_aide")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", enCours && "animate-spin")} />
            {t("conseils_recalculer")}
          </button>

          {/* **Le lot, sans perdre l'individuel** : ce lien télécharge tous
              les bulletins du conseil en un seul PDF, composé en un seul
              appel Typst — le bouton par élève reste plus bas, sur chaque
              carte, pour vérifier une correction sans tout relancer.
              N'apparaît qu'une fois clos : avant, il n'y a rien de gelé à
              composer (§3 du plan). */}
          {etat.peutTenir && conseil.etat === "clos" && (
            <OeilPdf taille="xs" titre={t("conseils_bulletins_lot")} cle={`bulletins:${conseilId}`} nomDuFichier={`bulletins-${conseilId}.pdf`} charger={pdfDe(`/api/sis/conseils/${conseilId}/bulletins`)} className="border border-border" />
          )}
          {etat.peutTenir && conseil.etat === "clos" && (
            <a
              href={`/api/sis/conseils/${conseilId}/bulletins`}
              target="_blank"
              rel="noopener"
              title={t("conseils_bulletins_lot_aide")}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
            >
              <FileDown className="w-3.5 h-3.5" />
              {t("conseils_bulletins_lot")}
            </a>
          )}
        </div>
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      {enTeteOuvert && (
        <EnTete etat={etat} onPose={poser} />
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {!bulletin ? (
          <p className="text-sm text-muted-foreground">{t("conseils_sans_eleve")}</p>
        ) : (
          <BulletinVu
            bulletin={bulletin}
            conseil={conseil}
            conseilId={conseilId}
            destinations={etat.destinations}
            peutTenir={etat.peutTenir}
            onPose={poser}
          />
        )}
      </div>

      {/* Le carrousel : on avance élève par élève. */}
      {etat.bulletins.length > 0 && (
        <div className="flex items-center gap-3 border-t border-border px-4 py-2">
          <button
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            title={t("conseils_precedent")}
            className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="text-xs tabular-nums text-muted-foreground">
            {index + 1} / {etat.bulletins.length}
          </span>

          <button
            onClick={() => setIndex((i) => Math.min(etat.bulletins.length - 1, i + 1))}
            disabled={index >= etat.bulletins.length - 1}
            title={t("conseils_suivant")}
            className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <select
            value={index}
            onChange={(e) => setIndex(Number(e.target.value))}
            className="ms-auto max-w-56 rounded-md border border-border bg-background px-2 py-1 text-xs"
          >
            {etat.bulletins.map((b, i) => (
              <option key={b.personneId} value={i}>
                {b.classe} — {b.eleve}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}

/** L'en-tête : on charge une grille, elle se déroule, et elle s'édite. */
function EnTete({
  etat,
  onPose,
}: {
  etat: Etat;
  onPose: (corps: Record<string, unknown>, rechargeTout?: boolean) => Promise<boolean>;
}) {
  const t = useTranslations("sis");
  const [ajout, setAjout] = useState("");

  const absentes = etat.matieres.filter((m) => !etat.enTete.some((p) => p.matiereId === m.id));

  return (
    <div className="mx-4 mt-2 rounded-md border border-border p-3 space-y-2">
      {etat.peutTenir && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            defaultValue=""
            onChange={(e) => e.target.value && onPose({ baremeId: e.target.value }, true)}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="">{t("conseils_charger_grille")}</option>
            {etat.grilles.map((g) => (
              <option key={g.id} value={g.id}>
                {[g.ecole, g.libelle].filter(Boolean).join(" — ")}
                {g.parDefaut ? ` (${t("baremes_par_defaut").toLowerCase()})` : ""}
                {g.aVerifier ? " ·" : ""}
              </option>
            ))}
          </select>

          {etat.grilles.length === 0 && (
            <span className="text-xs text-muted-foreground">
              {etat.conseil.filiere ? t("conseils_sans_grille") : t("conseils_sans_filiere")}
            </span>
          )}
        </div>
      )}

      {etat.enTete.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("conseils_en_tete_vide")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {etat.enTete.map((p) => (
            <li key={p.matiereId} className="flex items-center gap-1.5 rounded border border-border px-2 py-1 text-xs">
              <span>{p.matiere}</span>

              {etat.peutTenir ? (
                <input
                  inputMode="decimal"
                  defaultValue={String(p.coefficient)}
                  title={t("conseils_coefficient_aide")}
                  onBlur={(e) => {
                    if (Number(e.target.value) !== p.coefficient)
                      onPose({ matiereId: p.matiereId, coefficient: e.target.value }, true);
                  }}
                  className="w-12 rounded border border-border bg-background px-1 py-0.5 tabular-nums text-center"
                />
              ) : (
                <span className="tabular-nums">×{p.coefficient}</span>
              )}

              {etat.peutTenir && (
                <button
                  onClick={() => onPose({ matiereId: p.matiereId, coefficient: null }, true)}
                  title={t("conseils_retirer_matiere_aide")}
                  className="text-muted-foreground hover:text-destructive"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* **La liste s'augmente autant qu'elle se corrige** (règle 12) : elle
          porte les matières que le centre enseigne, pas celles d'une école. */}
      {etat.peutTenir && absentes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={ajout}
            onChange={(e) => setAjout(e.target.value)}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs"
          >
            <option value="">{t("baremes_ajouter_matiere")}</option>
            {absentes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.nom}
              </option>
            ))}
          </select>

          <button
            onClick={async () => {
              if (!ajout) return;
              if (await onPose({ matiereId: ajout, coefficient: "1" }, true)) setAjout("");
            }}
            disabled={!ajout}
            className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            {t("baremes_ajouter_matiere_court")}
          </button>
        </div>
      )}
    </div>
  );
}

/** Un bulletin : six colonnes par matière, puis ce que le conseil écrit. */
function BulletinVu({
  bulletin,
  conseil,
  conseilId,
  destinations,
  peutTenir,
  onPose,
}: {
  bulletin: Bulletin;
  conseil: Conseil;
  conseilId: string;
  destinations: Array<{ id: string; nom: string }>;
  peutTenir: boolean;
  onPose: (corps: Record<string, unknown>, rechargeTout?: boolean) => Promise<boolean>;
}) {
  const t = useTranslations("sis");
  const [appreciation, setAppreciation] = useState(bulletin.appreciation);
  const [enJeton, setEnJeton] = useState(false);

  useEffect(() => {
    setAppreciation(bulletin.appreciation);
  }, [bulletin.personneId, bulletin.appreciation]);

  /**
   * **Poser un jeton, et le rendre** : le lien se copie dans le
   * presse-papiers pour être remis — en main propre, en attendant que le
   * chantier 0.04.1 décide d'un canal. Aucun envoi automatique n'a lieu ici.
   */
  const copierLeLien = async () => {
    setEnJeton(true);

    try {
      const r = await apiFetch(
        `/api/sis/conseils/${conseilId}/bulletin/jeton?eleve=${bulletin.personneId}`,
        { method: "POST", headers: getActiveAccountSlotHeaders() }
      );

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        toast.error(t(`erreur_${c.error ?? "indisponible"}`));
        return;
      }

      const { valeur } = (await r.json()) as { valeur: string; expireLe: string };
      const lien = `${window.location.origin}/api/sis/mon-bulletin/${valeur}`;

      await navigator.clipboard.writeText(lien);
      toast.success(t("conseils_lien_eleve_copie"));
    } catch {
      toast.error(t("erreur_indisponible"));
    } finally {
      setEnJeton(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-base font-semibold">{bulletin.eleve}</h3>
        <span className="text-sm text-muted-foreground">{bulletin.classe}</span>

        <span className="ms-auto text-sm tabular-nums" title={t("conseils_moyenne_generale_aide")}>
          {bulletin.moyenneGenerale ?? "—"}
        </span>
        {bulletin.rangGeneral && (
          <span className="text-xs tabular-nums text-muted-foreground">#{bulletin.rangGeneral}</span>
        )}

        {/* **Le bulletin est un document, pas une vue** (règle 20). Ce qu'on
            lit ici bouge ; ce qui sort de là s'imprime et se signe.
            N'apparaît qu'une fois clos : avant, rien n'est gelé à composer. */}
        {peutTenir && conseil.etat === "clos" && (
          <OeilPdf taille="xs" titre={t("conseils_bulletin")} cle={`bulletin:${conseilId}:${bulletin.personneId}`} nomDuFichier={`bulletin-${bulletin.personneId}.pdf`} charger={pdfDe(`/api/sis/conseils/${conseilId}/bulletin?eleve=${bulletin.personneId}`)} className="border border-border" />
        )}
        {peutTenir && conseil.etat === "clos" && (
          <a
            href={`/api/sis/conseils/${conseilId}/bulletin?eleve=${bulletin.personneId}`}
            target="_blank"
            rel="noopener"
            title={t("conseils_bulletin_aide")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
          >
            <FileDown className="w-3.5 h-3.5" />
            {t("conseils_bulletin")}
          </a>
        )}

        {/* **Seul l'élève ayant droit accède à son bulletin** (§3 du plan) :
            le lien pose un jeton à usage unique sur son propre compte, jamais
            une pièce jointe ni un envoi depuis ce poste-ci. */}
        {peutTenir && conseil.etat === "clos" && (
          <button
            onClick={copierLeLien}
            disabled={enJeton}
            title={t("conseils_lien_eleve_aide")}
            className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40"
          >
            {enJeton ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LinkIcon className="w-3.5 h-3.5" />}
            {t("conseils_lien_eleve")}
          </button>
        )}
      </div>

      {/* **Refus bruyant** (règle 14) : une matière de trop dans la liste sort
          du calcul tous les élèves qui ne l'ont pas. Il doit se voir, pas se
          lire dans une case vide. */}
      {bulletin.manquantes.length > 0 && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t("conseils_matieres_manquantes", { matieres: bulletin.manquantes.join(", ") })}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-muted-foreground">
              <th className="text-start font-normal py-1 pe-3 w-full">{t("conseils_matiere")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("conseils_coef")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("moyennes_colonne")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("conseils_rang")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("conseils_classe")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("conseils_min")}</th>
              <th className="px-2 py-1 font-normal whitespace-nowrap">{t("conseils_max")}</th>
            </tr>
          </thead>

          <tbody>
            {bulletin.matieres.map((m) => (
              <tr key={m.matiereId} className="border-t border-border align-top">
                <td className="py-1 pe-3">
                  <div>{m.matiere}</div>
                  {m.appreciation && (
                    <div className="text-xs text-muted-foreground whitespace-pre-wrap">{m.appreciation}</div>
                  )}
                </td>
                <td className="px-2 py-1 text-center tabular-nums text-muted-foreground">{m.coefficient}</td>
                <td className={cn("px-2 py-1 text-center tabular-nums", m.moyenne === null && "text-destructive")}>
                  {m.moyenne ?? "—"}
                </td>
                <td className="px-2 py-1 text-center tabular-nums text-muted-foreground">{m.rang ?? ""}</td>
                <td className="px-2 py-1 text-center tabular-nums text-muted-foreground">{m.moyenneDeClasse ?? ""}</td>
                <td className="px-2 py-1 text-center tabular-nums text-muted-foreground">{m.minimale ?? ""}</td>
                <td className="px-2 py-1 text-center tabular-nums text-muted-foreground">{m.maximale ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
        <span title={t("conseils_absences_aide")}>
          {t("conseils_absences", {
            justifiees: bulletin.absences.justifiees,
            nonJustifiees: bulletin.absences.nonJustifiees,
          })}
        </span>
      </div>

      {/* L'appréciation globale du conseil — celle du document entier. */}
      <div className="space-y-1">
        <span className="text-xs text-muted-foreground">{t("conseils_appreciation")}</span>

        {peutTenir ? (
          <textarea
            value={appreciation}
            rows={3}
            title={t("appreciations_champ_aide")}
            onChange={(e) => setAppreciation(e.target.value)}
            onBlur={() => {
              if (appreciation.trim() !== bulletin.appreciation.trim())
                onPose({ personneId: bulletin.personneId, appreciation });
            }}
            className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
          />
        ) : (
          <p className="text-sm whitespace-pre-wrap">{bulletin.appreciation || "—"}</p>
        )}
      </div>

      {/* **Au troisième trimestre seulement** (règle 25). */}
      {conseil.trimestre === 3 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{t("conseils_decision")}</span>

          <select
            value={bulletin.decision ?? ""}
            disabled={!peutTenir}
            onChange={(e) =>
              onPose(
                {
                  personneId: bulletin.personneId,
                  decision: e.target.value,
                  classeDestinationId: bulletin.classeDestinationId,
                },
                true
              )
            }
            className="rounded-md border border-border bg-background px-2 py-1 text-xs disabled:opacity-60"
          >
            <option value="">{t("conseils_decision_aucune")}</option>
            <option value="passe">{t("conseils_decision_passe")}</option>
            <option value="redouble">{t("conseils_decision_redouble")}</option>
            <option value="reoriente">{t("conseils_decision_reoriente")}</option>
          </select>

          {/* **La classe qui se forme n'est pas toujours celle du conseil**
              (règle 25) : une classe d'élite est transversale. */}
          {bulletin.decision === "passe" && (
            <select
              value={bulletin.classeDestinationId ?? ""}
              disabled={!peutTenir}
              onChange={(e) =>
                onPose(
                  {
                    personneId: bulletin.personneId,
                    decision: "passe",
                    classeDestinationId: e.target.value,
                  },
                  true
                )
              }
              className="rounded-md border border-border bg-background px-2 py-1 text-xs disabled:opacity-60"
            >
              <option value="">{t("conseils_destination")}</option>
              {destinations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
