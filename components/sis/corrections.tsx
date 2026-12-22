"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Check, ChevronDown, FileText, Loader2, Send } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { cn } from "@/lib/utils";
import type { CopieALEcran, DevoirALEcran } from "@/lib/sis/corrections";

/**
 * **Les corrections** (chantier 0.99, lot 4) — les copies que Claude a
 * corrigées : le correcteur ouvre chaque PDF, valide ou change la note
 * proposée, puis livre son paquet. La direction les voit toutes.
 */
interface Etat {
  vue: "direction" | "correcteur" | null;
  devoirs: DevoirALEcran[];
  copies: CopieALEcran[];
}

const entetes = () => getActiveAccountSlotHeaders();
const json = () => ({ "Content-Type": "application/json", ...entetes() });
const nombre = (n: number) => String(n).replace(".", ",");

export function Corrections() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [devoir, setDevoir] = useEtatDeLEcran("devoir");
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [saisies, setSaisies] = useState<Record<string, string>>({});
  const [occupe, setOccupe] = useState(false);
  const { dialogProps, confirm } = useConfirmDialog();

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/sis/corrections${devoir ? `?devoir=${encodeURIComponent(devoir)}` : ""}`, { headers: entetes() }).catch(() => null);
    if (!r?.ok) {
      setErreur(r?.status === 404 ? "sans_acces" : "indisponible");
      return;
    }
    setEtat((await r.json()) as Etat);
  }, [devoir]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const signaler = async (r: Response | null) => {
    const c = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
    setErreur(c.error ?? "indisponible");
  };

  const valider = async (c: CopieALEcran, brute: string) => {
    const r = await apiFetch(`/api/sis/corrections/${encodeURIComponent(c.id)}`, { method: "PATCH", headers: json(), body: JSON.stringify({ valeur: brute.trim() }) }).catch(() => null);
    if (!r?.ok) return signaler(r);
    setErreur(null);
    setSaisies((s) => {
      const { [c.id]: _, ...reste } = s;
      return reste;
    });
    await charger();
  };

  if (!etat) {
    return erreur ? (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    ) : (
      <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
    );
  }

  const choisi = etat.devoirs.find((d) => d.id === devoir) ?? etat.devoirs[etat.devoirs.length - 1];
  const correcteur = etat.vue === "correcteur";
  const validees = etat.copies.filter((c) => c.valeur !== null).length;
  const livrees = etat.copies.filter((c) => c.livree).length;
  const aLivrer = etat.copies.filter((c) => c.valeur !== null && !c.livree).length;

  const livrer = async () => {
    if (!choisi) return;
    const oui = await confirm({ title: t("corrections_livrer"), message: t("corrections_livrer_nombre", { n: aLivrer, devoir: choisi.libelle }), confirmText: t("corrections_livrer") });
    if (!oui) return;
    setOccupe(true);
    const r = await apiFetch("/api/sis/corrections/livrer", { method: "POST", headers: json(), body: JSON.stringify({ devoirId: choisi.id }) }).catch(() => null);
    setOccupe(false);
    if (!r?.ok) return signaler(r);
    const { dejaNotees } = (await r.json()) as { livrees: number; dejaNotees: number };
    setErreur(dejaNotees ? "deja_notees" : null);
    await charger();
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ConfirmDialog {...dialogProps} />
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-2">
        <h2 className="hidden text-base font-semibold sm:block">{t("ecran_corrections")}</h2>
        {etat.devoirs.length > 1 && (
          <select
            value={choisi?.id ?? ""}
            onChange={(e) => setDevoir(e.target.value)}
            className="h-8 rounded-md border border-input bg-background px-2 text-sm"
          >
            {etat.devoirs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.libelle} — {d.jour}
              </option>
            ))}
          </select>
        )}
        {etat.devoirs.length === 1 && choisi && <span className="text-sm">{choisi.libelle} — {choisi.jour}</span>}
        {choisi && (
          <span className="text-xs tabular-nums text-muted-foreground" title={t("corrections_compte_aide")}>
            {validees}/{etat.copies.length} · {livrees}
          </span>
        )}
        {correcteur && choisi && (
          <button
            type="button"
            onClick={() => void livrer()}
            disabled={occupe || aLivrer === 0 || choisi.rendu}
            title={choisi.rendu ? t("corrections_rendu") : undefined}
            className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
          >
            {occupe ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {t("corrections_livrer")}{aLivrer ? ` (${aLivrer})` : ""}
          </button>
        )}
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t.has(`corrections_erreur_${erreur}`) ? t(`corrections_erreur_${erreur}`) : t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-auto px-2 py-2 sm:px-4">
        {etat.copies.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-muted-foreground">{t("corrections_vide")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {etat.copies.map((c) => {
              const saisie = saisies[c.id] ?? (c.valeur === null ? "" : nombre(c.valeur));
              const changee = saisies[c.id] !== undefined;
              return (
                <Fragment key={c.id}>
                  <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <button
                      type="button"
                      onClick={() => setOuverte(ouverte === c.id ? null : c.id)}
                      aria-expanded={ouverte === c.id}
                      className="flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-left"
                    >
                      <ChevronDown className={cn("h-4 w-4 flex-none text-muted-foreground transition-transform", ouverte !== c.id && "-rotate-90")} />
                      <span className="truncate text-sm font-medium">{c.eleve}</span>
                      {c.classe && <span className="flex-none text-xs text-muted-foreground">{c.classe}</span>}
                    </button>
                    {!correcteur && <span className="w-28 truncate text-xs text-muted-foreground">{c.correcteur}</span>}
                    {c.aVerifier.length > 0 && (
                      <span title={c.aVerifier.join("\n")} className="text-amber-600">
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                    )}
                    <a
                      href={`/api/sis/corrections/${encodeURIComponent(c.id)}/pdf`}
                      target="_blank"
                      rel="noopener"
                      title={t("corrections_ouvrir")}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <FileText className="h-4 w-4" />
                    </a>
                    <span className="w-16 text-right text-xs tabular-nums text-muted-foreground" title={t("corrections_proposee")}>
                      {nombre(c.proposee)}/{nombre(c.bareme)}
                    </span>
                    {correcteur && !c.livree ? (
                      <form
                        className="flex items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void valider(c, saisie || nombre(c.proposee));
                        }}
                      >
                        <input
                          inputMode="decimal"
                          value={saisie}
                          placeholder={nombre(c.proposee)}
                          onChange={(e) => setSaisies((s) => ({ ...s, [c.id]: e.target.value }))}
                          aria-label={t("corrections_note")}
                          className={cn(
                            "h-8 w-16 rounded-md border bg-background px-2 text-right text-sm tabular-nums",
                            c.valeur !== null && !changee ? "border-emerald-600/60" : "border-input"
                          )}
                        />
                        <button
                          type="submit"
                          title={t("corrections_valider")}
                          disabled={c.valeur !== null && !changee}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-input hover:bg-muted disabled:border-transparent disabled:text-emerald-600"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </form>
                    ) : (
                      <span className={cn("w-[6.25rem] text-right text-sm font-medium tabular-nums", c.valeur === null && "text-muted-foreground")}>
                        {c.valeur === null ? "—" : nombre(c.valeur)}
                        {c.livree && <Send className="ml-1.5 inline h-3.5 w-3.5 text-muted-foreground" aria-label={t("corrections_livree")} />}
                      </span>
                    )}
                  </li>
                  {ouverte === c.id && (
                    <li className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1 pb-3 pl-6">
                      {c.points.map((q) => (
                        <span
                          key={q.question}
                          className={cn(
                            "rounded border px-1.5 py-0.5 text-xs tabular-nums",
                            q.points === q.bareme ? "border-emerald-600/40" : q.points === 0 ? "border-red-600/40" : "border-amber-600/40"
                          )}
                        >
                          {q.question} {nombre(q.points)}/{nombre(q.bareme)}
                        </span>
                      ))}
                    </li>
                  )}
                </Fragment>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
