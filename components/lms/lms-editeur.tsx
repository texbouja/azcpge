"use client";

import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { imageBlobUrl } from "@/lib/file-preview";
import type { Editor } from "@tiptap/react";
import { Check, FileDown, Loader2, Plus, Save, Upload } from "lucide-react";
import { OeilPdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { VisionneuseMarkdown, type ProjetALire } from "@/components/lms/visionneuse-markdown";
import { useProjetDeLEditeur } from "@/hooks/use-projet-de-l-editeur";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { creerSource } from "@/lib/lms/source-de-texte";
import { FilDAriane } from "@/components/lms/fil-d-ariane";
import { garderBrouillon, oublierBrouillon, texteAOuvrir } from "@/lib/lms/brouillons";
import { useAuthStore } from "@/stores/auth-store";
import { RichTextEditor } from "@/components/email/rich-text-editor";
import { Inclusion } from "@/components/lms/inclusion-tiptap";
import { useDepuisLaListe } from "@/components/taches/depuis-la-liste";
import { markdownEnTiptap, tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { separerEntete } from "@/lib/lms/entete";
import { ligneDeLaCible, type Cible } from "@/lib/lms/recherche-inverse";
import type { EditorView } from "@codemirror/view";
import { SensDEcriture } from "@/components/lms/editeur/sens-d-ecriture";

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
  /** À soi : il s'écrit ; d'un autre compte : il se lit (12 oct.). */
  ecriture: boolean;
}

type Etat = "enregistre" | "modifie" | "en_cours" | "echec";

const MEMOIRE = "azcpge.lms.editeur.document";
const EXTENSIONS = [Inclusion, SensDEcriture];
const IMAGE = /^image\/(png|jpeg|webp|gif|svg\+xml)$/;
const sansExtension = (nom: string) => nom.replace(/\.md$/i, "");

export function LmsEditeur({ genre, titre }: { genre: GenreDEditeur; titre: string }) {
  const t = useTranslations("lms");
  const depuis = useDepuisLaListe();
  const demande = depuis.parametre("doc");
  /** Un document désigné par son chemin depuis la racine de *Fichiers* (0.32.8, 0.32.9). */
  const demandeParChemin = depuis.parametre("chemin");
  const [documents, setDocuments] = useState<DocumentListe[] | null>(null);
  const [ouvert, setOuvert] = useState<Ouvert | null>(null);
  const [etat, setEtat] = useState<Etat>("enregistre");
  const [erreur, setErreur] = useState<string | null>(null);
  const [panneau, setPanneau] = useState<"texte" | "apercu">("texte");
  // Le plein écran de l'éditeur (6 nov.) : le texte et l'aperçu, onglets compris, rien d'autre.
  const [pleinEcran, setPleinEcran] = useState(false);
  // En plein écran, la barre de l'éditeur couvre les deux volets : elle se pose ici.
  const [emplacementDeLaBarre, setEmplacementDeLaBarre] = useState<HTMLDivElement | null>(null);
  const [nouveau, setNouveau] = useState<string | null>(null);
  const [compose, setCompose] = useState(false);
  /** Les images du dossier, lues pour la visionneuse : par nom, une URL d'objet. */
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());
  const client = useAuthStore((s) => s.client);
  /** Le compte dont les brouillons sont gardés (0.32.5). */
  const compte = useAuthStore((s) => s.username) ?? "";
  /** Les types d'encadré du centre (0.32.2) : la visionneuse et la complétion. */
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const [depot, setDepot] = useState(false);
  const entree = useRef<HTMLInputElement>(null);
  const editeur = useRef<Editor | null>(null);
  const pose = useRef(false);
  /** L'en-tête YAML du document (0.32.7) : le texte riche ne l'édite pas, et le rend tel quel. */
  const enteteRiche = useRef("");
  /** Ce qui est au serveur : ce qui en diffère reste à enregistrer. */
  const enregistre = useRef("");
  /** Le texte en cours de frappe, hors de l'état React (0.32.4) : une touche ne refait pas l'écran. */
  const [source] = useState(() => creerSource());
  /**
   * **La recherche inverse** (0.35) : un Ctrl+clic dans l'aperçu amène le
   * texte à la ligne qui l'a produit — au milieu, sélectionnée. Au
   * téléphone, le texte repasse au premier plan d'abord : un éditeur caché
   * ne défile pas.
   */
  const vueMarkdown = useRef<EditorView | null>(null);
  const allerALaSource = useCallback((cible: Cible) => {
    const vue = vueMarkdown.current;
    if (!vue) return;
    const n = ligneDeLaCible(vue.state.doc.toString(), cible);
    if (n === null) return;
    setPanneau("texte");
    window.requestAnimationFrame(() => {
      const ligne = vue.state.doc.line(Math.min(n + 1, vue.state.doc.lines));
      // `EditorView` par la vue elle-même : l'importer ferait entrer CodeMirror,
      // chargé à la demande, dans le paquet de l'écran.
      const { scrollIntoView } = vue.constructor as typeof EditorView;
      vue.dispatch({ selection: { anchor: ligne.from, head: ligne.to }, effects: scrollIntoView(ligne.from, { y: "center" }) });
      vue.focus();
    });
  }, []);
  /** Le brouillon s'écrit dans le cache peu après la frappe ; Files, sur *Enregistrer* seulement (0.32.5). */
  const minuteur = useRef<number | undefined>(undefined);
  const ouvertId = useRef<string | null>(null);
  /** **Le dernier clic l'emporte** (14 oct.) : chaque ouverture porte un numéro, une réponse dépassée ne s'affiche pas. */
  const demandeEnCours = useRef(0);
  const [chargement, setChargement] = useState(false);
  /** Le projet du document ouvert se relit après chaque enregistrement (0.32.15). */
  const [versionDuProjet, setVersionDuProjet] = useState(0);
  const [ancreDuProjet, setAncreDuProjet] = useState<string | null>(null);

  const lister = useCallback(async () => {
    const r = await apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setErreur("indisponible");
    setDocuments(((await r.json()) as { documents: DocumentListe[] }).documents);
  }, []);

  const ouvrir = useCallback(async (id: string) => {
    const numero = ++demandeEnCours.current;
    setChargement(true);
    const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(id)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    const d = r?.ok ? ((await r.json().catch(() => null)) as Ouvert | null) : null;
    if (numero !== demandeEnCours.current) return;
    setChargement(false);
    if (!d) return setErreur(r?.status === 404 ? "contenu_introuvable" : "indisponible");
    enregistre.current = d.texte;
    window.clearTimeout(minuteur.current);
    // Un brouillon resté dans le cache l'emporte : il reste à enregistrer.
    // En lecture seule, le texte du propriétaire, jamais un brouillon resté en cache.
    const { texte, modifie } = d.ecriture === false ? { texte: d.texte, modifie: false } : texteAOuvrir(compte, d.id, d.texte);
    ouvertId.current = d.id;
    source.ecrire(texte);
    setOuvert({ ...d, texte });
    setEtat(modifie ? "modifie" : "enregistre");
    setErreur(null);
    try {
      localStorage.setItem(MEMOIRE, d.id);
    } catch {
      /* préférence de confort */
    }
    // L'adresse suit le document ouvert : un rechargement rouvre celui qu'on lit.
    const adresse = new URL(window.location.href);
    if (adresse.searchParams.get("doc") !== d.id) {
      adresse.searchParams.set("doc", d.id);
      adresse.searchParams.delete("chemin");
      window.history.replaceState(window.history.state, "", adresse);
    }
  }, [source, compte]);

  useEffect(() => {
    void lister();
    void apiFetch("/api/lms/encadres", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setEncadres(((await r.json()) as { types: TypeDEncadre[] }).types) : undefined))
      .catch(() => undefined);
  }, [lister]);


  // Les images du dossier se lisent une fois, pour la visionneuse ; leurs URL se rendent au départ.
  // Stable d'une frappe à l'autre : l'éditeur, mémoïsé, ne se refait pas (0.32.3).
  const nomsDesFichiers = useMemo(() => ouvert?.fichiers.map((f) => f.nom) ?? [], [ouvert?.fichiers]);
  const cleDesImages = ouvert?.fichiers.map((f) => `${f.nom}|${f.blobId ?? ""}`).join(",") ?? "";
  useEffect(() => {
    if (!client || !ouvert) return;
    let vivant = true;
    const urls: string[] = [];
    void (async () => {
      const lues = new Map<string, string>();
      for (const f of ouvert.fichiers) {
        if (!f.blobId || !IMAGE.test(f.type ?? "")) continue;
        // Par le socle, au nom de qui écrit (0.32.5) : comme le PDF, comme la lecture des élèves.
        const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(ouvert.id)}/fichiers/${encodeURIComponent(f.nom)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
        // Une SVG en data: (imageBlobUrl) : son origine opaque ne laisse rien s'exécuter dans le webmail.
        const url = r?.ok ? await imageBlobUrl(await r.blob(), f.type ?? undefined) : null;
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

  // Le document demandé, sinon le dernier ouvert ; sinon aucun — le fil d'Ariane choisit.
  // Une fois, à l'arrivée de la liste : jamais après un clic, qu'elle doublerait.
  const premiereOuverture = useRef(false);
  useEffect(() => {
    if (!documents || premiereOuverture.current) return;
    premiereOuverture.current = true;
    let retenu: string | null = null;
    try {
      retenu = localStorage.getItem(MEMOIRE);
    } catch {
      /* sans stockage, le premier */
    }
    const parChemin = demandeParChemin ? documents.find((d) => `${d.chemin ? `${d.chemin}/` : ""}${d.nom}` === demandeParChemin)?.id : undefined;
    const id = [demande, parChemin, retenu].find((x) => x && documents.some((d) => d.id === x));
    if (id) void ouvrir(id);
  }, [documents, demande, demandeParChemin, ouvrir]);

  /** Le brouillon, gardé sans attendre : avant de changer de document, ou d'enregistrer. */
  const garderMaintenant = useCallback(() => {
    if (minuteur.current === undefined) return;
    window.clearTimeout(minuteur.current);
    minuteur.current = undefined;
    const id = ouvertId.current;
    if (!id) return;
    const texte = source.lire();
    if (texte === enregistre.current) oublierBrouillon(compte, id);
    else garderBrouillon(compte, id, texte);
  }, [source, compte]);

  const enregistrer = useCallback(async () => {
    garderMaintenant();
    const envoye = source.lire();
    // Un document d'un autre compte ne s'enregistre pas, Ctrl+S compris (12 oct.).
    if (!ouvert || ouvert.ecriture === false) return;
    if (envoye === enregistre.current) {
      oublierBrouillon(compte, ouvert.id);
      return setEtat("enregistre");
    }
    setEtat("en_cours");
    const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(ouvert.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ texte: envoye }),
    }).catch(() => null);
    if (!r?.ok) {
      // Un document partagé en lecture : il se lit, ne s'enregistre pas (0.32.9).
      if (r?.status === 403) setErreur("lecture_seule");
      return setEtat("echec");
    }
    enregistre.current = envoye;
    setVersionDuProjet((v) => v + 1);
    // Une frappe pendant l'envoi reste dans le cache, à enregistrer.
    if (source.lire() === envoye) {
      oublierBrouillon(compte, ouvert.id);
      setEtat("enregistre");
    } else setEtat("modifie");
  }, [ouvert, source, compte, garderMaintenant]);

  // **Le projet en plusieurs pages** (0.32.15) : la visionneuse montre le projet entier, `[[page]]` y navigue.
  const ouvertPourLeProjet = useMemo(() => (ouvert ? { id: ouvert.id, lire: () => source.lire() } : null), [ouvert, source]);
  const projetOuvert = useProjetDeLEditeur(documents, ouvertPourLeProjet, versionDuProjet);
  const projetALire = useMemo<ProjetALire | undefined>(
    () =>
      projetOuvert
        ? {
            arbre: projetOuvert.arbre,
            courante: projetOuvert.courante,
            nomDeLaRacine: projetOuvert.nomDeLaRacine,
            ancre: ancreDuProjet,
            ouvrir: (chemin, ancre) => {
              const id = projetOuvert.documentDe(chemin);
              if (!id) return;
              setAncreDuProjet(ancre ?? null);
              // Le brouillon de la page quittée se garde, comme en changeant de document.
              garderMaintenant();
              void ouvrir(id);
            },
          }
        : undefined,
    [projetOuvert, ancreDuProjet, ouvrir, garderMaintenant]
  );

  // Ctrl+S (⌘S) enregistre, où que soit le curseur.
  const enregistrerParLeClavier = useRef(enregistrer);
  enregistrerParLeClavier.current = enregistrer;
  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void enregistrerParLeClavier.current();
      }
    };
    window.addEventListener("keydown", touche, true);
    return () => window.removeEventListener("keydown", touche, true);
  }, []);

  // La frappe ne touche que le cache, peu après la dernière touche ; l'état ne change qu'à la première.
  useEffect(() => () => garderMaintenant(), [garderMaintenant]);
  const aChange = useCallback(() => {
    setEtat((e) => (e === "en_cours" ? e : "modifie"));
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(garderMaintenant, 400);
  }, [garderMaintenant]);
  const changerLeTexte = useCallback(
    (t: string) => {
      source.ecrire(t);
      aChange();
    },
    [source, aChange],
  );

  const changerDeDocument = async (id: string) => {
    garderMaintenant();
    setOuvert(null);
    await ouvrir(id);
  };

  const creer = async (nom: string) => {
    if (!nom.trim()) return setNouveau(null);
    garderMaintenant();
    const r = await apiFetch("/api/lms/contenu", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      // À côté du document ouvert (0.32.9) ; sinon dans `Contenu/`.
      body: JSON.stringify({ nom, texte: "", aCoteDe: ouvert?.id }),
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

  /** Le PDF du texte tel qu'il est à l'écran : lu dans la liseuse (0.37.3) ou téléchargé. */
  const blobDuPdf = async () => {
    if (!ouvert) throw new Error("sans_document");
    setErreur(null);
    const r = await apiFetch("/api/lms/contenu/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ id: ouvert.id, texte: source.lire() }),
    }).catch(() => null);
    if (!r?.ok) {
      const corps = (await r?.json().catch(() => ({}))) as { detail?: string } | undefined;
      setErreur(corps?.detail ?? "indisponible");
      throw new Error("composition");
    }
    return r.blob();
  };
  const pdf = async () => {
    if (!ouvert) return;
    setCompose(true);
    const blob = await blobDuPdf().catch(() => null);
    setCompose(false);
    if (blob) enregistrerLeBlob(blob, `${sansExtension(ouvert.nom)}.pdf`);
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
            <FilDAriane documents={documents} courant={ouvert?.id ?? null} modifie={etat === "modifie" || etat === "echec"} onOuvrir={(id) => void changerDeDocument(id)} />
          )
        )}
        {nouveau === null && (
          <button type="button" onClick={() => setNouveau("")} title={t("editeur_nouveau")} aria-label={t("editeur_nouveau")} className="rounded-md border border-border p-1.5 hover:bg-muted">
            <Plus className="h-4 w-4" />
          </button>
        )}
        {ouvert && ouvert.ecriture === false && (
          <span title={t("editeur_lecture_seule_titre")} className="rounded-md border border-border px-2.5 py-1.5 text-xs text-muted-foreground">
            {t("editeur_lecture_seule")}
          </span>
        )}
        {ouvert && ouvert.ecriture !== false && (
          <button
            type="button"
            onClick={() => void enregistrer()}
            disabled={etat === "enregistre" || etat === "en_cours"}
            title={`${t("editeur_enregistrer")} (Ctrl+S)`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm disabled:opacity-50",
              etat === "enregistre" ? "border border-border" : "bg-primary text-primary-foreground",
            )}
          >
            {etat === "en_cours" ? <Loader2 className="h-4 w-4 animate-spin" /> : etat === "enregistre" ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            <span className="hidden sm:inline">{t(etat === "enregistre" ? "editeur_enregistre" : "editeur_enregistrer")}</span>
          </button>
        )}
        {etat === "echec" && <span role="alert" className="text-xs text-destructive">{t("cahier_echec")}</span>}
        {ouvert && (
          <div className="ms-auto flex items-center gap-2">
            <input
              ref={entree}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf"
              className="hidden"
              onChange={(e) => {
                void deposer([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
            <button type="button" onClick={() => entree.current?.click()} disabled={depot || ouvert.ecriture === false} title={t("editeur_deposer_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
              {depot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span className="hidden sm:inline">{t("depot_deposer")}</span>
            </button>
            <DepuisFichiers formats={["pdf", "png", "jpg", "jpeg", "webp", "gif", "svg"]} onFichier={(f) => void deposer([f])} disabled={depot || ouvert.ecriture === false} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-muted disabled:opacity-50" />
            <OeilPdf titre={sansExtension(ouvert.nom)} cle={`document:${ouvert.id}`} nomDuFichier={`${sansExtension(ouvert.nom)}.pdf`} charger={blobDuPdf} disabled={compose} className="border border-border" />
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
        ) : !chargement ? (
          null
        ) : (
          <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
        )
      ) : genre === "markdown" ? (
        <div className={cn("flex min-h-0 flex-1 flex-col", pleinEcran && "fixed inset-0 z-50 bg-background")}>
          {pleinEcran && <div ref={setEmplacementDeLaBarre} className="flex-none" />}
          <div className="mx-4 mt-3 flex items-center gap-2 md:hidden">
            <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
              {(["texte", "apercu"] as const).map((p) => (
                <button key={p} type="button" role="tab" aria-selected={panneau === p} onClick={() => setPanneau(p)} className={cn("rounded px-2.5 py-1", panneau === p ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  {t(p === "texte" ? "editeur_markdown" : "editeur_apercu")}
                </button>
              ))}
            </div>
          </div>
          <div className={cn("grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-4 md:grid-cols-2", pleinEcran ? "p-2 md:p-3" : "p-4")}>
            <div className={cn("flex min-h-0 min-w-0 flex-col", panneau !== "texte" && "hidden md:flex")}>
              <EditeurMarkdown
                key={ouvert.id}
                valeur={ouvert.texte}
                fichiers={nomsDesFichiers}
                onChange={changerLeTexte}
                encadres={encadres}
                pleineHauteur
                lectureSeule={ouvert.ecriture === false}
                onVue={(v) => (vueMarkdown.current = v)}
                pleinEcran={pleinEcran}
                onPleinEcran={setPleinEcran}
                barreDans={pleinEcran ? emplacementDeLaBarre : null}
              />
            </div>
            <VisionneuseMarkdown
              source={source}
              images={images}
              encadres={encadres}
              onRechercheInverse={allerALaSource}
              projet={projetALire}
              className={cn("min-w-0 rounded-md border border-border", panneau !== "apercu" && "hidden md:flex")}
            />
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 space-y-2 overflow-auto p-4">
          {(() => {
            const yaml = separerEntete(ouvert.texte).entete?.yaml.trim();
            return yaml ? (
              <pre title="YAML" className="overflow-x-auto rounded-md border border-border bg-muted/40 px-3 py-1.5 font-mono text-xs text-muted-foreground">
                {yaml}
              </pre>
            ) : null;
          })()}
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
            avecPleinEcran
            content=""
            onChange={() => {
              if (!editeur.current || pose.current) return;
              const ed = editeur.current;
              // Sérialisé à la lecture seulement : à l'enregistrement, pas à chaque touche.
              source.differer(() => enteteRiche.current + tiptapEnMarkdown(ed.getJSON() as NoeudTiptap));
              aChange();
            }}
            onEditorReady={(ed) => {
              editeur.current = ed;
              if (ouvert.ecriture === false) ed.setEditable(false);
              pose.current = true;
              try {
                const { entete, corps } = separerEntete(ouvert.texte);
                enteteRiche.current = entete?.brut ?? "";
                ed.commands.setContent(markdownEnTiptap(corps));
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
