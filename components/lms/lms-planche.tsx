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
import { markdownEnTiptap, tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { Superposition } from "@/components/sis/superposition";
import { RichTextEditor } from "@/components/email/rich-text-editor";

// CodeMirror ne se charge qu'ici, et qu'au besoin.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Les planches d'une colle** (chantier 0.22, lot 6) — **une par élève** :
 * les élèves passent en même temps, dans la même salle, chacun sur son
 * sujet. Le programme est celui de la colle. Chaque planche a trois modes, au choix
 * du colleur : un fichier déposé, le texte riche (l'éditeur du courrier,
 * formules comprises), le Markdown (texte pur). Passer du riche au Markdown
 * se fait sans perte, et le retour aussi (`markdownEnTiptap`) ; il ne prévient
 * que si le Markdown ne reviendrait pas identique.
 *
 * **L'aperçu se recompose à la frappe** (étape 4) : Typst, une seule page en
 * SVG — une image, que tout téléphone montre. Le PDF paginé, sur demande.
 */
type Mode = "fichier" | "riche" | "markdown";

interface PlancheLue {
  mode: Mode;
  source: string | null;
  fichier: string | null;
  fichierNom: string | null;
}

interface Eleve {
  id: string;
  nom: string;
  planche: PlancheLue | null;
}

/** Ce que le colleur a sous les yeux pour un élève, enregistré ou non. */
interface Brouillon {
  mode: Mode;
  markdown: string;
  riche: string | null;
  fichierNom: string | null;
  fichier: File | null;
  change: boolean;
}

const VIDE: Brouillon = { mode: "riche", markdown: "", riche: null, fichierNom: null, fichier: null, change: false };

const brouillonDe = (p: PlancheLue | null): Brouillon =>
  p
    ? { mode: p.mode, markdown: p.mode === "markdown" ? p.source ?? "" : "", riche: p.mode === "riche" ? p.source : null, fichierNom: p.fichierNom, fichier: null, change: false }
    : VIDE;

const enMarkdown = (b: Brouillon): string => {
  if (b.mode === "markdown") return b.markdown;
  try {
    return b.riche ? tiptapEnMarkdown(JSON.parse(b.riche) as NoeudTiptap) : "";
  } catch {
    return "";
  }
};

const aDuContenu = (b: Brouillon) => !!(b.fichier || b.fichierNom || b.markdown.trim() || (b.riche && enMarkdown(b).trim()));

export function LmsPlanche({ creneauId, semaine, titre, onFerme }: { creneauId: string; semaine: string; titre: string; onFerme: () => void }) {
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const [charge, setCharge] = useState(false);
  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>({});
  const [courant, setCourant] = useState<string | null>(null);
  const [programme, setProgramme] = useState("");
  const [programmeChange, setProgrammeChange] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enregistree, setEnregistree] = useState(false);
  const [apercu, setApercu] = useState<string | null>(null);
  const [refusApercu, setRefusApercu] = useState<string | null>(null);
  const [composeEnCours, setComposeEnCours] = useState(false);
  const [vue, setVue] = useState<"saisie" | "apercu">("saisie");
  const editeur = useRef<Editor | null>(null);
  /** Vrai pendant que l'éditeur reçoit la planche enregistrée : ce n'est pas une frappe. */
  const pose = useRef(false);
  const entree = useRef<HTMLInputElement>(null);

  const b = (courant && brouillons[courant]) || VIDE;
  const mode = b.mode;

  const modifier = useCallback(
    (id: string, changement: Partial<Brouillon>) => {
      setBrouillons((tous) => ({ ...tous, [id]: { ...(tous[id] ?? VIDE), ...changement, change: true } }));
      setEnregistree(false);
    },
    []
  );

  const charger = useCallback(async () => {
    const r = await apiFetch(`/api/lms/colles/planches?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() });
    const corps = r.ok ? ((await r.json()) as { programme: string | null; eleves: Eleve[] }) : { programme: null, eleves: [] };
    setEleves(corps.eleves);
    setBrouillons(Object.fromEntries(corps.eleves.map((e) => [e.id, brouillonDe(e.planche)])));
    setCourant(corps.eleves[0]?.id ?? null);
    setProgramme(corps.programme ?? "");
    setCharge(true);
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const changerDeMode = (voulu: Mode) => {
    if (!courant || voulu === mode) return;
    const changement: Partial<Brouillon> = { mode: voulu };
    if (mode === "riche" && voulu === "markdown") {
      // Sans perte : le JSON de l'éditeur, rendu en Markdown.
      changement.markdown = editeur.current ? tiptapEnMarkdown(editeur.current.getJSON() as NoeudTiptap) : enMarkdown(b);
    }
    if (mode === "markdown" && voulu === "riche") {
      // Le Markdown se lit dans les nœuds de l'éditeur ; on ne prévient que
      // s'il ne reviendrait pas identique (une autre écriture, du HTML…).
      const doc = markdownEnTiptap(b.markdown);
      if (tiptapEnMarkdown(doc).trim() !== b.markdown.trim() && !window.confirm(t("planche_vers_riche"))) return;
      changement.riche = JSON.stringify(doc);
    }
    modifier(courant, changement);
  };

  /** Un fichier à composer : celui qu'on vient de choisir, ou celui qui est enregistré. */
  const aComposer = mode !== "fichier" || !!(b.fichier || b.fichierNom);

  const composer = useCallback(
    async (format: "svg" | "pdf", signal?: AbortSignal) => {
      const corps = { creneauId, semaine, eleveId: courant, mode, markdown: mode === "fichier" ? "" : enMarkdown(b), programme, format };
      if (mode !== "fichier") {
        return apiFetch("/api/lms/colles/planches/apercu", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify(corps),
          signal,
        });
      }
      // Le fichier choisi et pas encore enregistré part avec la demande.
      const formulaire = new FormData();
      formulaire.set("corps", JSON.stringify(corps));
      if (b.fichier) formulaire.set("fichier", b.fichier);
      return apiFetch("/api/lms/colles/planches/apercu", { method: "POST", headers: getActiveAccountSlotHeaders(), body: formulaire, signal });
    },
    [creneauId, semaine, courant, mode, b, programme]
  );

  // Recomposé 600 ms après la dernière frappe ; une composition dépassée s'abandonne.
  useEffect(() => {
    if (!charge || !courant) return;
    if (!aComposer) {
      setApercu(null);
      setRefusApercu(null);
      return;
    }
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
  }, [charge, courant, aComposer, composer, t]);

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
    a.download = `planche-${semaine}-${(eleves.find((e) => e.id === courant)?.nom ?? "").replace(/\s+/g, "-")}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const aEnregistrer = Object.entries(brouillons).filter(([, x]) => x.change);

  const enregistrer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const planches = [];
      for (const [eleveId, x] of aEnregistrer) {
        let fichier: { blobId: string; nom: string; type: string } | undefined;
        if (x.mode === "fichier" && x.fichier) {
          if (!client) throw new Error("client");
          const { blobId, type } = await client.uploadBlob(x.fichier);
          fichier = { blobId, nom: x.fichier.name, type: type || x.fichier.type };
        }
        planches.push({ eleveId, mode: x.mode, source: x.mode === "markdown" ? x.markdown : x.mode === "riche" ? x.riche ?? JSON.stringify({ type: "doc" }) : null, fichier });
      }
      const r = await apiFetch("/api/lms/colles/planches", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, programme, planches }),
      });
      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(corps.error ?? "indisponible");
        return;
      }
      setBrouillons((tous) =>
        Object.fromEntries(Object.entries(tous).map(([id, x]) => [id, x.change ? { ...x, fichierNom: x.fichier?.name ?? x.fichierNom, fichier: null, change: false } : x]))
      );
      setProgrammeChange(false);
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
      <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-border bg-background shadow-lg lg:h-full lg:max-w-6xl">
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
          <div className={cn("min-w-0 flex-1 space-y-3 overflow-y-auto p-4", vue === "apercu" && "hidden lg:block")}>
            <div role="tablist" aria-label={t("planche_eleves")} className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
              {eleves.map((e) => {
                const x = brouillons[e.id] ?? VIDE;
                return (
                  <button
                    key={e.id}
                    type="button"
                    role="tab"
                    aria-selected={courant === e.id}
                    onClick={() => setCourant(e.id)}
                    className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm", courant === e.id ? "border-primary bg-primary/10 font-medium" : "border-border hover:bg-muted")}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", aDuContenu(x) ? "bg-primary" : "bg-muted-foreground/30")} />
                    {e.nom}
                    {x.change && <span aria-hidden>*</span>}
                  </button>
                );
              })}
            </div>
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
                {(b.fichier?.name ?? b.fichierNom) && (
                  <p className="flex items-center gap-2 text-sm">
                    <Paperclip className="w-4 h-4 text-muted-foreground" />
                    <span className="truncate">{b.fichier?.name ?? b.fichierNom}</span>
                  </p>
                )}
                <input ref={entree} type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { if (courant) modifier(courant, { fichier: e.target.files?.[0] ?? null }); e.target.value = ""; }} />
                <button type="button" onClick={() => entree.current?.click()} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                  {t("planche_choisir_fichier")}
                </button>
              </div>
            )}

            {mode === "riche" && (
              <div className="rounded-md border border-border">
                <RichTextEditor
                  key={courant}
                  content=""
                  onChange={() => {
                    if (!courant || !editeur.current || pose.current) return;
                    modifier(courant, { riche: JSON.stringify(editeur.current.getJSON()) });
                  }}
                  onEditorReady={(ed) => {
                    editeur.current = ed;
                    if (b.riche) {
                      pose.current = true;
                      try {
                        ed.commands.setContent(JSON.parse(b.riche));
                      } catch {
                        /* source illisible : l'éditeur reste vide */
                      } finally {
                        pose.current = false;
                      }
                    }
                  }}
                />
              </div>
            )}

            {mode === "markdown" && <EditeurMarkdown key={courant} valeur={b.markdown} onChange={(v) => courant && modifier(courant, { markdown: v })} />}

            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("planche_programme")}</span>
              <textarea value={programme} onChange={(e) => { setProgramme(e.target.value); setProgrammeChange(true); setEnregistree(false); }} rows={2} maxLength={2000} className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
            </label>
          </div>
          <div className={cn("relative min-w-0 flex-1 flex-col overflow-y-auto border-border bg-muted/40 p-3 lg:flex lg:border-s", vue === "apercu" ? "flex" : "hidden")}>
            {composeEnCours && <Loader2 className="absolute end-4 top-4 w-4 h-4 animate-spin text-muted-foreground" />}
            {refusApercu && <p className="mb-2 font-mono text-xs text-red-500">{refusApercu}</p>}
            {apercu && (
              <img src={apercu} alt={t("planche_apercu")} className={cn("w-full rounded bg-white shadow-sm", refusApercu && "opacity-50")} />
            )}
          </div>
          </div>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
          {enregistree && !cleErreur && <span className="me-auto text-xs text-muted-foreground">{t("planche_enregistree")}</span>}
          {charge && aComposer && (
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
          <button type="button" onClick={enregistrer} disabled={enCours || !charge || (!aEnregistrer.length && !programmeChange)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
