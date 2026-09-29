"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { Download, FileText, Loader2, Paperclip, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";
import { tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { Superposition } from "@/components/sis/superposition";
import { RichTextEditor } from "@/components/email/rich-text-editor";

// CodeMirror ne se charge qu'ici, et qu'au besoin.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **La planche d'une colle** (chantier 0.22, lot 6) — trois modes, au choix
 * du colleur : un fichier déposé, le texte riche (l'éditeur du courrier,
 * formules comprises), le Markdown (texte pur). Passer du riche au Markdown
 * se fait sans perte ; le sens inverse prévient, puis garde le texte.
 *
 * **L'aperçu se recompose à la frappe** (étape 4) : Typst, une seule page en
 * SVG — une image, que tout téléphone montre. Le PDF paginé, sur demande.
 */
type Mode = "fichier" | "riche" | "markdown";

interface Planche {
  mode: Mode;
  source: string | null;
  programme: string | null;
  fichier: string | null;
  fichierNom: string | null;
}

export function LmsPlanche({ creneauId, semaine, titre, onFerme }: { creneauId: string; semaine: string; titre: string; onFerme: () => void }) {
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const [charge, setCharge] = useState(false);
  const [mode, setMode] = useState<Mode>("riche");
  const [markdown, setMarkdown] = useState("");
  const [riche, setRiche] = useState<string | null>(null);
  const [programme, setProgramme] = useState("");
  const [fichierNom, setFichierNom] = useState<string | null>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistree, setEnregistree] = useState(false);
  const [frappe, setFrappe] = useState(0);
  const [apercu, setApercu] = useState<string | null>(null);
  const [refusApercu, setRefusApercu] = useState<string | null>(null);
  const [composeEnCours, setComposeEnCours] = useState(false);
  const [vue, setVue] = useState<"saisie" | "apercu">("saisie");
  const editeur = useRef<Editor | null>(null);
  const entree = useRef<HTMLInputElement>(null);

  /** Le texte tapé, en Markdown : le riche se convertit ici, comme au changement de mode. */
  const enMarkdown = useCallback(() => {
    if (mode === "markdown") return markdown;
    if (editeur.current) return tiptapEnMarkdown(editeur.current.getJSON() as NoeudTiptap);
    try {
      return riche ? tiptapEnMarkdown(JSON.parse(riche) as NoeudTiptap) : "";
    } catch {
      return "";
    }
  }, [mode, markdown, riche]);

  const composer = useCallback(
    async (format: "svg" | "pdf", signal?: AbortSignal) =>
      apiFetch("/api/lms/colles/planches/apercu", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, markdown: enMarkdown(), programme, format }),
        signal,
      }),
    [creneauId, semaine, enMarkdown, programme]
  );

  // Recomposé 600 ms après la dernière frappe ; une composition dépassée s'abandonne.
  useEffect(() => {
    if (!charge || mode === "fichier") return;
    const abandon = new AbortController();
    const minuteur = window.setTimeout(async () => {
      setComposeEnCours(true);
      try {
        const r = await composer("svg", abandon.signal);
        if (r.ok) {
          const url = URL.createObjectURL(await r.blob());
          setApercu((avant) => {
            if (avant) URL.revokeObjectURL(avant);
            return url;
          });
          setRefusApercu(null);
        } else {
          const corps = (await r.json().catch(() => ({}))) as { detail?: string };
          setRefusApercu(corps.detail ?? t("erreur_indisponible"));
        }
      } catch {
        /* abandonnée par une frappe plus récente */
      } finally {
        if (!abandon.signal.aborted) setComposeEnCours(false);
      }
    }, 600);
    return () => {
      window.clearTimeout(minuteur);
      abandon.abort();
    };
  }, [charge, mode, markdown, programme, frappe, composer, t]);

  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  const telechargerLePdf = async () => {
    const r = await composer("pdf");
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { detail?: string };
      setRefusApercu(corps.detail ?? t("erreur_indisponible"));
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `planche-${semaine}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/colles/planches?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() });
    const corps = r.ok ? ((await r.json()) as { planche: Planche | null }) : { planche: null };
    const p = corps.planche;
    if (p) {
      setMode(p.mode);
      if (p.mode === "markdown") setMarkdown(p.source ?? "");
      if (p.mode === "riche") setRiche(p.source);
      setProgramme(p.programme ?? "");
      setFichierNom(p.fichierNom);
    }
    setCharge(true);
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const changerDeMode = (voulu: Mode) => {
    if (voulu === mode) return;
    if (mode === "riche" && voulu === "markdown" && editeur.current) {
      // Sans perte : le JSON de l'éditeur, rendu en Markdown.
      setMarkdown(tiptapEnMarkdown(editeur.current.getJSON() as NoeudTiptap));
    }
    if (mode === "markdown" && voulu === "riche") {
      if (markdown.trim() && !window.confirm(t("planche_vers_riche"))) return;
      setRiche(JSON.stringify({ type: "doc", content: markdown.split(/\n{2,}/).filter(Boolean).map((para) => ({ type: "paragraph", content: [{ type: "text", text: para }] })) }));
    }
    setMode(voulu);
    setEnregistree(false);
  };

  const enregistrer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      let depose: { blobId: string; nom: string; type: string } | undefined;
      if (mode === "fichier" && fichier) {
        if (!client) throw new Error("client");
        const { blobId, type } = await client.uploadBlob(fichier);
        depose = { blobId, nom: fichier.name, type: type || fichier.type };
      }
      const source = mode === "markdown" ? markdown : mode === "riche" ? JSON.stringify(editeur.current?.getJSON() ?? JSON.parse(riche ?? '{"type":"doc"}')) : null;
      const r = await apiFetch("/api/lms/colles/planches", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, mode, source, programme, fichier: depose }),
      });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(corps.error ?? "indisponible");
        return;
      }
      if (depose) {
        setFichierNom(depose.nom);
        setFichier(null);
      }
      setEnregistree(true);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;

  return (
    <Superposition>
      <div className={cn("flex max-h-full w-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg", mode === "fichier" ? "max-w-3xl" : "max-w-3xl lg:h-full lg:max-w-6xl")}>
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <FileText className="w-4 h-4 text-muted-foreground" />
          <h2 className="min-w-0 truncate text-base font-semibold">{titre}</h2>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="ms-auto rounded p-1 hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>

        {!charge ? (
          <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />
        ) : (
          <div className="flex min-h-0 flex-1">
          <div className={cn("min-w-0 flex-1 space-y-3 overflow-y-auto p-4", mode !== "fichier" && vue === "apercu" && "hidden lg:block")}>
            <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
              {(["fichier", "riche", "markdown"] as Mode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => changerDeMode(m)}
                  className={cn("rounded px-3 py-1", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                >
                  {t(`planche_mode_${m}`)}
                </button>
              ))}
            </div>

            {mode === "fichier" && (
              <div className="space-y-2">
                {(fichier?.name ?? fichierNom) && (
                  <p className="flex items-center gap-2 text-sm">
                    <Paperclip className="w-4 h-4 text-muted-foreground" />
                    <span className="truncate">{fichier?.name ?? fichierNom}</span>
                  </p>
                )}
                <input ref={entree} type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { setFichier(e.target.files?.[0] ?? null); setEnregistree(false); }} />
                <button type="button" onClick={() => entree.current?.click()} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                  {t("planche_choisir_fichier")}
                </button>
              </div>
            )}

            {mode === "riche" && (
              <div className="rounded-md border border-border">
                <RichTextEditor
                  content=""
                  onChange={() => { setEnregistree(false); setFrappe((n) => n + 1); }}
                  onEditorReady={(ed) => {
                    editeur.current = ed;
                    if (riche) {
                      try {
                        ed.commands.setContent(JSON.parse(riche));
                      } catch {
                        /* source illisible : l'éditeur reste vide */
                      }
                    }
                  }}
                />
              </div>
            )}

            {mode === "markdown" && <EditeurMarkdown valeur={markdown} onChange={(v) => { setMarkdown(v); setEnregistree(false); }} />}

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("planche_programme")}</span>
              <textarea value={programme} onChange={(e) => { setProgramme(e.target.value); setEnregistree(false); }} rows={2} maxLength={2000} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
            </label>
          </div>
          {mode !== "fichier" && (
            <div className={cn("relative min-w-0 flex-1 flex-col overflow-y-auto border-border bg-muted/40 p-3 lg:flex lg:border-s", vue === "apercu" ? "flex" : "hidden")}>
              {composeEnCours && <Loader2 className="absolute end-4 top-4 w-4 h-4 animate-spin text-muted-foreground" />}
              {refusApercu && <p className="mb-2 font-mono text-xs text-red-500">{refusApercu}</p>}
              {apercu && (
                <img src={apercu} alt={t("planche_apercu")} className={cn("w-full rounded bg-white shadow-sm", refusApercu && "opacity-50")} />
              )}
            </div>
          )}
          </div>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          {enregistree && !cleErreur && <span className="me-auto text-xs text-muted-foreground">{t("planche_enregistree")}</span>}
          {mode !== "fichier" && charge && (
            <>
              <button type="button" onClick={() => setVue(vue === "apercu" ? "saisie" : "apercu")} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted lg:hidden">
                {t(vue === "apercu" ? "planche_saisie" : "planche_apercu")}
              </button>
              <button type="button" onClick={telechargerLePdf} title={t("planche_pdf_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                <Download className="w-4 h-4" />
                PDF
              </button>
            </>
          )}
          <button type="button" onClick={onFerme} className="ms-auto rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("fermer")}
          </button>
          <button type="button" onClick={enregistrer} disabled={enCours || !charge || (mode === "fichier" && !fichier && !fichierNom)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
