"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, ChevronDown, Clock, Download, Eye, FileDown, Loader2, Search, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { LecturePdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { tailleAffichee } from "@/lib/lms/affichage";
import type { Depot } from "@/lib/lms/copies-corrigees";
import { cn } from "@/lib/utils";
import { normaliser } from "@/lib/lms/recherche-programme";
import type { CopieDuReleve, QuestionDuReleve } from "@/lib/lms/releve-des-copies";

/**
 * **Le relevé du correcteur** (chantier 0.99, lots 5 et 6) — dans la
 * publication du devoir : il y importe ses scans, qui attendent la
 * correction ; puis il lit chaque copie corrigée dans la liseuse, reporte
 * ses rectifications question par question, et exporte son relevé. Sans
 * copie à lui ni droit d'en déposer, rien ne se montre.
 */
const nombre = (n: number) => String(n).replace(".", ",");
/** Ce qu'accepte le socle par requête. */
const MAX_OCTETS = 50 * 1024 * 1024;

interface Etat {
  copies: CopieDuReleve[];
  depots: Depot[];
  deposer: boolean;
}

export function CopiesCorrigees({ publicationId }: { publicationId: string }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [lue, setLue] = useState<CopieDuReleve | null>(null);
  const [envoi, setEnvoi] = useState<{ fait: number; total: number } | null>(null);
  const [refus, setRefus] = useState<string[]>([]);
  const fichiers = useRef<HTMLInputElement>(null);
  const { dialogProps, confirm } = useConfirmDialog();
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [frappe, setFrappe] = useState("");
  const base = `/api/lms/publications/${encodeURIComponent(publicationId)}/copies`;

  const charger = useCallback(async () => {
    const r = await apiFetch(base, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setEtat(r?.ok ? ((await r.json()) as Etat) : { copies: [], depots: [], deposer: false });
  }, [base]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (!etat || (!etat.copies.length && !etat.depots.length && !etat.deposer)) return null;
  const { copies, depots } = etat;
  const setCopies = (f: (l: CopieDuReleve[]) => CopieDuReleve[]) => setEtat((e) => (e ? { ...e, copies: f(e.copies) } : e));

  // Chaque mot tapé dans le nom ou le prénom, sans accents, dans n'importe quel ordre ; le relevé exporté reste entier.
  const mots = normaliser(frappe).split(/\s+/).filter(Boolean);
  const montrees = mots.length ? copies.filter((c) => mots.every((m) => normaliser(`${c.nom} ${c.prenom}`).includes(m))) : copies;

  const rectifier = async (c: CopieDuReleve, q: QuestionDuReleve, brute: string) => {
    const avant = q.rectifiee ?? q.proposee;
    const lue = brute.trim() === "" ? null : Number(brute.trim().replace(",", "."));
    if (lue === avant || (lue === null && q.rectifiee === null)) return;
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ question: q.question, points: brute.trim() })
    }).catch(() => null);
    if (!r?.ok) {
      const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
      setErreur(e.error ?? "indisponible");
      return;
    }
    setErreur(null);
    const { copie } = (await r.json()) as { copie: CopieDuReleve | null };
    if (copie) setCopies((l) => (l ?? []).map((x) => (x.id === copie.id ? copie : x)));
  };

  const pdfDe = async (c: CopieDuReleve): Promise<Blob> => {
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}/pdf`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) throw new Error("copie_perdue");
    return r.blob();
  };
  const nomDuPdf = (c: CopieDuReleve) => `${c.nom} ${c.prenom}_corrige.pdf`;
  const telecharger = async (c: CopieDuReleve) => {
    const b = await pdfDe(c).catch(() => null);
    if (!b) return setErreur("copie_perdue");
    enregistrerLeBlob(b, nomDuPdf(c));
  };

  // Un fichier par requête, l'un après l'autre : chacun s'allège sur le serveur avant d'être rangé.
  const importer = async (liste: File[]) => {
    if (!liste.length) return;
    setErreur(null);
    const refuses: string[] = [];
    setEnvoi({ fait: 0, total: liste.length });
    for (const [i, f] of liste.entries()) {
      if (f.size > MAX_OCTETS) refuses.push(`${f.name} — ${t("copies_erreur_trop_lourd")}`);
      else {
        const r = await apiFetch(base, {
          method: "POST",
          headers: { "Content-Type": "application/pdf", "X-Nom-Fichier": encodeURIComponent(f.name), ...getActiveAccountSlotHeaders() },
          body: f
        }).catch(() => null);
        if (!r?.ok) {
          const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
          const code = e.error ?? "indisponible";
          refuses.push(`${f.name} — ${t.has(`copies_erreur_${code}`) ? t(`copies_erreur_${code}`) : t("copies_erreur_indisponible")}`);
        }
      }
      setEnvoi({ fait: i + 1, total: liste.length });
    }
    setEnvoi(null);
    setRefus(refuses);
    await charger();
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

  const exporter = async () => {
    setOccupe(true);
    const r = await apiFetch(`${base}/export`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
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
            {mots.length ? `${montrees.length}/${copies.length}` : copies.length}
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
          <>
            <input
              ref={fichiers}
              type="file"
              accept="application/pdf,.pdf"
              multiple
              hidden
              onChange={(e) => {
                const liste = Array.from(e.target.files ?? []);
                e.target.value = "";
                void importer(liste);
              }}
            />
            <button
              type="button"
              onClick={() => fichiers.current?.click()}
              disabled={envoi !== null}
              title={t("copies_importer_aide")}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2.5 text-sm hover:bg-muted disabled:opacity-50 sm:ml-0"
            >
              {envoi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {envoi ? `${envoi.fait}/${envoi.total}` : t("copies_importer")}
            </button>
          </>
        )}
        {copies.length > 0 && (
        <button
          type="button"
          onClick={() => void exporter()}
          disabled={occupe}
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
      {refus.length > 0 && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          <ul className="min-w-0 flex-1 space-y-0.5">
            {refus.map((r) => (
              <li key={r} className="break-words">{r}</li>
            ))}
          </ul>
          <button type="button" onClick={() => setRefus([])} aria-label={t("fermer")} className="flex-none rounded p-0.5 hover:bg-destructive/10">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`copies_erreur_${erreur}`) ? t(`copies_erreur_${erreur}`) : t("copies_erreur_indisponible")}
        </p>
      )}

      <ul className={cn("divide-y divide-border rounded-md border border-border", !copies.length && !depots.length && "hidden")}>
        {montrees.map((c) => {
          const rectifiee = c.retenue !== c.proposee || c.questions.some((q) => q.rectifiee !== null);
          return (
            <Fragment key={c.id}>
              <li className="flex items-center gap-2 px-2 py-1.5 sm:px-3">
                <button
                  type="button"
                  onClick={() => setOuverte(ouverte === c.id ? null : c.id)}
                  aria-expanded={ouverte === c.id}
                  className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                >
                  <ChevronDown className={cn("h-4 w-4 flex-none text-muted-foreground transition-transform", ouverte !== c.id && "-rotate-90")} />
                  <span className="truncate text-sm font-medium">
                    {c.nom} {c.prenom}
                  </span>
                  {c.classe && <span className="flex-none text-xs text-muted-foreground">{c.classe}</span>}
                </button>
                {c.aVerifier.length > 0 && (
                  <span title={c.aVerifier.join("\n")} className="flex-none text-amber-600">
                    <AlertTriangle className="h-4 w-4" />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setLue(c)}
                  title={t("copies_ouvrir")}
                  aria-label={t("copies_ouvrir")}
                  className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Eye className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void telecharger(c)}
                  title={t("telecharger")}
                  aria-label={t("telecharger")}
                  className="hidden h-8 w-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground sm:inline-flex"
                >
                  <FileDown className="h-4 w-4" />
                </button>
                <span
                  className={cn("w-[4.5rem] flex-none text-right text-sm tabular-nums", rectifiee && "font-semibold text-primary")}
                  title={rectifiee ? t("copies_proposee", { note: nombre(c.proposee) }) : undefined}
                >
                  {nombre(c.retenue)}/{nombre(c.bareme)}
                </span>
              </li>
              {ouverte === c.id && (
                <li className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5 px-2 pb-3 pt-1 sm:px-3">
                  {c.questions.map((q) => (
                    <Question key={`${q.question}:${q.rectifiee ?? ""}`} q={q} titre={t("copies_proposee", { note: nombre(q.proposee) })} onRectifier={(brute) => void rectifier(c, q, brute)} />
                  ))}
                </li>
              )}
            </Fragment>
          );
        })}
        {(mots.length ? depots.filter((d) => mots.every((m) => normaliser(d.nom).includes(m))) : depots).map((d) => (
          <li key={d.id} className="flex items-center gap-2 px-2 py-1.5 text-muted-foreground sm:px-3">
            <Clock className="h-4 w-4 flex-none" aria-label={t("copies_a_corriger")} />
            <span className="min-w-0 flex-1 truncate text-sm" title={t("copies_a_corriger")}>
              {d.nom}
            </span>
            <span className="flex-none text-xs tabular-nums" title={t("copies_poids", { recu: tailleAffichee(d.octetsRecus, locale) })}>
              {tailleAffichee(d.octets, locale)}
            </span>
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

function Question({ q, titre, onRectifier }: { q: QuestionDuReleve; titre: string; onRectifier: (brute: string) => void }) {
  const [saisie, setSaisie] = useState(q.rectifiee === null ? "" : nombre(q.rectifiee));
  const points = q.rectifiee ?? q.proposee;
  return (
    <label
      title={titre}
      className={cn(
        "flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs tabular-nums",
        q.rectifiee !== null ? "border-primary" : points === q.bareme ? "border-emerald-600/40" : points === 0 ? "border-red-600/40" : "border-amber-600/40"
      )}
    >
      <span className="w-8 flex-none font-medium">{q.question}</span>
      <input
        inputMode="decimal"
        value={saisie}
        placeholder={nombre(q.proposee)}
        onChange={(e) => setSaisie(e.target.value)}
        onBlur={() => onRectifier(saisie)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="h-7 w-12 min-w-0 rounded border border-input bg-background px-1 text-right text-base sm:w-10 sm:text-xs"
      />
      <span className="text-muted-foreground">/{nombre(q.bareme)}</span>
    </label>
  );
}
