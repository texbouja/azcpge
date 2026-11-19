"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Download, FileUp, Loader2, X } from "lucide-react";
import { useFocusTrap } from "@/hooks/use-focus-trap";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { lireLeFichier, lireUnFormulaire, OCTETS_MAX, type Lecture } from "@/lib/formulaires/import";
import { GUIDE_D_IMPORT } from "@/lib/formulaires/guide-import";
import type { OuDuFormulaire } from "@/components/formulaires/gestion";

/** Un formulaire trouvé dans un fichier : d'où il vient, ce qu'il est, ce que la règle en dit. */
interface Trouve {
  source: string;
  brut: unknown;
  enveloppe: boolean;
  lecture: Lecture | { ok: false; erreurs: string[] };
}

/**
 * **Importer des formulaires** (chantier 0.68.3) — des fichiers `.json` ou
 * une archive `.zip`, au format `azcpge.formulaire`, que l'on peut faire
 * produire par un modèle d'IA en lui donnant le guide. L'aperçu lit chaque
 * formulaire par la même règle que le serveur ; seuls les valides partent,
 * en brouillon, dans l'écran où l'on est.
 */
export function ImportDeFormulaires({ ou, nature, onFermer, onImporte }: { ou: OuDuFormulaire; nature: "sondage" | "quiz"; onFermer: () => void; onImporte: (n: number) => void }) {
  const t = useTranslations("formulaires");
  const id = useId();
  const [trouves, setTrouves] = useState<Trouve[]>([]);
  const [lecture, setLecture] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [guide, setGuide] = useState(false);
  const [copie, setCopie] = useState(false);
  const dialogue = useFocusTrap({ isActive: true, onEscape: onFermer, restoreFocus: true });

  const valides = trouves.filter((x) => x.lecture.ok);

  const lire = async (fichiers: FileList | null) => {
    if (!fichiers?.length) return;
    setLecture(true);
    setRefus(null);
    const lus: Trouve[] = [];
    const ajouter = (source: string, texte: string) => {
      const contenu = lireLeFichier(texte);
      if (!contenu.ok) return lus.push({ source, brut: null, enveloppe: false, lecture: { ok: false, erreurs: [contenu.erreur] } });
      contenu.formulaires.forEach((f, i) => {
        const l = lireUnFormulaire(f.brut, f.enveloppe);
        // La nature de l'écran : un quiz au LMS, un sondage au Mur.
        const lecture: Trouve["lecture"] = l.ok && l.formulaire.nature !== nature ? { ok: false, erreurs: [`nature : ici, un « ${nature} »`] } : l;
        lus.push({ source: contenu.formulaires.length > 1 ? `${source} · ${i + 1}` : source, brut: f.brut, enveloppe: f.enveloppe, lecture });
      });
    };
    for (const f of Array.from(fichiers)) {
      if (f.size > OCTETS_MAX) {
        lus.push({ source: f.name, brut: null, enveloppe: false, lecture: { ok: false, erreurs: [t("import_trop_gros")] } });
        continue;
      }
      if (/\.zip$/i.test(f.name)) {
        const { unzipSync, strFromU8 } = await import("fflate");
        try {
          const entrees = unzipSync(new Uint8Array(await f.arrayBuffer()), { filter: (e) => /\.json$/i.test(e.name) && !e.name.startsWith("__MACOSX/") });
          const noms = Object.keys(entrees).sort();
          if (!noms.length) lus.push({ source: f.name, brut: null, enveloppe: false, lecture: { ok: false, erreurs: [t("import_archive_vide")] } });
          for (const nom of noms) ajouter(`${f.name} › ${nom}`, strFromU8(entrees[nom]));
        } catch {
          lus.push({ source: f.name, brut: null, enveloppe: false, lecture: { ok: false, erreurs: [t("import_archive_illisible")] } });
        }
      } else {
        ajouter(f.name, await f.text());
      }
    }
    setTrouves(lus);
    setLecture(false);
  };

  const importer = async () => {
    setEnvoi(true);
    setRefus(null);
    try {
      const r = await apiFetch("/api/formulaires/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ ...ou, formulaires: valides.map((x) => ({ brut: x.brut, enveloppe: x.enveloppe })) }),
      });
      const c = (await r.json().catch(() => ({}))) as { crees?: unknown[]; refuses?: Array<{ index: number; erreurs: string[] }>; error?: string };
      if (c.refuses?.length) {
        // Le serveur fait foi : ce qu'il refuse se dit sur sa ligne.
        const refusesParIndex = new Map(c.refuses.map((x) => [x.index, x.erreurs]));
        let i = -1;
        setTrouves(trouves.map((x) => (x.lecture.ok ? (i++, refusesParIndex.has(i) ? { ...x, lecture: { ok: false, erreurs: refusesParIndex.get(i)! } } : x) : x)));
      }
      if (c.crees?.length) {
        onImporte(c.crees.length);
        if (!c.refuses?.length) onFermer();
      } else if (!r.ok) setRefus(t.has(`erreur_${c.error}`) ? t(`erreur_${c.error}`) : t("erreur_indisponible"));
    } catch {
      setRefus(t("erreur_indisponible"));
    } finally {
      setEnvoi(false);
    }
  };

  const copier = async () => {
    try {
      await navigator.clipboard.writeText(GUIDE_D_IMPORT);
      setCopie(true);
      setTimeout(() => setCopie(false), 2000);
    } catch {
      /* le presse-papier refusé : le guide reste à lire et à télécharger */
    }
  };
  const telecharger = () => {
    const url = URL.createObjectURL(new Blob([GUIDE_D_IMPORT], { type: "text/markdown;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "guide-import-formulaires.md" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const petit = "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted";
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-2 backdrop-blur-[1px] sm:p-4">
      <div ref={dialogue} role="dialog" aria-modal="true" aria-labelledby={`${id}-titre`} className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-lg border border-border bg-background shadow-xl">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          <h2 id={`${id}-titre`} className="text-base font-semibold">{t("import_titre")}</h2>
          <button type="button" onClick={() => setGuide((x) => !x)} aria-pressed={guide} className={cn(petit, "ms-auto", guide && "bg-muted")}>
            {t("import_guide")}
          </button>
          <button type="button" onClick={onFermer} aria-label={t("periode_renoncer")} className="rounded p-1.5 text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {guide ? (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => void copier()} className={petit}>
                  {copie ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {t(copie ? "import_guide_copie" : "import_guide_copier")}
                </button>
                <button type="button" onClick={telecharger} className={petit}>
                  <Download className="h-3.5 w-3.5" />
                  {t("import_guide_telecharger")}
                </button>
              </div>
              <pre className="max-h-[60dvh] overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted/40 p-3 font-mono text-xs leading-relaxed">{GUIDE_D_IMPORT}</pre>
            </div>
          ) : (
            <>
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-border px-4 py-6 text-center text-sm hover:bg-muted/40">
                {lecture ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <FileUp className="h-5 w-5 text-muted-foreground" />}
                <span className="font-medium">{t("import_choisir")}</span>
                <span className="text-xs text-muted-foreground">.json · .zip</span>
                <input type="file" accept=".json,.zip,application/json,application/zip" multiple className="sr-only" onChange={(e) => void lire(e.target.files)} />
              </label>
              {trouves.length > 0 && (
                <ul className="divide-y divide-border rounded-md border border-border">
                  {trouves.map((x, i) => (
                    <li key={i} className="space-y-1 px-3 py-2 text-sm">
                      <div className="flex items-start gap-2">
                        {x.lecture.ok ? <Check className="mt-0.5 h-4 w-4 flex-none text-emerald-600" /> : <X className="mt-0.5 h-4 w-4 flex-none text-destructive" />}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{x.lecture.ok ? x.lecture.formulaire.corps.titre : x.source}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {x.lecture.ok ? `${t("questions_n", { n: x.lecture.formulaire.corps.definition.elements?.length ?? 0 })} · ${x.source}` : null}
                          </p>
                        </div>
                      </div>
                      {!x.lecture.ok && (
                        <ul className="ms-6 space-y-0.5 font-mono text-xs text-destructive">
                          {x.lecture.erreurs.slice(0, 12).map((err, j) => (
                            <li key={j} className="break-words">{err}</li>
                          ))}
                          {x.lecture.erreurs.length > 12 && <li>…</li>}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {refus && <p role="alert" className="text-sm text-destructive">{refus}</p>}
            </>
          )}
        </div>

        {!guide && (
          <div className="flex justify-end gap-2 border-t border-border px-4 py-3">
            <Button variant="outline" onClick={onFermer}>{t("periode_renoncer")}</Button>
            <Button onClick={() => void importer()} disabled={envoi || !valides.length}>
              {envoi && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("import_bouton", { n: valides.length })}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
