"use client";

import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { TexteDeMessage } from "@/components/fils/texte";
import { sansSources } from "@/lib/sis/banque";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

/**
 * **Ma banque** (chantier 0.30, revu en 0.32) — les fichiers de planches
 * du colleur, dans `Contenu/Banque/` de ses Files : un `.md` et ses images,
 * déposés d'un geste ou écrits dans l'éditeur. *Modifier* l'ouvre dans
 * l'éditeur Markdown. Une planche s'en copie dans une planche de colle par
 * `![[Nom#Planche N]]`.
 */
interface Fichier {
  id: string;
  nom: string;
  planches: Array<{ numero: number; texte: string }>;
  images: string[];
}

interface Refus {
  error?: string;
  numeros?: number[];
  noms?: string[];
}

const ERREURS = new Set([
  "nom_invalide",
  "nom_pris",
  "sans_md",
  "plusieurs_md",
  "fichier_non_pris",
  "trop_lourd",
  "quota_depasse",
]);

export function LmsBanque({ titre }: { titre: string }) {
  const t = useTranslations("lms");
  const [fichiers, setFichiers] = useState<Fichier[] | null>(null);
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [ouvert, setOuvert] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [refus, setRefus] = useState<Refus | null>(null);
  const [nouveau, setNouveau] = useState<string | null>(null);
  const entree = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const modifier = (id: string) => `/lms/editeurs/markdown?doc=${encodeURIComponent(id)}`;

  /** Un fichier neuf, écrit dans l'éditeur : il s'ouvre aussitôt. */
  const creer = async (nom: string) => {
    if (!nom.trim()) return setNouveau(null);
    const r = await apiFetch("/api/lms/contenu", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ nom, dans: "banque", texte: "## Planche 1\n\n" }),
    }).catch(() => null);
    if (!r?.ok) return setRefus({ error: "indisponible" });
    const { id } = (await r.json()) as { id: string };
    router.push(modifier(id) as never);
  };

  const charger = useCallback(async () => {
    const r = await apiFetch("/api/lms/banque", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setRefus({ error: "indisponible" });
    setFichiers(((await r.json()) as { fichiers: Fichier[] }).fichiers);
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  const deposer = async (choisis: File[]) => {
    if (!choisis.length) return;
    setEnCours(true);
    setRefus(null);
    const forme = new FormData();
    for (const f of choisis) forme.append("fichiers", f);
    const r = await apiFetch("/api/lms/banque", { method: "POST", headers: getActiveAccountSlotHeaders(), body: forme }).catch(() => null);
    setEnCours(false);
    if (!r?.ok) return setRefus(((await r?.json().catch(() => ({}))) as Refus) ?? { error: "indisponible" });
    const neuf = (await r.json()) as Fichier;
    await charger();
    setOuvert(neuf.id);
  };

  const retirer = async (f: Fichier) => {
    if (!(await demander({ title: t("retirer"), message: t("banque_retirer_confirmer", { nom: f.nom }), confirmText: t("retirer"), variant: "destructive" }))) return;
    const r = await apiFetch(`/api/lms/banque?id=${encodeURIComponent(f.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setRefus({ error: "indisponible" });
    setFichiers((avant) => avant?.filter((x) => x.id !== f.id) ?? null);
  };

  const message = (r: Refus) => {
    const code = r.error && ERREURS.has(r.error) ? r.error : null;
    if (!code) return t("indisponible");
    return t(`banque_erreur_${code}`, { numeros: (r.numeros ?? []).join(", "), noms: (r.noms ?? []).join(", ") });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <ConfirmDialog {...confirmation} />
      <div className="flex items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        <input
          ref={entree}
          type="file"
          multiple
          accept=".md,text/markdown,image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf"
          className="hidden"
          onChange={(e) => {
            void deposer([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        {nouveau !== null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void creer(nouveau);
            }}
            className="ms-auto flex items-center gap-1"
          >
            <input autoFocus value={nouveau} onChange={(e) => setNouveau(e.target.value)} onBlur={() => !nouveau.trim() && setNouveau(null)} placeholder={t("editeur_nom")} aria-label={t("editeur_nom")} maxLength={120} className="w-44 rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
            <button type="submit" className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
              {t("editeur_creer")}
            </button>
          </form>
        ) : (
          <button type="button" onClick={() => setNouveau("")} title={t("editeur_nouveau")} aria-label={t("editeur_nouveau")} className="ms-auto rounded-md border border-border p-1.5 hover:bg-muted">
            <Plus className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => entree.current?.click()}
          disabled={enCours}
          title={t("banque_deposer_titre")}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50"
        >
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {t("depot_deposer")}
        </button>
        <DepuisFichiers formats={["md", "pdf", "png", "jpg", "jpeg", "webp", "gif", "svg"]} onFichier={(f) => void deposer([f])} disabled={enCours} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50" />
      </div>

      {refus && (
        <p role="alert" className="text-sm text-destructive">
          {message(refus)}
        </p>
      )}

      {!fichiers ? (
        !refus && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : fichiers.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("banque_vide")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {fichiers.map((f) => {
            const deplie = ouvert === f.id;
            return (
              <li key={f.id}>
                <div className="flex items-center gap-2 px-3 py-2 text-sm">
                  <button type="button" onClick={() => setOuvert(deplie ? null : f.id)} aria-expanded={deplie} className="flex min-w-0 flex-1 items-center gap-2 text-start">
                    {deplie ? <ChevronDown className="h-4 w-4 flex-none text-muted-foreground" /> : <ChevronRight className="h-4 w-4 flex-none text-muted-foreground" />}
                    <span className="truncate font-medium">{f.nom}</span>
                    <span className="flex-none tabular-nums text-muted-foreground">{t("banque_planches", { n: f.planches.length })}</span>
                    {f.images.length > 0 && <span className="hidden flex-none tabular-nums text-muted-foreground sm:inline">{t("banque_images", { n: f.images.length })}</span>}
                  </button>
                  <Link href={modifier(f.id) as never} title={t("banque_modifier")} aria-label={t("banque_modifier")} className="flex-none rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <button type="button" onClick={() => void retirer(f)} title={t("retirer")} aria-label={t("retirer")} className="flex-none rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {deplie && (
                  <div className="space-y-3 border-t border-border bg-muted/20 px-3 py-3">
                    {f.planches.map((p) => (
                      <section key={p.numero} className="space-y-1">
                        <h3 className="text-xs font-semibold text-muted-foreground">
                          <code className="select-all">{`![[${f.nom}#Planche ${p.numero}]]`}</code>
                        </h3>
                        <div className="min-w-0 overflow-x-auto text-sm">
                          <TexteDeMessage texte={sansSources(p.texte).replace(/!\[\[([^\]#|\n]+?)(?:#(\d+))?\]\]/g, (_, nom: string) => `▣ ${nom}`)} />
                        </div>
                      </section>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
