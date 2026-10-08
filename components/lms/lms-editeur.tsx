"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { Check, FileDown, Loader2, Plus, Presentation, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { useAuthStore } from "@/stores/auth-store";
import { RichTextEditor } from "@/components/email/rich-text-editor";
import { Inclusion } from "@/components/lms/inclusion-tiptap";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { markdownEnTiptap, tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";

const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Les éditeurs** (chantier 0.32) — un document de `Contenu/`, dans les
 * Files de qui écrit. *Markdown* : le texte et sa visionneuse côte à côte
 * (un panneau à la fois au téléphone) ; *Texte riche* : TipTap, enregistré
 * en Markdown. L'enregistrement est automatique. *PDF* compose le rendu
 * exact, celui des planches.
 *
 * `?doc=<id>` ouvre un document — *Modifier* de *Ma banque* (0.30 revu).
 */
export type GenreDEditeur = "markdown" | "riche";

interface DocumentListe {
  id: string;
  nom: string;
  chemin: string;
}

interface Voisin {
  id: string;
  nom: string;
  type?: string;
  blobId?: string | null;
}

interface Ouvert extends DocumentListe {
  texte: string;
  fichiers: Voisin[];
}

type Etat = "enregistre" | "a_enregistrer" | "en_cours" | "echec";

const MEMOIRE = "azcpge.lms.editeur.document";
const MEMOIRE_PRESENTATION = "azcpge.lms.editeur.presentation";
const EXTENSIONS = [Inclusion];
const IMAGE = /^image\/(png|jpeg|webp|gif)$/;
const sansExtension = (nom: string) => nom.replace(/\.md$/i, "");

export function LmsEditeur({ genre, titre }: { genre: GenreDEditeur; titre: string }) {
  const t = useTranslations("lms");
  const depuis = useDepuisLaListe();
  const demande = depuis.parametre("doc");
  const [documents, setDocuments] = useState<DocumentListe[] | null>(null);
  const [ouvert, setOuvert] = useState<Ouvert | null>(null);
  const [texte, setTexte] = useState("");
  const [etat, setEtat] = useState<Etat>("enregistre");
  const [erreur, setErreur] = useState<string | null>(null);
  const [panneau, setPanneau] = useState<"texte" | "apercu">("texte");
  const [nouveau, setNouveau] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  const [presentation, setPresentation] = useState(false);
  /** Les images du dossier, lues pour la visionneuse : par nom, une URL d'objet. */
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());
  const client = useAuthStore((s) => s.client);
  const [depot, setDepot] = useState(false);
  const entree = useRef<HTMLInputElement>(null);
  const editeur = useRef<Editor | null>(null);
  const pose = useRef(false);
  /** Ce qui est au serveur : ce qui en diffère reste à enregistrer. */
  const enregistre = useRef("");

  const lister = useCallback(async () => {
    const r = await apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur("indisponible");
    setDocuments(((await r.json()) as { documents: DocumentListe[] }).documents);
  }, []);

  const ouvrir = useCallback(async (id: string) => {
    const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(id)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur(r?.status === 404 ? "contenu_introuvable" : "indisponible");
    const d = (await r.json()) as Ouvert;
    enregistre.current = d.texte;
    setOuvert(d);
    setTexte(d.texte);
    setEtat("enregistre");
    setErreur(null);
    try {
      localStorage.setItem(MEMOIRE, d.id);
    } catch {
      /* préférence de confort */
    }
  }, []);

  useEffect(() => {
    void lister();
    try {
      setPresentation(localStorage.getItem(MEMOIRE_PRESENTATION) === "1");
    } catch {
      /* préférence de confort */
    }
  }, [lister]);

  const basculerPresentation = () => {
    setPresentation((p) => {
      try {
        localStorage.setItem(MEMOIRE_PRESENTATION, p ? "0" : "1");
      } catch {
        /* préférence de confort */
      }
      return !p;
    });
  };

  // Les images du dossier se lisent une fois, pour la visionneuse ; leurs URL se rendent au départ.
  const cleDesImages = ouvert?.fichiers.map((f) => `${f.nom}|${f.blobId ?? ""}`).join(",") ?? "";
  useEffect(() => {
    if (!client || !ouvert) return;
    let vivant = true;
    const urls: string[] = [];
    void (async () => {
      const lues = new Map<string, string>();
      for (const f of ouvert.fichiers) {
        if (!f.blobId || !IMAGE.test(f.type ?? "")) continue;
        const url = await client.fetchBlobAsObjectUrl(f.blobId, f.nom, f.type, client.getFilesAccountId()).catch(() => null);
        if (url) {
          urls.push(url);
          lues.set(f.nom, url);
        }
      }
      if (vivant) setImages(lues);
    })();
    return () => {
      vivant = false;
      for (const u of urls) URL.revokeObjectURL(u);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, ouvert?.id, cleDesImages]);

  // Le document demandé, sinon le dernier ouvert, sinon le premier.
  useEffect(() => {
    if (!documents || ouvert) return;
    let retenu: string | null = null;
    try {
      retenu = localStorage.getItem(MEMOIRE);
    } catch {
      /* sans stockage, le premier */
    }
    const id = [demande, retenu].find((x) => x && documents.some((d) => d.id === x)) ?? documents[0]?.id;
    if (id) void ouvrir(id);
  }, [documents, ouvert, demande, ouvrir]);

  const enregistrer = useCallback(async () => {
    if (!ouvert || texte === enregistre.current) return;
    const envoye = texte;
    setEtat("en_cours");
    const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(ouvert.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ texte: envoye }),
    }).catch(() => null);
    if (!r?.ok) return setEtat("echec");
    enregistre.current = envoye;
    setEtat((e) => (e === "en_cours" ? "enregistre" : e));
  }, [ouvert, texte]);

  // L'enregistrement suit la frappe, une seconde après la dernière.
  useEffect(() => {
    if (!ouvert || texte === enregistre.current) return;
    setEtat("a_enregistrer");
    const minuteur = window.setTimeout(() => void enregistrer(), 1000);
    return () => window.clearTimeout(minuteur);
  }, [texte, ouvert, enregistrer]);

  const changerDeDocument = async (id: string) => {
    await enregistrer();
    setOuvert(null);
    await ouvrir(id);
  };

  const creer = async (nom: string) => {
    if (!nom.trim()) return setNouveau(null);
    await enregistrer();
    const r = await apiFetch("/api/lms/contenu", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ nom, texte: "" }),
    }).catch(() => null);
    if (!r?.ok) return setErreur("indisponible");
    const d = (await r.json()) as DocumentListe;
    setNouveau(null);
    await lister();
    setOuvert(null);
    await ouvrir(d.id);
  };

  const deposer = async (choisis: File[]) => {
    if (!ouvert || !choisis.length) return;
    setDepot(true);
    const forme = new FormData();
    for (const f of choisis) forme.append("fichiers", f);
    const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(ouvert.id)}/fichiers`, { method: "POST", headers: getActiveAccountSlotHeaders(), body: forme }).catch(() => null);
    setDepot(false);
    if (!r?.ok) return setErreur(((await r?.json().catch(() => ({}))) as { error?: string })?.error ?? "indisponible");
    const { fichiers } = (await r.json()) as { fichiers: Voisin[] };
    setOuvert((o) => o && { ...o, fichiers: [...o.fichiers, ...fichiers] });
  };

  const pdf = async () => {
    if (!ouvert) return;
    setCompose(true);
    setErreur(null);
    const r = await apiFetch("/api/lms/contenu/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ id: ouvert.id, texte }),
    }).catch(() => null);
    setCompose(false);
    if (!r?.ok) {
      const corps = (await r?.json().catch(() => ({}))) as { detail?: string } | undefined;
      return setErreur(corps?.detail ?? "indisponible");
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sansExtension(ouvert.nom)}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const messageDErreur = (e: string) => (e === "indisponible" ? t("indisponible") : t.has(`editeur_erreur_${e}`) ? t(`editeur_erreur_${e}`) : e);
  const champ = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        {nouveau !== null ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void creer(nouveau);
            }}
            className="flex items-center gap-1"
          >
            <input autoFocus value={nouveau} onChange={(e) => setNouveau(e.target.value)} onBlur={() => !nouveau.trim() && setNouveau(null)} placeholder={t("editeur_nom")} aria-label={t("editeur_nom")} maxLength={120} className={cn(champ, "w-48")} />
            <button type="submit" className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
              {t("editeur_creer")}
            </button>
          </form>
        ) : (
          documents &&
          documents.length > 0 && (
            <select value={ouvert?.id ?? ""} onChange={(e) => void changerDeDocument(e.target.value)} aria-label={t("editeur_document")} className={cn(champ, "max-w-[16rem]")}>
              {[...new Set(documents.map((d) => d.chemin))].map((chemin) => (
                <optgroup key={chemin || "/"} label={chemin ? `Contenu/${chemin}` : "Contenu"}>
                  {documents
                    .filter((d) => d.chemin === chemin)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {sansExtension(d.nom)}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          )
        )}
        {nouveau === null && (
          <button type="button" onClick={() => setNouveau("")} title={t("editeur_nouveau")} aria-label={t("editeur_nouveau")} className="rounded-md border border-border p-1.5 hover:bg-muted">
            <Plus className="h-4 w-4" />
          </button>
        )}
        {ouvert && (
          <span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
            {etat === "en_cours" || etat === "a_enregistrer" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : etat === "echec" ? (
              <span className="text-destructive">{t("cahier_echec")}</span>
            ) : (
              <Check className="h-3.5 w-3.5" aria-label={t("editeur_enregistre")} />
            )}
          </span>
        )}
        {ouvert && (
          <div className="ms-auto flex items-center gap-2">
            <input
              ref={entree}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
              className="hidden"
              onChange={(e) => {
                void deposer([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
            <button type="button" onClick={() => entree.current?.click()} disabled={depot} title={t("editeur_deposer_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
              {depot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span className="hidden sm:inline">{t("depot_deposer")}</span>
            </button>
            <button type="button" onClick={() => void pdf()} disabled={compose} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
              {compose ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
              PDF
            </button>
          </div>
        )}
      </div>

      {erreur && (
        <p role="alert" className="px-4 pt-2 text-sm text-destructive">
          {messageDErreur(erreur)}
        </p>
      )}

      {!documents ? (
        !erreur && <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : !ouvert ? (
        documents.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">{t("editeur_vide")}</p>
        ) : (
          <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
        )
      ) : genre === "markdown" ? (
        <>
          <div role="tablist" className="mx-4 mt-3 inline-flex self-start rounded-md border border-border p-0.5 text-sm md:hidden">
            {(["texte", "apercu"] as const).map((p) => (
              <button key={p} type="button" role="tab" aria-selected={panneau === p} onClick={() => setPanneau(p)} className={cn("rounded px-2.5 py-1", panneau === p ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                {t(p === "texte" ? "editeur_texte" : "editeur_apercu")}
              </button>
            ))}
          </div>
          <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 p-4 md:grid-cols-2">
            <div className={cn("flex min-h-0 min-w-0 flex-col", panneau !== "texte" && "hidden md:flex")}>
              <EditeurMarkdown key={ouvert.id} valeur={ouvert.texte} fichiers={ouvert.fichiers.map((f) => f.nom)} onChange={setTexte} pleineHauteur />
            </div>
            <div className={cn("flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md border border-border", panneau !== "apercu" && "hidden md:flex")}>
              <div className="flex flex-none items-center justify-end border-b border-border bg-muted/40 px-1 py-1">
                <button
                  type="button"
                  onClick={basculerPresentation}
                  aria-pressed={presentation}
                  title={t("editeur_presentation_titre")}
                  className={cn("inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs", presentation ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
                >
                  <Presentation className="h-3.5 w-3.5" />
                  {t("editeur_presentation")}
                </button>
              </div>
              <div className={cn("min-h-0 flex-1 overflow-auto", presentation ? "bg-muted/40 p-4" : "bg-background px-5 py-4")}>
                <VisionneuseMarkdown texte={texte} images={images} presentation={presentation} />
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="min-h-0 flex-1 space-y-2 overflow-auto p-4">
          {ouvert.fichiers.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) editeur.current?.chain().focus().insertContent({ type: "inclusion", attrs: { nom: e.target.value } }).run();
              }}
              aria-label={t("depot_inserer")}
              className={champ}
            >
              <option value="">{t("depot_inserer")}</option>
              {ouvert.fichiers.map((f) => (
                <option key={f.id} value={f.nom}>
                  {f.nom}
                </option>
              ))}
            </select>
          )}
          <RichTextEditor
            key={ouvert.id}
            extensionsEnPlus={EXTENSIONS}
            content=""
            onChange={() => {
              if (!editeur.current || pose.current) return;
              setTexte(tiptapEnMarkdown(editeur.current.getJSON() as NoeudTiptap));
            }}
            onEditorReady={(ed) => {
              editeur.current = ed;
              pose.current = true;
              try {
                ed.commands.setContent(markdownEnTiptap(ouvert.texte));
              } finally {
                pose.current = false;
              }
            }}
          />
        </div>
      )}
    </div>
  );
}
