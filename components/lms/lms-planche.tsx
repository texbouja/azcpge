"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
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
  const editeur = useRef<Editor | null>(null);
  const entree = useRef<HTMLInputElement>(null);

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
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg">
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
          <div className="flex-1 space-y-3 overflow-y-auto p-4">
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
                  onChange={() => setEnregistree(false)}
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
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          {enregistree && !cleErreur && <span className="me-auto text-xs text-muted-foreground">{t("planche_enregistree")}</span>}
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
