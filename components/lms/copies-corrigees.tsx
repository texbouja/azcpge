"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Clock, Download, Eye, FileDown, Loader2, Plus, RefreshCw, Save, Search, Trash2, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { LecturePdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { ImportDeCopies } from "@/components/lms/import-de-copies";
import { AjoutDeNotes } from "@/components/lms/ajout-de-notes";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { tailleAffichee } from "@/lib/lms/affichage";
import type { CopieDuDevoir, Depot, EleveDuDevoir, Fourchette } from "@/lib/lms/copies-corrigees";
import { useEtatDeLEcran, useListeDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { etendue, pourAfficher, type Copie } from "@/lib/sis/calcul";
import { cn } from "@/lib/utils";
import { normaliser } from "@/lib/lms/recherche-programme";
import { baremeDuDocument, notesDuDevoir, type QuestionDuReleve } from "@/lib/lms/releve-des-copies";

/**
 * **Le relevé du correcteur** (chantier 0.99, lots 5 et 6) — dans la
 * publication du devoir : il y importe ses scans, qui attendent la
 * correction ; puis il lit chaque copie corrigée dans la liseuse, reporte
 * ses rectifications question par question, et exporte son relevé. Sans
 * copie à lui ni droit d'en déposer, rien ne se montre. Une copie corrigée
 * reçoit un nouveau scan, que la tâche recorrige, ou se retire (lot 10).
 *
 * **Le relevé commun** (lot 13) : toutes les copies du devoir, en tableau,
 * comme la saisie des notes du SIS — tri par élève ou par note, *Tri par
 * classe*, filtres *Correcteur* et *Classe*, tout dans l'adresse ; la note
 * harmonisée sur 20 a sa colonne, sous la fourchette du devoir. Une ligne
 * s'ouvre sur la carte de la copie : ses questions. L'ordre se fige au tri
 * et à chaque relecture : une ligne ne s'échappe pas pendant qu'on rectifie.
 *
 * **Les notes saisies** (lot 15) : *Ajouter des notes* pose l'élève et sa
 * note globale, avec ou sans le scan de la copie corrigée. Tout professeur
 * qui écrit la publication change toute note — les points par question, ou
 * la note globale d'une note saisie — et l'**enregistre** ; le serveur en
 * tient le journal.
 */
const nombre = (n: number) => String(n).replace(".", ",");

interface Etat {
  copies: CopieDuDevoir[];
  depots: Depot[];
  deposer: boolean;
  fourchette: Fourchette;
  reglerLaFourchette: boolean;
  /** Il change toute note (lot 15). */
  modifier: boolean;
  /** Les élèves du devoir, à qui une note se saisit. */
  eleves: EleveDuDevoir[];
}

/** Une borne lue d'un champ : vide ou illisible → `null`. */
const borne = (s: string) => {
  const n = Number(s.trim().replace(",", "."));
  return s.trim() === "" || !Number.isFinite(n) ? null : n;
};
const texteDe = (n: number | null) => (n === null ? "" : nombre(n));
const reglageDe = (f: Fourchette) => ({ min: texteDe(f.min), max: texteDe(f.max), bareme: texteDe(f.bareme) });

export function CopiesCorrigees({ publicationId }: { publicationId: string }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const locale = useLocale();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [lue, setLue] = useState<CopieDuDevoir | null>(null);
  const [importOuvert, setImport] = useState(false);
  const [ajoutOuvert, setAjout] = useState(false);
  /** La carte ouverte porte des changements non enregistrés. */
  const [sale, setSale] = useState(false);
  const [aRemplacer, setARemplacer] = useState<CopieDuDevoir | null>(null);
  const { dialogProps, confirm } = useConfirmDialog();
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [frappe, setFrappe] = useEtatDeLEcran("copies-nom");
  const [classesVues, setClassesVues] = useListeDeLEcran("copies-classes");
  const [correcteurVu, setCorrecteurVu] = useEtatDeLEcran("copies-correcteur");
  const [tri, setTri] = useEtatDeLEcran("copies-tri");
  const [parClasseLu, setParClasse] = useEtatDeLEcran("copies-par-classe", "1");
  const parClasse = parClasseLu === "1";
  const [reglage, setReglage] = useState({ min: "", max: "", bareme: "" });
  /** Les notes que suit le tri, figées au tri et à chaque relecture. */
  const [lecture, setLecture] = useState(0);
  const base = `/api/lms/publications/${encodeURIComponent(publicationId)}/copies`;

  const charger = useCallback(async () => {
    const r = await apiFetch(base, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    const lu = r?.ok ? ((await r.json()) as Etat) : { copies: [], depots: [], deposer: false, fourchette: { min: null, max: null, bareme: null }, reglerLaFourchette: false, modifier: false, eleves: [] };
    setEtat(lu);
    setReglage(reglageDe(lu.fourchette));
    setLecture((n) => n + 1);
  }, [base]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const copies = useMemo(() => etat?.copies ?? [], [etat]);
  const bareme = useMemo(() => baremeDuDocument(copies), [copies]);
  const baremeEffectif = borne(reglage.bareme) ?? bareme;
  // **L'harmonisation**, sur toutes les copies du devoir : la règle commune de la saisie des notes, celle de l'export.
  const lesCopies = useMemo<Copie[]>(() => copies.map((c) => ({ personneId: c.id, valeur: c.retenue, absent: false, sur20Fixee: null })), [copies]);
  const sur20 = useMemo(() => notesDuDevoir(copies, { min: borne(reglage.min), max: borne(reglage.max), bareme: borne(reglage.bareme) }), [copies, reglage]);
  const constatee = useMemo(() => etendue(lesCopies), [lesCopies]);
  const noteDe = (c: CopieDuDevoir) => (sur20.ok ? (sur20.notes.get(c.id) ?? c.retenue) : c.retenue);
  const [notesDuTri, setNotesDuTri] = useState(new Map<string, number>());
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setNotesDuTri(new Map(copies.map((c) => [c.id, noteDe(c)]))), [lecture, tri]);

  if (!etat || (!etat.copies.length && !etat.depots.length && !etat.deposer)) return null;
  const { depots } = etat;
  const enRemplacement = new Set(depots.map((d) => d.remplace).filter((id): id is string => !!id));
  const setCopies = (f: (l: CopieDuDevoir[]) => CopieDuDevoir[]) => setEtat((e) => (e ? { ...e, copies: f(e.copies) } : e));

  const classes = [...new Set(copies.map((c) => c.classe ?? ""))].sort((a, b) => a.localeCompare(b, "fr"));
  const lesCorrecteurs = [...new Set(copies.map((c) => c.correcteur))].sort((a, b) => a.localeCompare(b, "fr"));

  /** Un clic trie, le suivant inverse : l'alphabet monte d'abord, une note descend d'abord. */
  const trier = (cle: "eleve" | "note") => {
    const [actuelle, sens] = tri.split(":");
    setTri(`${cle}:${actuelle === cle ? (sens === "asc" ? "desc" : "asc") : cle === "eleve" ? "asc" : "desc"}`);
  };
  const sensDe = (cle: string) => (tri.split(":")[0] === cle ? (tri.split(":")[1] as "asc" | "desc") : null);
  const [cle, sens] = tri.split(":");
  const signe = sens === "desc" ? -1 : 1;
  const ordonnees = [...copies].sort((a, b) => {
    const parLaClasse = parClasse ? (a.classe ?? "").localeCompare(b.classe ?? "", "fr") : 0;
    if (parLaClasse) return parLaClasse;
    if (cle === "note") return signe * ((notesDuTri.get(a.id) ?? noteDe(a)) - (notesDuTri.get(b.id) ?? noteDe(b)));
    return (cle === "eleve" ? signe : 1) * `${a.nom} ${a.prenom}`.localeCompare(`${b.nom} ${b.prenom}`, "fr", { sensitivity: "base" });
  });

  // Chaque mot tapé dans le nom ou le prénom, sans accents, dans n'importe quel ordre ; le relevé exporté reste entier.
  const mots = normaliser(frappe).split(/\s+/).filter(Boolean);
  const montrees = ordonnees.filter(
    (c) =>
      (!classesVues.length || classesVues.includes(c.classe ?? "")) &&
      (!correcteurVu || c.correcteur === correcteurVu) &&
      (!mots.length || mots.every((m) => normaliser(`${c.nom} ${c.prenom}`).includes(m)))
  );
  const filtree = montrees.length !== copies.length;
  const bornes20 = sur20.ok && sur20.notes.size ? { min: pourAfficher(Math.min(...sur20.notes.values())), max: pourAfficher(Math.max(...sur20.notes.values())) } : null;

  const reglerLaFourchette = async () => {
    const lu = { min: borne(reglage.min), max: borne(reglage.max), bareme: borne(reglage.bareme) };
    const f = etat.fourchette;
    if (lu.min === f.min && lu.max === f.max && lu.bareme === f.bareme && reglage.min.trim() === texteDe(lu.min) && reglage.max.trim() === texteDe(lu.max) && reglage.bareme.trim() === texteDe(lu.bareme)) return;
    const r = await apiFetch(`${base}/fourchette`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ min: reglage.min.trim(), max: reglage.max.trim(), bareme: reglage.bareme.trim() })
    }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
      return;
    }
    setErreur(null);
    const { fourchette } = (await r.json()) as { fourchette: Fourchette };
    setEtat((e) => (e ? { ...e, fourchette } : e));
    setReglage(reglageDe(fourchette));
  };

  /** **Enregistrer une copie** : ses points par question, ou la note globale d'une note saisie. */
  const enregistrer = async (c: CopieDuDevoir, corps: { questions: Record<string, string> } | { note: string }): Promise<boolean> => {
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps)
    }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
      return false;
    }
    setErreur(null);
    const { copie } = (await r.json()) as { copie: CopieDuDevoir | null };
    if (copie) setCopies((l) => (l ?? []).map((x) => (x.id === copie.id ? copie : x)));
    return true;
  };

  /** Ouvrir ou fermer une carte ; des changements non enregistrés se confirment avant de partir. */
  const basculer = async (id: string) => {
    if (sale && !(await confirm({ title: t("copies_abandonner"), message: t("copies_abandonner_message"), confirmText: t("copies_abandonner"), variant: "destructive" }))) return;
    setSale(false);
    setOuverte(ouverte === id ? null : id);
  };

  const pdfDe = async (c: CopieDuDevoir): Promise<Blob> => {
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}/pdf`, { headers: getActiveAccountSlotHeaders() });
    // Un fichier disparu entre-temps : la liste se relit, et le lien le dit.
    if (!r.ok) {
      void charger();
      throw new Error("copie_perdue");
    }
    return r.blob();
  };
  const nomDuPdf = (c: CopieDuDevoir) => `${c.nom} ${c.prenom}_corrige.pdf`;
  const telecharger = async (c: CopieDuDevoir) => {
    const b = await pdfDe(c).catch(() => null);
    if (!b) return setErreur("copie_perdue");
    enregistrerLeBlob(b, nomDuPdf(c));
  };

  const retirer = async (d: Depot) => {
    if (!(await confirm({ title: t("copies_retirer"), message: d.nom, confirmText: t("copies_retirer"), variant: "destructive" }))) return;
    const r = await apiFetch(`${base}/depots/${encodeURIComponent(d.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
    }
    await charger();
  };

  /** Un doublon remplace la copie qu'il double ; ses changements à la main s'en iraient : ça se confirme. */
  const remplacerParLeDoublon = async (d: Depot) => {
    if (!d.doublon) return;
    const message = d.doublon.rectifiee ? t("copies_remplacer_rectifiee_doublon", { nom: `${d.doublon.nom} ${d.doublon.prenom}` }) : `${d.doublon.nom} ${d.doublon.prenom}`;
    if (!(await confirm({ title: t("copies_remplacer_la_copie"), message, confirmText: t("copies_remplacer_la_copie"), variant: d.doublon.rectifiee ? "destructive" : "default" }))) return;
    const r = await apiFetch(`${base}/depots/${encodeURIComponent(d.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ remplacer: true })
    }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
    } else setErreur(null);
    await charger();
  };

  const remplacer = async (c: CopieDuDevoir) => {
    const n = c.questions.filter((q) => q.rectifiee !== null).length;
    if (n && !(await confirm({ title: t("copies_remplacer"), message: t("copies_remplacer_rectifiee", { n }), confirmText: t("copies_remplacer"), variant: "destructive" }))) return;
    setARemplacer(c);
  };

  const retirerLaCopie = async (c: CopieDuDevoir) => {
    const message = t("copies_retirer_copie_message", { nom: `${c.nom} ${c.prenom}` });
    if (!(await confirm({ title: t("copies_retirer_copie"), message, confirmText: t("copies_retirer_copie"), variant: "destructive" }))) return;
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
    } else setErreur(null);
    setOuverte(null);
    await charger();
  };

  const exporter = async () => {
    setOccupe(true);
    const r = await apiFetch(`${base}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ ids: montrees.map((c) => c.id) })
    }).catch(() => null);
    setOccupe(false);
    if (!r?.ok) return setErreur("indisponible");
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "releve.xlsx";
    enregistrerLeBlob(await r.blob(), nom);
  };

  return (
    <section className="space-y-2 border-t border-border pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">
          {t("copies_corrigees")}
          <span className="ml-1.5 font-normal tabular-nums text-muted-foreground" title={depots.length ? t("copies_compte_aide") : undefined}>
            {filtree ? `${montrees.length}/${copies.length}` : copies.length}
            {depots.length > 0 && ` · ${depots.length}`}
          </span>
        </h3>
        <div className="relative order-last w-full sm:order-none sm:ml-auto sm:w-56">
          <Search className="absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={frappe}
            onChange={(e) => setFrappe(e.target.value)}
            placeholder={t("rechercher")}
            aria-label={t("rechercher")}
            className="h-8 w-full rounded-md border border-input bg-background pe-2 ps-8 text-base sm:text-sm"
          />
        </div>
        {etat.deposer && (
          <button
            type="button"
            onClick={() => setImport(true)}
            className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 text-sm hover:bg-muted sm:ml-0"
          >
            <Upload className="h-4 w-4" />
            {t("copies_importer")}
          </button>
        )}
        {etat.deposer && etat.eleves.length > 0 && (
          <button
            type="button"
            onClick={() => setAjout(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 text-sm hover:bg-muted"
          >
            <Plus className="h-4 w-4" />
            {t("copies_ajouter_notes")}
          </button>
        )}
        {copies.length > 0 && (
        <button
          type="button"
          onClick={() => void exporter()}
          disabled={occupe || !montrees.length}
          title={t("copies_exporter_aide")}
          className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 sm:ml-0 text-sm hover:bg-muted disabled:opacity-50"
        >
          {occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {t("copies_exporter")}
        </button>
        )}
      </div>

      <ConfirmDialog {...dialogProps} />
      {lue && (
        <LecturePdf
          key={lue.id}
          titre={`${lue.nom} ${lue.prenom}`}
          cle={`copie:${lue.id}`}
          charger={() => pdfDe(lue)}
          telecharger={() => telecharger(lue)}
          onRetour={() => setLue(null)}
          parDessus
        />
      )}
      {importOuvert && (
        <ImportDeCopies
          adresse={base}
          onFermer={(importees) => {
            setImport(false);
            if (importees) void charger();
          }}
        />
      )}
      {ajoutOuvert && (
        <AjoutDeNotes
          adresse={base}
          eleves={etat.eleves.filter((e) => !copies.some((c) => c.eleveId === e.id))}
          onFermer={(ajoutees: number) => {
            setAjout(false);
            if (ajoutees) void charger();
          }}
        />
      )}
      {aRemplacer && (
        <ImportDeCopies
          adresse={`${base}?remplace=${encodeURIComponent(aRemplacer.id)}`}
          titre={`${t("copies_remplacer")} — ${aRemplacer.nom} ${aRemplacer.prenom}`}
          unSeul
          onFermer={(importees) => {
            setARemplacer(null);
            if (importees) void charger();
          }}
        />
      )}
      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`copies_erreur_${erreur}`) ? t(`copies_erreur_${erreur}`) : ts.has(`erreur_${erreur}`) ? ts(`erreur_${erreur}`) : t("copies_erreur_indisponible")}
        </p>
      )}

      {copies.length > 0 && (
        <>
          {/* **L'harmonisation, en tête**, comme à la saisie des notes : la fourchette du devoir, puis ce qu'elle donne. */}
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            {(["bareme", "min", "max"] as const).map((b) => (
              <label key={b} className="space-y-0.5">
                <span className="block text-xs text-muted-foreground">{b === "bareme" ? t("copies_bareme") : ts(b === "min" ? "notes_minimale" : "notes_maximale")}</span>
                <input
                  inputMode="decimal"
                  value={reglage[b]}
                  placeholder={b === "bareme" && bareme > 0 ? nombre(bareme) : undefined}
                  disabled={!etat.reglerLaFourchette}
                  title={b === "bareme" ? t("copies_bareme_aide") : ts("feuille_cible_aide")}
                  onChange={(e) => setReglage((r) => ({ ...r, [b]: e.target.value }))}
                  onBlur={() => void reglerLaFourchette()}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className="h-8 w-20 rounded-md border border-input bg-background px-2 text-right text-base tabular-nums placeholder:text-foreground/60 disabled:opacity-60 sm:text-sm"
                />
              </label>
            ))}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pb-1.5 text-xs tabular-nums text-muted-foreground">
              {constatee && (
                <span title={ts("feuille_etendue_aide")}>
                  {ts("feuille_brut", { min: pourAfficher(constatee.min), max: pourAfficher(constatee.max), moyenne: pourAfficher(constatee.moyenne) })}
                  {bareme > 0 && ` /${nombre(bareme)}`}
                </span>
              )}
              {bornes20 && sur20.ok && (
                <span title={ts(sur20.mode === "bareme" ? "feuille_sur20_bareme_aide" : "feuille_cible_aide")}>
                  {ts("feuille_sur20", bornes20)}
                  {sur20.mode === "bareme" && <span className="ms-1">· {ts("feuille_au_bareme")}</span>}
                </span>
              )}
              {!sur20.ok && <span className="text-destructive">{ts(`erreur_${sur20.refus}`)}</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {classes.length > 1 && (
              <div role="group" aria-label={ts("notes_classe")} className="inline-flex flex-wrap gap-1">
                {classes.map((k) => {
                  const cochee = classesVues.includes(k);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={cochee}
                      onClick={() => setClassesVues(cochee ? classesVues.filter((x) => x !== k) : [...classesVues, k])}
                      className={cn("rounded-md border px-2 py-1 text-xs", cochee ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted")}
                    >
                      {k || "—"}
                    </button>
                  );
                })}
              </div>
            )}
            {lesCorrecteurs.length > 1 && (
              <select
                value={correcteurVu}
                onChange={(e) => setCorrecteurVu(e.target.value)}
                aria-label={ts("notes_correcteur")}
                className="h-8 rounded-md border border-border bg-background px-2 text-sm"
              >
                <option value="">{ts("notes_tous_correcteurs")}</option>
                {lesCorrecteurs.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            )}
            {classes.length > 1 && (
              <label className="ms-auto inline-flex items-center gap-1.5 text-xs" title={ts("conseils_par_classe_aide")}>
                <input type="checkbox" checked={parClasse} onChange={(e) => setParClasse(e.target.checked ? "1" : "0")} className="h-3.5 w-3.5" />
                {ts("conseils_par_classe")}
              </label>
            )}
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-sm">
              <thead className="bg-muted text-xs text-muted-foreground">
                <tr>
                  <th className="px-2 py-1.5 text-start font-medium sm:px-3" aria-sort={sensDe("eleve") === "asc" ? "ascending" : sensDe("eleve") === "desc" ? "descending" : "none"}>
                    <BoutonDeTri libelle={ts("notes_eleve")} sens={sensDe("eleve")} titre={ts("notes_trier_nom")} onClick={() => trier("eleve")} />
                  </th>
                  <th className="hidden w-px px-2 py-1.5 text-start font-medium sm:table-cell">{ts("notes_classe")}</th>
                  <th className="hidden w-px px-2 py-1.5 text-start font-medium sm:table-cell">{ts("notes_correcteur")}</th>
                  <th className="w-px" />
                  <th className="w-px px-2 py-1.5 text-end font-medium" aria-sort={sensDe("note") === "asc" ? "ascending" : sensDe("note") === "desc" ? "descending" : "none"}>
                    <BoutonDeTri libelle={ts("notes_note")} sens={sensDe("note")} titre={ts("notes_trier_rang")} onClick={() => trier("note")} />
                  </th>
                  <th className="w-px px-2 py-1.5 text-end font-medium sm:px-3" title={ts("feuille_sur20_aide")}>
                    {ts("feuille_col_sur20")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {montrees.map((c, i) => {
                  const rectifiee = c.retenue !== c.proposee || c.questions.some((q) => q.rectifiee !== null);
                  const vingt = sur20.ok ? sur20.notes.get(c.id) : undefined;
                  const nouvelleClasse = parClasse && classes.length > 1 && classesVues.length !== 1 && (i === 0 || montrees[i - 1].classe !== c.classe);
                  const ouverteIci = ouverte === c.id;
                  return (
                    <Fragment key={c.id}>
                      {nouvelleClasse && (
                        <tr className="border-t border-border bg-muted/50">
                          <th colSpan={6} scope="rowgroup" className="px-2 py-1 text-start text-xs font-semibold sm:px-3">
                            {c.classe || "—"}
                          </th>
                        </tr>
                      )}
                      <tr className={cn("border-t border-border", ouverteIci && "bg-muted/30")}>
                        <td className="px-2 py-1 sm:px-3">
                          <button type="button" onClick={() => void basculer(c.id)} aria-expanded={ouverteIci} className="flex w-full min-w-0 items-center gap-1.5 text-left">
                            <ChevronDown className={cn("h-4 w-4 flex-none text-muted-foreground transition-transform", !ouverteIci && "-rotate-90")} />
                            <span className="min-w-0">
                              <span className="block break-words">
                                <span className="font-medium">{c.nom}</span> {c.prenom}
                              </span>
                              <span className="block break-words text-xs text-muted-foreground sm:hidden">
                                {[c.classe, c.correcteur].filter(Boolean).join(" · ")}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="hidden whitespace-nowrap px-2 py-1 text-xs text-muted-foreground sm:table-cell">{c.classe}</td>
                        <td className={cn("hidden whitespace-nowrap px-2 py-1 text-xs sm:table-cell", c.mienne ? "text-foreground" : "text-muted-foreground")}>{c.correcteur}</td>
                        <td className="whitespace-nowrap px-1 py-1">
                          <div className="flex items-center justify-end gap-0.5">
                            {enRemplacement.has(c.id) && (
                              <span title={t("copies_remplacement")} className="text-muted-foreground">
                                <Clock className="h-4 w-4" />
                              </span>
                            )}
                            {c.aVerifier.length > 0 && (
                              <span title={c.aVerifier.join("\n")} className="text-amber-600">
                                <AlertTriangle className="h-4 w-4" />
                              </span>
                            )}
                            {c.sansPdf ? null : c.disponible ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setLue(c)}
                                  title={t("copies_ouvrir")}
                                  aria-label={t("copies_ouvrir")}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void telecharger(c)}
                                  title={t("telecharger")}
                                  aria-label={t("telecharger")}
                                  className="hidden h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
                                >
                                  <FileDown className="h-4 w-4" />
                                </button>
                              </>
                            ) : (
                              <span className="max-w-[7rem] truncate text-xs text-muted-foreground sm:max-w-none" title={t("copies_indisponible")}>
                                {t("copies_indisponible")}
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className={cn("whitespace-nowrap px-2 py-1 text-end tabular-nums", rectifiee && "font-semibold text-primary")}
                          title={rectifiee ? t("copies_proposee", { note: nombre(c.proposee) }) : undefined}
                        >
                          {nombre(c.retenue)}
                          {(c.saisie ? baremeEffectif : c.bareme) > 0 && <span className="text-xs font-normal text-muted-foreground">/{nombre(c.saisie ? baremeEffectif : c.bareme)}</span>}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1 text-end font-medium tabular-nums sm:px-3">{vingt === undefined ? "" : nombre(pourAfficher(vingt))}</td>
                      </tr>
                      {ouverteIci && (
                        <tr className="bg-muted/30">
                          <td colSpan={6} className="px-2 pb-3 pt-1 sm:px-3">
                            <CarteDeLaCopie
                              key={`${c.id}:${c.retenue}:${c.questions.map((q) => q.rectifiee ?? "").join(",")}`}
                              copie={c}
                              bareme={baremeEffectif}
                              figee={!etat.modifier}
                              onSale={setSale}
                              onEnregistrer={(corps) => enregistrer(c, corps)}
                            >
                              {etat.deposer && c.mienne && (
                                <>
                                  {!c.saisie && (
                                  <button
                                    type="button"
                                    onClick={() => void remplacer(c)}
                                    disabled={enRemplacement.has(c.id)}
                                    title={enRemplacement.has(c.id) ? t("copies_remplacement") : undefined}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 text-sm hover:bg-muted disabled:opacity-50"
                                  >
                                    <RefreshCw className="h-4 w-4" />
                                    {t("copies_remplacer")}
                                  </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => void retirerLaCopie(c)}
                                    className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 text-sm text-destructive hover:bg-destructive/10"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                    {t("copies_retirer_copie")}
                                  </button>
                                </>
                              )}
                            </CarteDeLaCopie>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <ul className={cn("divide-y divide-border rounded-md border border-border", !depots.length && "hidden")}>
        {(mots.length ? depots.filter((d) => mots.every((m) => normaliser(d.nom).includes(m))) : depots).map((d) => (
          <li key={d.id} className="flex items-center gap-2 px-2 py-1.5 text-muted-foreground sm:px-3">
            {d.doublon && !d.remplace ? (
              <AlertTriangle className="h-4 w-4 flex-none text-amber-600" aria-label={t("copies_doublon_aide")} />
            ) : (
              <Clock className="h-4 w-4 flex-none" aria-label={d.remplace ? t("copies_remplacement") : t("copies_a_corriger")} />
            )}
            <span className="min-w-0 flex-1" title={d.doublon && !d.remplace ? t("copies_doublon_aide") : d.remplace ? t("copies_remplacement") : t("copies_a_corriger")}>
              <span className="block truncate text-sm">{d.nom}</span>
              {d.doublon && (
                <span className="block truncate text-xs tabular-nums text-amber-700 dark:text-amber-400">
                  {t("copies_doublon", { nom: `${d.doublon.nom} ${d.doublon.prenom}` })} · {nombre(d.doublon.retenue)}
                  {d.doublon.nouvelle !== null && ` → ${nombre(d.doublon.nouvelle)}`}
                </span>
              )}
            </span>
            {d.doublon && !d.remplace && d.doublon.mienne && (
              <button
                type="button"
                onClick={() => void remplacerParLeDoublon(d)}
                title={t("copies_remplacer_la_copie")}
                aria-label={t("copies_remplacer_la_copie")}
                className="inline-flex h-8 flex-none items-center gap-1.5 rounded-md border border-input px-2 text-sm text-foreground hover:bg-muted"
              >
                <RefreshCw className="h-4 w-4" />
                <span className="hidden sm:inline">{t("copies_remplacer_la_copie")}</span>
              </button>
            )}
            {d.disponible ? (
              <span className="flex-none text-xs tabular-nums" title={t("copies_poids", { recu: tailleAffichee(d.octetsRecus, locale) })}>
                {tailleAffichee(d.octets, locale)}
              </span>
            ) : (
              <span className="max-w-[9rem] flex-none truncate text-xs sm:max-w-none" title={t("copies_indisponible")}>
                {t("copies_indisponible")}
              </span>
            )}
            <button
              type="button"
              onClick={() => void retirer(d)}
              title={t("copies_retirer")}
              aria-label={t("copies_retirer")}
              className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-md hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * **La carte d'une copie** : ses questions, ou la note globale d'une note
 * saisie. Les changements attendent *Enregistrer* ; la carte se refait
 * à neuf (sa `key`) quand la copie enregistrée revient du serveur.
 */
function CarteDeLaCopie({
  copie: c,
  bareme,
  figee,
  onSale,
  onEnregistrer,
  children
}: {
  copie: CopieDuDevoir;
  /** Le barème du devoir, pour une note saisie. */
  bareme: number;
  figee: boolean;
  onSale: (sale: boolean) => void;
  onEnregistrer: (corps: { questions: Record<string, string> } | { note: string }) => Promise<boolean>;
  children?: React.ReactNode;
}) {
  const t = useTranslations("lms");
  const depart = (q: QuestionDuReleve) => (q.rectifiee === null ? "" : nombre(q.rectifiee));
  const [saisies, setSaisies] = useState<Record<string, string>>(() => Object.fromEntries(c.questions.map((q) => [q.question, depart(q)])));
  const [note, setNote] = useState(nombre(c.retenue));
  const [occupe, setOccupe] = useState(false);
  const changees = c.saisie
    ? note.trim() !== nombre(c.retenue)
    : c.questions.some((q) => (saisies[q.question] ?? "").trim() !== depart(q));
  useEffect(() => onSale(changees), [changees, onSale]);

  const envoyer = async () => {
    setOccupe(true);
    const corps = c.saisie
      ? { note: note.trim() }
      : { questions: Object.fromEntries(c.questions.filter((q) => (saisies[q.question] ?? "").trim() !== depart(q)).map((q) => [q.question, (saisies[q.question] ?? "").trim()])) };
    const ok = await onEnregistrer(corps);
    setOccupe(false);
    if (ok) onSale(false);
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5">
      {c.saisie ? (
        <label className="col-span-2 flex items-center gap-1.5 rounded border border-primary/40 px-1.5 py-0.5 text-xs tabular-nums" title={t("copies_proposee", { note: nombre(c.proposee) })}>
          <span className="flex-none font-medium">{t("copies_note_globale")}</span>
          <input
            aria-label={t("copies_note_globale")}
            inputMode="decimal"
            value={note}
            readOnly={figee}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && changees) void envoyer();
            }}
            className={cn("h-7 w-16 min-w-0 rounded border border-input bg-background px-1 text-right text-base sm:text-xs", figee && "border-transparent bg-transparent")}
          />
          {bareme > 0 && <span className="text-muted-foreground">/{nombre(bareme)}</span>}
        </label>
      ) : (
        c.questions.map((q) => (
          <Question
            key={q.question}
            q={q}
            saisie={saisies[q.question] ?? ""}
            titre={t("copies_proposee", { note: nombre(q.proposee) })}
            figee={figee}
            onChange={(v) => setSaisies((m) => ({ ...m, [q.question]: v }))}
          />
        ))
      )}
      <div className="col-span-full flex flex-wrap justify-end gap-2 pt-1">
        {!figee && (
          <button
            type="button"
            onClick={() => void envoyer()}
            disabled={!changees || occupe}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-2.5 text-sm text-primary-foreground disabled:opacity-40"
          >
            {occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {t("copies_enregistrer")}
          </button>
        )}
        {children}
      </div>
    </div>
  );
}

function Question({ q, saisie, titre, figee, onChange }: { q: QuestionDuReleve; saisie: string; titre: string; figee: boolean; onChange: (brute: string) => void }) {
  const lue = saisie.trim() === "" ? null : Number(saisie.trim().replace(",", "."));
  const points = lue ?? q.proposee;
  return (
    <label
      title={titre}
      className={cn(
        "flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs tabular-nums",
        saisie.trim() !== "" ? "border-primary" : points === q.bareme ? "border-emerald-600/40" : points === 0 ? "border-red-600/40" : "border-amber-600/40"
      )}
    >
      <span className="w-8 flex-none font-medium">{q.question}</span>
      <input
        inputMode="decimal"
        value={saisie}
        placeholder={nombre(q.proposee)}
        readOnly={figee}
        onChange={(e) => onChange(e.target.value)}
        className={cn("h-7 w-12 min-w-0 rounded border border-input bg-background px-1 text-right text-base sm:w-10 sm:text-xs", figee && "border-transparent bg-transparent")}
      />
      <span className="text-muted-foreground">/{nombre(q.bareme)}</span>
    </label>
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
