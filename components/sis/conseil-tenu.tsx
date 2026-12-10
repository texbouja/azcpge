"use client";

import { useSisStore } from "@/stores/sis-store";
import { peutExporterLesNotes } from "@/lib/sis/export-des-notes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, FileDown, LayoutGrid, Link as LinkIcon, Loader2, Maximize2, RefreshCw, Rows3, X } from "lucide-react";
import { OeilPdf } from "@/components/lms/lecture-pdf";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { toast } from "@/stores/toast-store";
import { cn } from "@/lib/utils";
import { trierLesBulletins } from "@/lib/sis/conseil";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";

/**
 * **Le conseil tenu** (0.04.13 ; Sadik, 26 nov. 2026) — l'outil de travail qui
 * encadre le déroulement d'un conseil de classe.
 *
 * - **Tout se lit en direct** : chaque affichage relit la base ; *Actualiser*
 *   relit sans quitter l'élève en cours.
 * - **La grille de coefficients** se choisit en tête et vaut pour tous, dans
 *   les deux modes, et pour le bulletin.
 * - **Cartes** : un élève par écran, qu'on fait défiler ; une matière par
 *   ligne, ses rangs et ses repères de classe et de niveau ; l'appréciation
 *   globale s'écrit là.
 * - **Grille** : une ligne par élève, moyennes et rangs de chaque matière,
 *   puis la moyenne générale.
 *
 * Le mode, la classe et l'élève vivent dans l'adresse (0.11.1).
 */
interface Repere {
  moyenne: number;
  min: number;
  max: number;
}

interface Colonne {
  matiereId: string;
  matiere: string;
  coefficient: number;
  moyenne: number | null;
  /** Rang dans le niveau. */
  rang: number | null;
  rangDeClasse: number | null;
  /** Repère du niveau. */
  moyenneDeClasse: number | null;
  minimale: number | null;
  maximale: number | null;
  repereDeClasse: Repere | null;
  appreciation: string;
  dispense?: boolean;
  /** La matière dont la dispense reprend la moyenne (0.04.15). */
  reprise?: string;
}

interface Bulletin {
  personneId: string;
  eleve: string;
  triAlphabetique?: string;
  classeId: string;
  classe: string;
  matieres: Colonne[];
  moyenneGenerale: number | null;
  manquantes: string[];
  /** Rang général dans le niveau. */
  rangGeneral: number | null;
  rangGeneralDeClasse: number | null;
  repereGeneralDeClasse: Repere | null;
  absences: { justifiees: number; nonJustifiees: number };
  appreciation: string;
  decision: string | null;
  classeDestinationId: string | null;
}

interface Etat {
  conseil: {
    id: string;
    libelle: string;
    trimestre: number;
    etat: string;
    classeIds: Array<{ id: string; nom: string }>;
    baremeId: string | null;
    filiere: string | null;
  };
  enTete: Array<{ matiereId: string; matiere: string; matiereCourt?: string | null; coefficient: number }>;
  bulletins: Bulletin[];
  repereGeneralDuNiveau: Repere | null;
  grilles: Array<{ id: string; libelle: string; ecole: string | null; parDefaut: boolean }>;
  destinations: Array<{ id: string; nom: string }>;
  peutTenir: boolean;
  /** Recalculer et exporter : à qui tient le conseil. */
  direction?: boolean;
}

const pdfDe = (adresse: string) => async () => {
  const r = await apiFetch(adresse, { headers: getActiveAccountSlotHeaders() });
  if (!r.ok) throw new Error(String(r.status));
  return r.blob();
};

/** Un nombre de la grille, ou rien. */
const n = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export function ConseilTenu({ conseilId, onFerme, onCloture }: { conseilId: string; onFerme: () => void; onCloture: () => void }) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [mode, setMode] = useEtatDeLEcran("mode", "cartes");
  const [classe, setClasse] = useEtatDeLEcran("classe-conseil");
  const [eleve, setEleve] = useEtatDeLEcran("eleve");
  const tl = useTranslations("lms");
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (27 nov.).
  const exporte = useSisStore((s) => peutExporterLesNotes(s.session?.ecrans));
  /** **Le plein écran** (27 nov.), comme celui de l'éditeur : l'écran entier aux grilles ; Échap en sort. */
  const [plein, setPlein] = useState(false);
  useEffect(() => {
    if (!plein) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setPlein(false);
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  }, [plein]);
  // **Par classe**, cochée d'emblée : l'ordre d'origine ; le tri, quelle que soit sa colonne, joue dans chaque classe.
  const [parClasseLu, setParClasse] = useEtatDeLEcran("par-classe", "1");
  const parClasse = parClasseLu === "1";

  const charger = useCallback(async () => {
    setEnCours(true);
    try {
      const r = await apiFetch(`/api/sis/conseils/${conseilId}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }
      setErreur(null);
      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  }, [conseilId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const poser = useCallback(
    async (corps: Record<string, unknown>, recharger = false) => {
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
        if (recharger) await charger();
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

  const montres = useMemo(() => (etat?.bulletins ?? []).filter((b) => !classe || b.classeId === classe), [etat, classe]);

  const exporter = async (): Promise<ObtenuDExport> => {
    const q = new URLSearchParams();
    if (classe) q.set("classe", classe);
    const adresse = new URLSearchParams(window.location.search);
    const tri = adresse.get("tri-conseil");
    if (tri) q.set("tri", tri);
    if (adresse.get("par-classe") !== "0") q.set("par-classe", "1");
    const r = await apiFetch(`/api/sis/conseils/${conseilId}/export?${q}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return r.status === 404 ? "rien" : "echec";
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "conseil.xlsx";
    return { blob: await r.blob(), nom };
  };

  if (erreur && !etat) {
    return (
      <div className="space-y-3 px-4 py-4">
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
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { conseil } = etat;
  const clos = conseil.etat === "clos";
  const champ = "rounded-md border border-border bg-background px-2 py-1 text-sm";

  return (
    <div className={cn("flex h-full min-h-0 flex-col", plein && "fixed inset-0 z-50 bg-background")}>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <button onClick={onFerme} className="rounded-md p-1 text-muted-foreground hover:bg-muted" title={t("retour")} aria-label={t("retour")}>
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-base font-semibold">{conseil.libelle}</span>
        <span className="rounded border border-border px-1.5 py-0.5 text-xs">{t(`conseils_etat_${conseil.etat}`)}</span>
        <button onClick={onCloture} title={t("cloture_aide")} className="rounded-md border border-border px-2 py-1 text-xs hover:bg-muted sm:ms-auto">
          {t("cloture")}
        </button>
        {etat.peutTenir && clos && (
          <>
            <OeilPdf taille="xs" titre={t("conseils_bulletins_lot")} cle={`bulletins:${conseilId}`} nomDuFichier={`bulletins-${conseilId}.pdf`} charger={pdfDe(`/api/sis/conseils/${conseilId}/bulletins`)} className="border border-border" />
            <a href={`/api/sis/conseils/${conseilId}/bulletins`} target="_blank" rel="noopener" title={t("conseils_bulletins_lot_aide")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted">
              <FileDown className="h-3.5 w-3.5" />
              {t("conseils_bulletins_lot")}
            </a>
          </>
        )}
        <button
          type="button"
          onClick={() => setPlein((p) => !p)}
          title={tl(plein ? "md_quitter_plein_ecran" : "md_plein_ecran")}
          aria-label={tl(plein ? "md_quitter_plein_ecran" : "md_plein_ecran")}
          className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
        >
          {plein ? <X className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-4 pt-2">
        {/* La grille de coefficients : elle vaut pour tous, dans les deux modes, et pour le bulletin. */}
        <select
          value={conseil.baremeId ?? ""}
          disabled={!etat.peutTenir || clos || enCours}
          onChange={(e) => e.target.value && void poser({ baremeId: e.target.value }, true)}
          aria-label={t("conseils_grille")}
          title={t("conseils_grille_aide")}
          className={champ}
        >
          {!conseil.baremeId && <option value="">{etat.grilles.length ? t("conseils_charger_grille") : t("conseils_sans_grille")}</option>}
          {etat.grilles.map((g) => (
            <option key={g.id} value={g.id}>
              {[g.ecole, g.libelle].filter(Boolean).join(" — ")}
            </option>
          ))}
        </select>
        {conseil.classeIds.length > 1 && (
          <select value={classe} onChange={(e) => setClasse(e.target.value)} aria-label={t("conseils_classe")} className={champ}>
            <option value="">{t("conseils_toutes_classes")}</option>
            {conseil.classeIds.map((c) => (
              <option key={c.id} value={c.id}>{c.nom}</option>
            ))}
          </select>
        )}
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5">
          {(["cartes", "grille"] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m === "cartes" ? "" : m)}
              className={cn("inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs", (mode || "cartes") === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {m === "cartes" ? <Rows3 className="h-3.5 w-3.5" /> : <LayoutGrid className="h-3.5 w-3.5" />}
              {t(`conseils_mode_${m}`)}
            </button>
          ))}
        </div>
        {/* L'export de la grille : ce qu'elle montre, classe et tri compris (27 nov.). */}
        {exporte && (mode || "cartes") === "grille" && <MenuDExport obtenir={exporter} desactive={!montres.length} />}
        {etat.direction && <button onClick={() => void charger()} disabled={enCours} title={t("conseils_recalculer_aide")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40">
          <RefreshCw className={cn("h-3.5 w-3.5", enCours && "animate-spin")} />
          {t("conseils_recalculer")}
        </button>}
        {/* À l'extrémité de la ligne : il vaut quelle que soit la colonne du tri (27 nov.). */}
        {(mode || "cartes") === "grille" && conseil.classeIds.length > 1 && !classe && (
          <label className="ms-auto inline-flex items-center gap-1.5 text-xs" title={t("conseils_par_classe_aide")}>
            <input type="checkbox" checked={parClasse} onChange={(e) => setParClasse(e.target.checked ? "1" : "0")} className="h-3.5 w-3.5" />
            {t("conseils_par_classe")}
          </label>
        )}
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      {montres.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">{t("conseils_sans_eleve")}</p>
      ) : (mode || "cartes") === "grille" ? (
        <GrilleDuConseil
          etat={etat}
          bulletins={montres}
          parClasse={parClasse}
          onEleve={(id) => {
            setEleve(id);
            setMode("");
          }}
        />
      ) : (
        <Cartes etat={etat} bulletins={montres} eleve={eleve} onEleve={setEleve} conseilId={conseilId} onPose={poser} />
      )}
    </div>
  );
}

/** Le carrousel des cartes : flèches, clavier, glissé au téléphone. */
function Cartes({
  etat,
  bulletins,
  eleve,
  onEleve,
  conseilId,
  onPose,
}: {
  etat: Etat;
  bulletins: Bulletin[];
  eleve: string;
  onEleve: (id: string) => void;
  conseilId: string;
  onPose: (corps: Record<string, unknown>, recharger?: boolean) => Promise<boolean>;
}) {
  const t = useTranslations("sis");
  const trouve = bulletins.findIndex((b) => b.personneId === eleve);
  const index = trouve >= 0 ? trouve : 0;
  const bulletin = bulletins[index];
  const aller = useCallback((i: number) => onEleve(bulletins[Math.max(0, Math.min(bulletins.length - 1, i))].personneId), [bulletins, onEleve]);
  const depart = useRef<number | null>(null);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      const cible = e.target as HTMLElement | null;
      if (cible && /^(INPUT|TEXTAREA|SELECT)$/.test(cible.tagName)) return;
      if (e.key === "ArrowRight") aller(index + 1);
      if (e.key === "ArrowLeft") aller(index - 1);
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [aller, index]);

  return (
    <>
      <div
        className="min-h-0 flex-1 overflow-auto px-4 py-4"
        onTouchStart={(e) => (depart.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (depart.current === null) return;
          const dx = e.changedTouches[0].clientX - depart.current;
          depart.current = null;
          if (Math.abs(dx) > 60) aller(index + (dx < 0 ? 1 : -1));
        }}
      >
        <Carte key={bulletin.personneId} bulletin={bulletin} etat={etat} conseilId={conseilId} onPose={onPose} />
      </div>
      <div className="flex items-center gap-3 border-t border-border px-4 py-2">
        <button onClick={() => aller(index - 1)} disabled={index === 0} title={t("conseils_precedent")} aria-label={t("conseils_precedent")} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-xs tabular-nums text-muted-foreground">
          {index + 1} / {bulletins.length}
        </span>
        <button onClick={() => aller(index + 1)} disabled={index >= bulletins.length - 1} title={t("conseils_suivant")} aria-label={t("conseils_suivant")} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40">
          <ChevronRight className="h-4 w-4" />
        </button>
        <select value={bulletin.personneId} onChange={(e) => onEleve(e.target.value)} aria-label={t("conseils_eleve")} className="ms-auto max-w-56 rounded-md border border-border bg-background px-2 py-1 text-xs">
          {bulletins.map((b) => (
            <option key={b.personneId} value={b.personneId}>
              {b.classe} — {b.eleve}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

/** La carte d'un élève : une matière par ligne, ses rangs et repères ; puis ce que le conseil écrit. */
function Carte({
  bulletin,
  etat,
  conseilId,
  onPose,
}: {
  bulletin: Bulletin;
  etat: Etat;
  conseilId: string;
  onPose: (corps: Record<string, unknown>, recharger?: boolean) => Promise<boolean>;
}) {
  const t = useTranslations("sis");
  const { conseil } = etat;
  const clos = conseil.etat === "clos";
  const peutEcrire = etat.peutTenir && !clos;
  const [appreciation, setAppreciation] = useState(bulletin.appreciation);
  const [enJeton, setEnJeton] = useState(false);
  const th = "px-2 py-1 font-normal whitespace-nowrap";
  const td = "px-2 py-1 text-center tabular-nums";

  const copierLeLien = async () => {
    setEnJeton(true);
    try {
      const r = await apiFetch(`/api/sis/conseils/${conseilId}/bulletin/jeton?eleve=${bulletin.personneId}`, { method: "POST", headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        toast.error(t(`erreur_${c.error ?? "indisponible"}`));
        return;
      }
      const { valeur } = (await r.json()) as { valeur: string };
      await navigator.clipboard.writeText(`${window.location.origin}/api/sis/mon-bulletin/${valeur}`);
      toast.success(t("conseils_lien_eleve_copie"));
    } catch {
      toast.error(t("erreur_indisponible"));
    } finally {
      setEnJeton(false);
    }
  };

  const g = bulletin.repereGeneralDeClasse;
  const gn = etat.repereGeneralDuNiveau;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">{bulletin.eleve}</h3>
        <span className="text-sm text-muted-foreground">{bulletin.classe}</span>
        <span className="text-xs tabular-nums text-muted-foreground" title={t("conseils_absences_aide")}>
          {t("conseils_abs_justifiees")} {bulletin.absences.justifiees} · {t("conseils_abs_non_justifiees")} {bulletin.absences.nonJustifiees}
        </span>
        {etat.peutTenir && clos && (
          <span className="ms-auto flex items-center gap-2">
            <OeilPdf taille="xs" titre={t("conseils_bulletin")} cle={`bulletin:${conseilId}:${bulletin.personneId}`} nomDuFichier={`bulletin-${bulletin.personneId}.pdf`} charger={pdfDe(`/api/sis/conseils/${conseilId}/bulletin?eleve=${bulletin.personneId}`)} className="border border-border" />
            <button onClick={copierLeLien} disabled={enJeton} title={t("conseils_lien_eleve_aide")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted disabled:opacity-40">
              {enJeton ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LinkIcon className="h-3.5 w-3.5" />}
              {t("conseils_lien_eleve")}
            </button>
          </span>
        )}
      </div>

      {bulletin.manquantes.length > 0 && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t("conseils_matieres_manquantes", { matieres: bulletin.manquantes.join(", ") })}
        </p>
      )}

      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th rowSpan={2} className="sticky start-0 bg-muted px-2 py-1 text-start font-normal">{t("conseils_matiere")}</th>
              <th rowSpan={2} className={th}>{t("conseils_coef")}</th>
              <th rowSpan={2} className={th}>{t("moyennes_colonne")}</th>
              <th colSpan={2} className={th}>{t("conseils_rang")}</th>
              <th colSpan={3} className={cn(th, "border-s border-border")}>{t("conseils_classe")}</th>
              <th colSpan={3} className={cn(th, "border-s border-border")}>{t("conseils_niveau")}</th>
            </tr>
            <tr>
              <th className={th}>{t("conseils_classe_court")}</th>
              <th className={th}>{t("conseils_niveau_court")}</th>
              <th className={cn(th, "border-s border-border")}>{t("conseils_moy_court")}</th>
              <th className={th}>{t("conseils_min")}</th>
              <th className={th}>{t("conseils_max")}</th>
              <th className={cn(th, "border-s border-border")}>{t("conseils_moy_court")}</th>
              <th className={th}>{t("conseils_min")}</th>
              <th className={th}>{t("conseils_max")}</th>
            </tr>
          </thead>
          <tbody>
            {bulletin.matieres.map((m) => (
              <tr key={m.matiereId} className="border-t border-border align-top">
                <td className="sticky start-0 bg-background px-2 py-1">
                  {/* L'appréciation du professeur, repliée sur une ligne (Sadik, 26 nov.). */}
                  {m.appreciation ? (
                    <details>
                      <summary className="cursor-pointer whitespace-nowrap">{m.matiere}</summary>
                      <p className="max-w-[40ch] whitespace-pre-wrap py-1 text-xs text-muted-foreground">{m.appreciation}</p>
                    </details>
                  ) : (
                    <span className="whitespace-nowrap">{m.matiere}</span>
                  )}
                </td>
                <td className={cn(td, "text-muted-foreground")}>{m.coefficient}</td>
                <td className={cn(td, "font-medium", m.moyenne === null && !m.dispense && "text-destructive", m.reprise && "italic")} title={m.reprise ? t("conseils_reprise", { matiere: m.reprise }) : undefined}>
                  {m.dispense ? <span className="text-xs font-normal text-muted-foreground">{t("conseils_dispense")}</span> : (m.moyenne ?? "—")}
                </td>
                <td className={td}>{n(m.rangDeClasse)}</td>
                <td className={td}>{n(m.rang)}</td>
                <td className={cn(td, "border-s border-border text-muted-foreground")}>{n(m.repereDeClasse?.moyenne)}</td>
                <td className={cn(td, "text-muted-foreground")}>{n(m.repereDeClasse?.min)}</td>
                <td className={cn(td, "text-muted-foreground")}>{n(m.repereDeClasse?.max)}</td>
                <td className={cn(td, "border-s border-border text-muted-foreground")}>{n(m.moyenneDeClasse)}</td>
                <td className={cn(td, "text-muted-foreground")}>{n(m.minimale)}</td>
                <td className={cn(td, "text-muted-foreground")}>{n(m.maximale)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-border font-semibold">
              <td className="sticky start-0 bg-background px-2 py-1.5 whitespace-nowrap">{t("conseils_moyenne_generale")}</td>
              <td className={td} />
              <td className={cn(td, "text-primary")}>{bulletin.moyenneGenerale ?? "—"}</td>
              <td className={td}>{n(bulletin.rangGeneralDeClasse)}</td>
              <td className={td}>{n(bulletin.rangGeneral)}</td>
              <td className={cn(td, "border-s border-border font-normal text-muted-foreground")}>{n(g?.moyenne)}</td>
              <td className={cn(td, "font-normal text-muted-foreground")}>{n(g?.min)}</td>
              <td className={cn(td, "font-normal text-muted-foreground")}>{n(g?.max)}</td>
              <td className={cn(td, "border-s border-border font-normal text-muted-foreground")}>{n(gn?.moyenne)}</td>
              <td className={cn(td, "font-normal text-muted-foreground")}>{n(gn?.min)}</td>
              <td className={cn(td, "font-normal text-muted-foreground")}>{n(gn?.max)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <label className="block space-y-1">
        {/* L'intitulé sur sa ligne, le champ dessous (27 nov.). */}
        <span className="block text-xs text-muted-foreground">{t("conseils_appreciation")}</span>
        {peutEcrire ? (
          <textarea
            value={appreciation}
            rows={3}
            title={t("appreciations_champ_aide")}
            onChange={(e) => setAppreciation(e.target.value)}
            onBlur={() => {
              if (appreciation.trim() !== bulletin.appreciation.trim()) void onPose({ personneId: bulletin.personneId, appreciation });
            }}
            className="w-full max-w-[72ch] rounded-md border border-border bg-background px-2 py-1 text-sm"
          />
        ) : (
          <p className="max-w-[72ch] whitespace-pre-wrap text-sm">{bulletin.appreciation || "—"}</p>
        )}
      </label>

      {/* Au troisième trimestre seulement (règle 25). */}
      {conseil.trimestre === 3 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">{t("conseils_decision")}</span>
          <select
            value={bulletin.decision ?? ""}
            disabled={!peutEcrire}
            onChange={(e) => void onPose({ personneId: bulletin.personneId, decision: e.target.value, classeDestinationId: bulletin.classeDestinationId }, true)}
            className="rounded-md border border-border bg-background px-2 py-1 text-xs disabled:opacity-60"
          >
            <option value="">{t("conseils_decision_aucune")}</option>
            <option value="passe">{t("conseils_decision_passe")}</option>
            <option value="redouble">{t("conseils_decision_redouble")}</option>
            <option value="reoriente">{t("conseils_decision_reoriente")}</option>
          </select>
          {bulletin.decision === "passe" && (
            <select
              value={bulletin.classeDestinationId ?? ""}
              disabled={!peutEcrire}
              onChange={(e) => void onPose({ personneId: bulletin.personneId, decision: "passe", classeDestinationId: e.target.value }, true)}
              className="rounded-md border border-border bg-background px-2 py-1 text-xs disabled:opacity-60"
            >
              <option value="">{t("conseils_destination")}</option>
              {etat.destinations.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}

/** Le mode Grille : une ligne par élève, chaque matière et la moyenne générale avec leurs deux rangs. */
function GrilleDuConseil({ etat, bulletins: servis, parClasse, onEleve }: { etat: Etat; bulletins: Bulletin[]; parClasse: boolean; onEleve: (id: string) => void }) {
  const t = useTranslations("sis");
  const matieres = etat.enTete;
  const [tri, setTri] = useEtatDeLEcran("tri-conseil");
  const bulletins = useMemo(() => trierLesBulletins(servis, tri, parClasse), [servis, tri, parClasse]);
  /** Un clic trie, le suivant inverse : l'alphabet monte d'abord, une moyenne descend d'abord. */
  const trier = (cle: string) => {
    const [actuelle, sens] = tri.split(":");
    const premier = cle === "eleve" ? "asc" : "desc";
    setTri(`${cle}:${actuelle === cle ? (sens === "asc" ? "desc" : "asc") : premier}`);
  };
  const sensDe = (cle: string) => (tri.split(":")[0] === cle ? (tri.split(":")[1] as "asc" | "desc") : null);
  const th = "px-1.5 py-1 font-normal whitespace-nowrap";
  const td = "px-1.5 py-1 text-center tabular-nums";
  const sep = "border-s border-border";

  return (
    // **Un seul cadre défile, dans les deux sens** : l'en-tête y reste en haut, la colonne des élèves à gauche (27 nov.).
    <div className="flex min-h-0 flex-1 flex-col px-4 py-4">
      <div className="min-h-0 flex-1 overflow-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-20 bg-muted text-xs text-muted-foreground shadow-[0_1px_0_var(--color-border),0_4px_6px_-2px_rgb(0_0_0_/_0.18)]">
            <tr>
              <th rowSpan={2} className="sticky start-0 z-30 bg-muted px-2 py-1 text-start font-normal" aria-sort={sensDe("eleve") === "asc" ? "ascending" : sensDe("eleve") === "desc" ? "descending" : "none"}>
                <BoutonDeTri libelle={t("conseils_eleve")} sens={sensDe("eleve")} titre={t("conseils_trier_alpha")} onClick={() => trier("eleve")} />
              </th>
              {matieres.map((m) => (
                <th key={m.matiereId} colSpan={3} className={cn(th, sep)} title={`${m.matiere} — ${t("conseils_coef")} ${m.coefficient}`}>
                  <span className="font-semibold text-foreground">{m.matiereCourt || m.matiere}</span> <span className="text-[10px]">×{m.coefficient}</span>
                </th>
              ))}
              <th colSpan={3} className={cn(th, sep, "font-semibold text-foreground")}>{t("conseils_moyenne_generale")}</th>
            </tr>
            <tr>
              {[...matieres.map((m) => m.matiereId), "generale"].map((k) => (
                <FragmentDeTetes key={k} th={th} sep={sep} sens={sensDe(k)} onTri={() => trier(k)} />
              ))}
            </tr>
          </thead>
          <tbody>
            {bulletins.map((b) => (
              <tr key={b.personneId} className="border-t border-border hover:bg-muted/40">
                <td className="sticky start-0 z-10 bg-background px-2 py-1">
                  <button type="button" onClick={() => onEleve(b.personneId)} className="text-start hover:underline">
                    <span className="whitespace-nowrap font-medium">{b.eleve}</span>{" "}
                    <span className="text-xs text-muted-foreground">{b.classe}</span>
                  </button>
                </td>
                {matieres.map((p) => {
                  const m = b.matieres.find((x) => x.matiereId === p.matiereId);
                  return (
                    <FragmentDeCellules
                      key={p.matiereId}
                      td={td}
                      sep={sep}
                      moyenne={m?.dispense ? t("conseils_dispense_court") : n(m?.moyenne)}
                      titre={m?.reprise ? t("conseils_reprise", { matiere: m.reprise }) : undefined}
                      rangDeClasse={m?.rangDeClasse ?? null}
                      rang={m?.rang ?? null}
                    />
                  );
                })}
                <FragmentDeCellules td={td} sep={sep} moyenne={n(b.moyenneGenerale)} rangDeClasse={b.rangGeneralDeClasse} rang={b.rangGeneral} fort />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BoutonDeTri({ libelle, sens, titre, onClick }: { libelle: string; sens: "asc" | "desc" | null; titre: string; onClick: () => void }) {
  const Icone = sens === "asc" ? ArrowUp : sens === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <button type="button" onClick={onClick} title={titre} className={cn("inline-flex items-center gap-1 hover:text-foreground", sens && "text-foreground")}>
      {libelle}
      <Icone className={cn("h-3 w-3", !sens && "opacity-50")} />
    </button>
  );
}

function FragmentDeTetes({ th, sep, sens, onTri }: { th: string; sep: string; sens: "asc" | "desc" | null; onTri: () => void }) {
  const t = useTranslations("sis");
  return (
    <>
      <th className={cn(th, sep)} aria-sort={sens === "asc" ? "ascending" : sens === "desc" ? "descending" : "none"}>
        <BoutonDeTri libelle={t("conseils_moy_court")} sens={sens} titre={t("conseils_trier_moyenne")} onClick={onTri} />
      </th>
      <th className={th} title={t("conseils_rang_classe_aide")}>{t("conseils_classe_court")}</th>
      <th className={th} title={t("conseils_rang_niveau_aide")}>{t("conseils_niveau_court")}</th>
    </>
  );
}

function FragmentDeCellules({ td, sep, moyenne, rangDeClasse, rang, fort, titre }: { td: string; sep: string; moyenne: string; rangDeClasse: number | null; rang: number | null; fort?: boolean; titre?: string }) {
  return (
    <>
      <td className={cn(td, sep, fort ? "font-semibold text-primary" : "font-medium", titre && "italic")} title={titre}>{moyenne}</td>
      <td className={cn(td, "text-muted-foreground")}>{n(rangDeClasse)}</td>
      <td className={cn(td, "text-muted-foreground")}>{n(rang)}</td>
    </>
  );
}
