"use client";

import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { BoutonScanner } from "@/components/scan/bouton-scanner";
import { useCallback, useDeferredValue, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { Download, FileText, Image as IconeImage, Loader2, Paperclip, Send, Trash2, Upload } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { donneesDuRefus, refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import { ProgrammeLu, type ProgrammeDeColle } from "@/components/lms/lms-programme-de-colle";
import { tiptapEnMarkdown, type NoeudTiptap } from "@/lib/sis/tiptap-markdown";
import { nomsInclus } from "@/lib/sis/inclusions";
import { Inclusion } from "@/components/lms/inclusion-tiptap";
import { RichTextEditor } from "@/components/email/rich-text-editor";
import { PlancheHtml } from "@/components/lms/planche-html";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { LecturePdf, enregistrerLeBlob } from "@/components/lms/lecture-pdf";
import { FenetreFormatDesPlanches } from "@/components/lms/format-des-planches";
import { formatEnAdresse, type FormatDesPlanches } from "@/lib/sis/format-des-planches";
import { SensDEcriture } from "@/components/lms/editeur/sens-d-ecriture";
import { convertir } from "@/components/lms/editeur-de-texte";

// CodeMirror ne se charge qu'ici, et qu'au besoin.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Les planches d'une colle** (chantier 0.22, lot 6) — **une par élève** :
 * les élèves passent en même temps, dans la même salle, chacun sur son
 * sujet. Le programme est celui de la semaine, posé par le professeur de la
 * matière (0.28), en lecture. Chaque planche a trois modes, au choix
 * du colleur : un fichier déposé, le texte riche (l'éditeur du courrier,
 * formules comprises), le Markdown (texte pur). Passer du riche au Markdown
 * se fait sans perte, et le retour aussi (`markdownEnTiptap`) ; il ne prévient
 * que si le Markdown ne reviendrait pas identique.
 *
 * **L'aperçu suit la frappe** (0.19) : le rendu HTML des éditeurs, dans la
 * page, replié à la largeur de l'écran — l'élève, le programme, puis la
 * planche. Plus de composition au serveur à chaque pause : Typst ne sert
 * plus qu'au PDF, sur demande.
 */
/** Texte (riche) ou Markdown, l'un ou l'autre, convertibles sans perte (6 nov.). Les fichiers sont au dépôt de la séance. */
type Mode = "riche" | "markdown";

interface PlancheLue {
  mode: Mode;
  source: string | null;
}

interface Eleve {
  id: string;
  nom: string;
  planche: PlancheLue | null;
}

/** Un fichier du dépôt de la séance, commun aux planches. */
interface Depose {
  id: string;
  nom: string;
  type: string;
  taille: number | null;
  blobId: string | null;
}

/** Ce que le colleur a sous les yeux pour un élève, enregistré ou non. */
interface Brouillon {
  mode: Mode;
  markdown: string;
  riche: string | null;
  change: boolean;
}

const VIDE: Brouillon = { mode: "riche", markdown: "", riche: null, change: false };

const brouillonDe = (p: PlancheLue | null): Brouillon =>
  p ? { mode: p.mode === "markdown" ? "markdown" : "riche", markdown: p.mode === "markdown" ? p.source ?? "" : "", riche: p.mode === "riche" ? p.source : null, change: false } : VIDE;

/** Le texte de la planche en Markdown, inclusions comprises (`![[nom]]`). */
const enMarkdown = (b: Brouillon): string => {
  if (b.mode === "markdown") return b.markdown;
  try {
    return b.riche ? tiptapEnMarkdown(JSON.parse(b.riche) as NoeudTiptap) : "";
  } catch {
    return "";
  }
};

const aDuContenu = (b: Brouillon) => !!enMarkdown(b).trim();

/** Le nom proposé au prochain scan : `scan-01.pdf`, `scan-02.pdf`…, le premier libre du dépôt. */
const scanSuivant = (pris: string[]): string => {
  for (let n = 1; ; n++) {
    const nom = `scan-${String(n).padStart(2, "0")}.pdf`;
    if (!pris.includes(nom)) return nom;
  }
};

/** Les nœuds en plus de l'éditeur riche : l'inclusion d'un fichier du dépôt. */
const EXTENSIONS_DE_LA_PLANCHE = [Inclusion, SensDEcriture];

export function LmsPlanche({
  creneauId,
  semaine,
  entete,
  onFerme,
}: {
  creneauId: string;
  semaine: string;
  /** La barre de l'écran de travail (0.22.5) : elle reçoit de quoi partir sans rien perdre. */
  entete: (partir: (suite: () => void) => void) => React.ReactNode;
  onFerme: () => void;
}) {
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [charge, setCharge] = useState(false);
  const [eleves, setEleves] = useState<Eleve[]>([]);
  const [brouillons, setBrouillons] = useState<Record<string, Brouillon>>({});
  const [courant, setCourant] = useState<string | null>(null);
  // Le programme de la semaine, posé par le professeur (0.28) : en lecture.
  const [programme, setProgramme] = useState<ProgrammeDeColle | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [refus, setRefus] = useState<RefusDeQuota | null>(null);
  const [enregistree, setEnregistree] = useState(false);
  /** Ce que le PDF a refusé, dit à l'endroit de l'aperçu. */
  const [refusDuPdf, setRefusDuPdf] = useState<string | null>(null);
  const [choixDuFormat, setChoixDuFormat] = useState(false);
  const [planchesVues, setPlanchesVues] = useState<FormatDesPlanches | null>(null);
  /** Le compte où vit le dépôt (`lms`) : ses fichiers s'y lisent pour l'aperçu. */
  const [compteDuDepot, setCompteDuDepot] = useState<string | null>(null);
  const [vue, setVue] = useState<"saisie" | "apercu">("saisie");
  // **Le plein écran** (7 nov.) : l'éditeur et l'aperçu, rien d'autre ; la barre d'outils au-dessus des deux.
  const [pleinEcran, setPleinEcran] = useState(false);
  const [emplacementDeLaBarre, setEmplacementDeLaBarre] = useState<HTMLDivElement | null>(null);
  /** Le dépôt de la séance (0.22.9) : commun aux planches ; gelé la colle close. */
  const [depots, setDepots] = useState<Depose[]>([]);
  /** Les planches de la banque du colleur (0.30), `Nom#Planche N`. */
  const [banque, setBanque] = useState<string[]>([]);
  /** Monte l'éditeur Markdown de nouveau quand le serveur a copié des planches. */
  const [remonte, setRemonte] = useState(0);
  const [close, setClose] = useState(false);
  const [depotEnCours, setDepotEnCours] = useState(false);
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
    const corps = r.ok
      ? ((await r.json()) as { programme: ProgrammeDeColle | null; eleves: Eleve[]; depots: Depose[]; close: boolean; lmsId: string | null })
      : { programme: null, eleves: [], depots: [], close: false, lmsId: null };
    setEleves(corps.eleves);
    setDepots(corps.depots ?? []);
    setClose(!!corps.close);
    setBrouillons(Object.fromEntries(corps.eleves.map((e) => [e.id, brouillonDe(e.planche)])));
    setCourant(corps.eleves[0]?.id ?? null);
    setProgramme(corps.programme);
    setCompteDuDepot(corps.lmsId ?? null);
    setCharge(true);
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  useEffect(() => {
    void (async () => {
      const r = await apiFetch("/api/lms/banque", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      if (!r?.ok) return;
      const { fichiers } = (await r.json()) as { fichiers: Array<{ nom: string; planches: Array<{ numero: number }> }> };
      setBanque(fichiers.flatMap((f) => f.planches.map((p) => `${f.nom}#Planche ${p.numero}`)));
    })();
  }, []);

  /** Copie une planche de la banque : son texte, et ses images au dépôt. */
  const copierDeLaBanque = useCallback(
    async (lien: string): Promise<string | null> => {
      const r = await apiFetch("/api/lms/colles/planches/banque", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine, lien }),
      }).catch(() => null);
      const corps = (await r?.json().catch(() => ({}))) as { texte?: string; deposes?: Depose[]; error?: string } | undefined;
      if (!r?.ok || !corps?.texte) {
        setErreur(corps?.error ?? "indisponible");
        return null;
      }
      if (corps.deposes?.length) setDepots((avant) => [...avant, ...corps.deposes!]);
      return corps.texte;
    },
    [creneauId, semaine]
  );

  /**
   * **Passer du texte au Markdown, et retour, sans rien perdre** (6 nov. —
   * l'exclusion de 0.22.9 venait d'une conversion qui ajoutait du formatage
   * à chaque passage ; elle est exacte depuis, comme dans les autres
   * éditeurs). On ne prévient que si l'éditeur riche réécrirait une partie
   * du Markdown.
   */
  const changerDeMode = (voulu: Mode) => {
    if (!courant || voulu === mode) return;
    const w = convertir(mode === "markdown" ? b.markdown : (b.riche ?? ""), voulu);
    if (aDuContenu(b) && !w.fidele && !window.confirm(t("planche_vers_riche"))) return;
    modifier(courant, voulu === "markdown" ? { mode: voulu, markdown: w.source } : { mode: voulu, riche: w.source });
  };

  /** Combien de planches incluent un fichier : ce que dit la confirmation de retrait. */
  const incluantes = (nom: string) => Object.values(brouillons).filter((x) => nomsInclus(enMarkdown(x), new Set([nom])).length > 0).length;

  const deposer = async (fichiers: File[]) => {
    if (!client || !fichiers.length) return;
    setDepotEnCours(true);
    setErreur(null);
    try {
      for (const f of fichiers) {
        const { blobId, type } = await client.uploadBlob(f);
        const r = await apiFetch("/api/lms/colles/planches/depot", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ creneauId, semaine, blobId, nom: f.name, type: type || f.type, taille: f.size }),
        });
        const corps = (await r.json().catch(() => ({}))) as Depose & { error?: string };
        if (!r.ok) {
          setErreur(corps.error ?? "indisponible");
          setRefus(refusDeQuota(corps));
          break;
        }
        setDepots((avant) => [...avant, { ...corps, blobId }]);
      }
    } catch {
      setErreur("indisponible");
    } finally {
      setDepotEnCours(false);
    }
  };

  const retirer = async (d: Depose) => {
    const n = incluantes(d.nom);
    if (!(await demander({ title: t("retirer"), message: n ? t("depot_retirer_inclus", { nom: d.nom, n }) : t("depot_retirer", { nom: d.nom }), confirmText: t("retirer"), variant: "destructive" }))) return;
    const r = await apiFetch(`/api/lms/colles/planches/depot?creneau=${encodeURIComponent(creneauId)}&id=${encodeURIComponent(d.id)}`, {
      method: "DELETE",
      headers: getActiveAccountSlotHeaders(),
    });
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { error?: string };
      return setErreur(corps.error ?? "indisponible");
    }
    setDepots((avant) => avant.filter((x) => x.id !== d.id));
  };

  /** Pose une inclusion à l'endroit du curseur de l'éditeur riche. */
  const inclure = (nom: string) => {
    editeur.current?.chain().focus().insertContent({ type: "inclusion", attrs: { nom } }).run();
  };

  // L'aperçu suit la frappe sans la ralentir : il se rend quand le navigateur a le temps.
  const texteDeLApercu = useDeferredValue(enMarkdown(b));
  const eleveCourant = eleves.find((e) => e.id === courant)?.nom ?? null;
  const ligneDuProgramme = programme?.notions.map((n) => n.texte.trim()).filter(Boolean).join(" ; ") || null;

  /**
   * **Les planches du groupe, à imprimer** (lot 7.3) : un seul PDF, au format
   * choisi (0.22.10). Ce qui attend d'être enregistré part d'abord : le
   * document dit ce que l'écran montre.
   */
  /** Le PDF des planches dans ce format, corrections enregistrées d'abord ; `null` s'il est refusé. */
  const pdfDesPlanches = async (format: FormatDesPlanches): Promise<{ blob: Blob; nom: string } | null> => {
    setRefusDuPdf(null);
    if (aEnregistrer.length || enVol.current) {
      if (enVol.current) await enVol.current;
      if (aEnregistrer.length && !(await enregistrerRef.current())) return null;
    }
    const r = await apiFetch(`/api/lms/colles/planches/groupe?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}&${formatEnAdresse(format)}`, { headers: getActiveAccountSlotHeaders() });
    setChoixDuFormat(false);
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { detail?: string; error?: string };
      setRefusDuPdf(corps.detail ?? t("erreur_indisponible"));
      return null;
    }
    // Le nom que le serveur donne : le jour de la colle et son créneau.
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? `planches-${semaine}.pdf`;
    return { blob: await r.blob(), nom };
  };
  /**
   * **Envoyer à chaque élève sa planche** (13 nov. 2026) : en PDF A5, une
   * planche par page, de l'adresse du colleur. Ce qui attend d'être
   * enregistré part d'abord, comme pour le PDF.
   */
  const [envoi, setEnvoi] = useState<{ enCours: boolean; fait?: { envoyes: number; sansPlanche: number; echecs: number } }>({ enCours: false });
  const envoyerLesPlanches = async () => {
    if (envoi.enCours || !window.confirm(t("planche_envoyer_confirmer"))) return;
    setEnvoi({ enCours: true });
    setRefusDuPdf(null);
    try {
      if (enVol.current) await enVol.current;
      if (aEnregistrer.length && !(await enregistrerRef.current())) return setEnvoi({ enCours: false });
      const r = await apiFetch("/api/lms/colles/planches/envoi", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ creneauId, semaine }),
      });
      if (!r.ok) {
        setRefusDuPdf(t("erreur_indisponible"));
        return setEnvoi({ enCours: false });
      }
      setEnvoi({ enCours: false, fait: (await r.json()) as { envoyes: number; sansPlanche: number; echecs: number } });
    } catch {
      setRefusDuPdf(t("erreur_indisponible"));
      setEnvoi({ enCours: false });
    }
  };

  const telechargerLePdf = async (format: FormatDesPlanches) => {
    const lu = await pdfDesPlanches(format);
    if (lu) enregistrerLeBlob(lu.blob, lu.nom);
  };

  const aEnregistrer = Object.entries(brouillons).filter(([, x]) => x.change);

  /**
   * **La planche s'enregistre d'elle-même** (30 sept.) : fermée sur des
   * corrections non enregistrées, la modale les jetait sans rien dire. Ce qui
   * part est photographié à l'envoi : une frappe arrivée pendant l'envoi reste
   * « à enregistrer » et repart ensuite. Un seul envoi à la fois.
   */
  const enVol = useRef<Promise<boolean> | null>(null);
  const enregistrer = async (): Promise<boolean> => {
    if (enVol.current) return enVol.current;
    const envoyes = Object.fromEntries(aEnregistrer);
    enVol.current = (async () => {
      setEnCours(true);
      setErreur(null);
      try {
        const planches = [];
        for (const [eleveId, x] of Object.entries(envoyes)) {
          planches.push({ eleveId, mode: x.mode, source: x.mode === "markdown" ? x.markdown : x.riche ?? JSON.stringify({ type: "doc" }) });
        }
        const r = await apiFetch("/api/lms/colles/planches", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ creneauId, semaine, planches }),
        });
        const corps = (await r.json().catch(() => ({}))) as { error?: string; copiees?: Record<string, string>; deposes?: Depose[] };
        if (!r.ok) {
          setErreur(corps.error ?? "indisponible");
          setRefus(refusDeQuota(corps));
          return false;
        }
        // N'est enregistré que ce qui n'a pas bougé depuis l'envoi. Un lien
        // vers la banque tapé à la main revient copié (0.30).
        const copiees = corps.copiees ?? {};
        setBrouillons((tous) =>
          Object.fromEntries(
            Object.entries(tous).map(([id, x]) => [
              id,
              envoyes[id] && x === envoyes[id] ? { ...x, change: false, ...(copiees[id] !== undefined ? { markdown: copiees[id] } : {}) } : x,
            ])
          )
        );
        if (corps.deposes?.length) setDepots((avant) => [...avant, ...corps.deposes!]);
        if (Object.keys(copiees).length) setRemonte((n) => n + 1);
        setEnregistree(true);
        return true;
      } catch {
        setErreur("indisponible");
        return false;
      } finally {
        setEnCours(false);
        enVol.current = null;
      }
    })();
    return enVol.current;
  };
  const enregistrerRef = useRef(enregistrer);
  enregistrerRef.current = enregistrer;

  // Une seconde et demie après la dernière frappe ; relancé si des frappes
  // sont arrivées pendant l'envoi précédent.
  const aSauver = charge && aEnregistrer.length > 0;
  useEffect(() => {
    if (!aSauver || enCours || erreur) return;
    const minuteur = window.setTimeout(() => void enregistrerRef.current(), 1500);
    return () => window.clearTimeout(minuteur);
  }, [aSauver, enCours, erreur, brouillons]);

  /** Partir attend l'enregistrement : rien ne se perd en revenant, ni en passant à l'évaluation. */
  const fermer = async (suite: () => void = onFerme) => {
    if (aSauver || enVol.current) {
      if (enVol.current) await enVol.current;
      if (aEnregistrer.length > 0 && !(await enregistrerRef.current())) return;
    }
    suite();
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;

  return (
    <div className={cn("flex h-full min-h-0 w-full flex-col bg-background", pleinEcran && "fixed inset-0 z-50")}>
      <ConfirmDialog {...confirmation} />
      {choixDuFormat && <FenetreFormatDesPlanches onTelecharger={telechargerLePdf} onVoir={(f) => { setChoixDuFormat(false); setPlanchesVues(f); }} onFerme={() => setChoixDuFormat(false)} />}
      {planchesVues && (
        <OeilDesPlanches format={planchesVues} charger={pdfDesPlanches} cle={`planches:${creneauId}:${semaine}`} titre={t("planche_pdf_titre")} onFerme={() => setPlanchesVues(null)} />
      )}
        {!pleinEcran && entete((suite) => void fermer(suite))}
        {pleinEcran && <div ref={setEmplacementDeLaBarre} className="flex-none" />}
        {pleinEcran && (
          <button type="button" onClick={() => setVue(vue === "apercu" ? "saisie" : "apercu")} className="mx-2 mt-2 self-start rounded-md border border-border px-3 py-1 text-sm hover:bg-muted lg:hidden">
            {t(vue === "apercu" ? "planche_saisie" : "planche_apercu")}
          </button>
        )}

        {!charge ? (
          <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />
        ) : (
          <div className="flex min-h-0 flex-1">
          <div className={cn("min-w-0 flex-1 space-y-3 overflow-y-auto p-4", vue === "apercu" && "hidden lg:block", pleinEcran && "flex flex-col p-2 [&>*:not(.editeur-de-la-planche)]:hidden", pleinEcran && vue === "apercu" && "hidden lg:flex")}>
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
              {(["riche", "markdown"] as Mode[]).map((m) => (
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

            {mode === "riche" && depots.length > 0 && (
              <label className="flex items-center gap-2 text-sm">
                <Paperclip className="w-4 h-4 text-muted-foreground" />
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) inclure(e.target.value);
                  }}
                  aria-label={t("depot_inserer")}
                  className="rounded-md border border-border bg-background px-2 py-1 text-sm"
                >
                  <option value="">{t("depot_inserer")}</option>
                  {depots.map((d) => (
                    <option key={d.id} value={d.nom}>
                      {d.nom}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {mode === "riche" && (
              <div className={cn("editeur-de-la-planche rounded-md border border-border", pleinEcran && "min-h-0 flex-1")}>
                <RichTextEditor
                  key={courant}
                  extensionsEnPlus={EXTENSIONS_DE_LA_PLANCHE}
                  avecPleinEcran
                  pleinEcran={pleinEcran}
                  onPleinEcran={setPleinEcran}
                  barreDans={pleinEcran ? emplacementDeLaBarre : null}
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

            {mode === "markdown" && (
              <div className={cn("editeur-de-la-planche", pleinEcran && "flex min-h-0 flex-1 flex-col")}>
              <EditeurMarkdown
                key={`${courant}-${remonte}`}
                pleineHauteur={pleinEcran}
                pleinEcran={pleinEcran}
                onPleinEcran={setPleinEcran}
                barreDans={pleinEcran ? emplacementDeLaBarre : null}
                valeur={b.markdown}
                fichiers={depots.map((d) => d.nom)}
                banque={banque}
                inclure={copierDeLaBanque}
                detailBanque={t("banque")}
                onChange={(v) => courant && modifier(courant, { markdown: v })}
              />
              </div>
            )}

            {/* **Les fichiers de la séance** (0.22.9) : communs aux planches, pas un mode de l'une
                d'elles — une section sous l'éditeur, au-dessus du programme. */}
            <section className="space-y-1.5">
              <h3 className="text-xs text-muted-foreground" title={t("depot_titre")}>
                {t("planche_mode_fichiers")}
                {depots.length > 0 && <span className="ms-1 tabular-nums">{depots.length}</span>}
              </h3>
              <div className="space-y-2">
                {depots.length > 0 && (
                  <ul className="divide-y divide-border rounded-md border border-border">
                    {depots.map((d) => {
                      const n = incluantes(d.nom);
                      return (
                        <li key={d.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                          {d.type.startsWith("image/") ? <IconeImage className="w-4 h-4 shrink-0 text-muted-foreground" /> : <FileText className="w-4 h-4 shrink-0 text-muted-foreground" />}
                          <span className="min-w-0 flex-1 truncate font-mono text-xs" title={`![[${d.nom}]]`}>{d.nom}</span>
                          {d.taille !== null && <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatFileSize(d.taille)}</span>}
                          <span className="shrink-0 text-xs tabular-nums text-muted-foreground" title={t("depot_incluantes_titre")}>{n}</span>
                          {!close && (
                            <button type="button" onClick={() => void retirer(d)} title={t("retirer")} aria-label={t("retirer")} className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {close ? (
                  <p className="text-xs text-muted-foreground">{t("depot_gele")}</p>
                ) : (
                  <>
                    <input
                      ref={entree}
                      type="file"
                      multiple
                      accept="application/pdf,image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                      className="hidden"
                      onChange={(e) => {
                        void deposer([...(e.target.files ?? [])]);
                        e.target.value = "";
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => entree.current?.click()} disabled={depotEnCours} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60">
                        {depotEnCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                        {t("depot_deposer")}
                      </button>
                      <DepuisFichiers formats={["pdf", "png", "jpg", "jpeg", "webp", "gif", "svg"]} onFichier={(fichier) => void deposer([fichier])} disabled={depotEnCours} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60" />
                      <BoutonScanner onFichier={(fichier) => void deposer([fichier])} nomPropose={scanSuivant(depots.map((d) => d.nom))} className="h-auto px-3 py-1.5" />
                    </div>
                  </>
                )}
              </div>
            </section>

            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">{t("planche_programme")}</span>
              {programme ? (
                <ProgrammeLu programme={programme} className="rounded-md border border-border bg-muted/30 px-3 py-2" />
              ) : (
                <p className="text-sm text-muted-foreground" title={t("programme_attendu")}>—</p>
              )}
            </div>
          </div>
          <div className={cn("relative min-w-0 flex-1 flex-col overflow-y-auto border-border bg-muted/40 p-3 lg:flex lg:border-s", vue === "apercu" ? "flex" : "hidden")}>
            {refusDuPdf && <p className="mb-2 font-mono text-xs text-red-500">{refusDuPdf}</p>}
            {courant && (
              <PlancheHtml
                texte={texteDeLApercu}
                eleve={eleveCourant}
                programme={ligneDuProgramme}
                depots={depots}
                compte={compteDuDepot}
                className="p-4 shadow-sm"
              />
            )}
          </div>
          </div>
        )}

        <footer className={cn("flex flex-wrap items-center gap-2 border-t border-border px-4 py-3", pleinEcran && "hidden")}>
          {cleErreur && <p className="me-auto text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur, refus ? donneesDuRefus(refus, formatFileSize) : {}) : t("erreur_indisponible")}</p>}
          {/* L'état de l'enregistrement, comme une donnée. */}
          {!cleErreur && (enCours || aSauver ? (
            <span className="me-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t("planche_enregistrement")}
            </span>
          ) : enregistree ? (
            <span className="me-auto text-xs text-muted-foreground">{t("planche_enregistree")}</span>
          ) : null)}
          {charge && (
            <>
              <button type="button" onClick={() => setVue(vue === "apercu" ? "saisie" : "apercu")} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted lg:hidden">
                {t(vue === "apercu" ? "planche_saisie" : "planche_apercu")}
              </button>
              <button type="button" onClick={() => setChoixDuFormat(true)} title={t("planche_pdf_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                <Download className="w-4 h-4" />
                PDF
              </button>
              <button type="button" onClick={() => void envoyerLesPlanches()} disabled={envoi.enCours} title={t("planche_envoyer_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60">
                {envoi.enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {t("planche_envoyer")}
              </button>
              {envoi.fait && (
                <span className="text-xs text-muted-foreground">
                  {t("planche_envoyees", { n: envoi.fait.envoyes })}
                  {envoi.fait.sansPlanche > 0 && <> · {t("planche_sans_planche", { n: envoi.fait.sansPlanche })}</>}
                  {envoi.fait.echecs > 0 && <span className="text-red-500"> · {t("planche_echecs", { n: envoi.fait.echecs })}</span>}
                </span>
              )}
            </>
          )}
          {cleErreur && (
            <button type="button" onClick={() => { setErreur(null); void enregistrer(); }} disabled={enCours} className="ms-auto rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">
              {t("reessayer")}
            </button>
          )}
        </footer>
    </div>
  );
}

/** Les planches du groupe dans la liseuse (0.37.3) : composées une fois, téléchargeables sans recomposer. */
function OeilDesPlanches({ format, charger, cle, titre, onFerme }: { format: FormatDesPlanches; charger: (f: FormatDesPlanches) => Promise<{ blob: Blob; nom: string } | null>; cle: string; titre: string; onFerme: () => void }) {
  const lu = useRef<{ blob: Blob; nom: string } | null>(null);
  const lire = async () => {
    lu.current ??= await charger(format);
    if (!lu.current) throw new Error("refus");
    return lu.current;
  };
  return (
    <LecturePdf
      parDessus
      titre={titre}
      cle={cle}
      charger={async () => (await lire()).blob}
      telecharger={async () => {
        const { blob, nom } = await lire();
        enregistrerLeBlob(blob, nom);
      }}
      onRetour={onFerme}
    />
  );
}
