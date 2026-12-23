"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ChevronDown, Download, FileText, Loader2, Search } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { cn } from "@/lib/utils";
import { normaliser } from "@/lib/lms/recherche-programme";
import type { CopieDuReleve, QuestionDuReleve } from "@/lib/lms/releve-des-copies";

/**
 * **Le relevé du correcteur** (chantier 0.99, lot 5) — dans la publication
 * du devoir, les copies corrigées dont il a la charge : il ouvre chaque PDF,
 * reporte ses rectifications question par question, et exporte son relevé.
 * Sans copie à lui, rien ne se montre.
 */
const nombre = (n: number) => String(n).replace(".", ",");

export function CopiesCorrigees({ publicationId }: { publicationId: string }) {
  const t = useTranslations("lms");
  const [copies, setCopies] = useState<CopieDuReleve[] | null>(null);
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [frappe, setFrappe] = useState("");
  const base = `/api/lms/publications/${encodeURIComponent(publicationId)}/copies`;

  const charger = useCallback(async () => {
    const r = await apiFetch(base, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setCopies(r?.ok ? ((await r.json()) as { copies: CopieDuReleve[] }).copies : []);
  }, [base]);

  useEffect(() => {
    void charger();
  }, [charger]);

  if (!copies?.length) return null;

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

  const ouvrirLePdf = async (c: CopieDuReleve) => {
    // La fenêtre s'ouvre au geste : ouverte après l'attente, un bloqueur la refuserait.
    const fenetre = window.open("", "_blank");
    const r = await apiFetch(`${base}/${encodeURIComponent(c.id)}/pdf`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) {
      fenetre?.close();
      setErreur("copie_perdue");
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    if (fenetre) fenetre.location.href = url;
    else window.location.href = url;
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
          <span className="ml-1.5 font-normal tabular-nums text-muted-foreground">{mots.length ? `${montrees.length}/${copies.length}` : copies.length}</span>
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
      </div>

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`copies_erreur_${erreur}`) ? t(`copies_erreur_${erreur}`) : t("copies_erreur_indisponible")}
        </p>
      )}

      <ul className="divide-y divide-border rounded-md border border-border">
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
                  onClick={() => void ouvrirLePdf(c)}
                  title={t("copies_ouvrir")}
                  className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <FileText className="h-4 w-4" />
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
