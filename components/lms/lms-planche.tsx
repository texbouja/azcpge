"use client";

import { BoutonScanner } from "@/components/scan/bouton-scanner";
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { Editor } from "@tiptap/react";
import { Download, Loader2, Paperclip, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { donneesDuRefus, refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import { ProgrammeLu, type ProgrammeDeColle } from "@/components/lms/lms-programme-de-colle";
import { richeAContenu, texteDeLaPlanche } from "@/lib/lms/planche-contenu";
import { RichTextEditor } from "@/components/email/rich-text-editor";

// CodeMirror ne se charge qu'ici, et qu'au besoin.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Les planches d'une colle** (chantier 0.22, lot 6) — **une par élève** :
 * les élèves passent en même temps, dans la même salle, chacun sur son
 * sujet. Le programme est celui de la semaine, posé par le professeur de la
 * matière (0.28), en lecture. **Chaque planche a trois onglets, et chacun
 * garde son contenu** (0.22.8) : le texte riche (l'éditeur du courrier,
 * formules comprises), le Markdown, un fichier déposé. Aucun ne se convertit
 * en l'autre ; l'énoncé les cumule dans cet ordre — une introduction, le
 * corps, une figure à la fin. Un seul onglet employé suffit à une planche.
 *
 * **L'aperçu se recompose à la frappe** (étape 4) : Typst, une seule page en
 * SVG — une image, que tout téléphone montre. Le PDF paginé, sur demande.
 */
type Mode = "fichier" | "riche" | "markdown";

interface PlancheLue {
  mode: Mode;
  riche: string | null;
  markdown: string | null;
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
  p ? { mode: p.mode, markdown: p.markdown ?? "", riche: p.riche, fichierNom: p.fichierNom, fichier: null, change: false } : VIDE;

/** Le texte de l'énoncé : le riche en Markdown, puis le Markdown. */
const texteDe = (b: Brouillon): string => texteDeLaPlanche(b);

/** Ce que chaque onglet porte — un point sur l'onglet, pour qu'aucun contenu ne passe inaperçu. */
const contenuDeLOnglet = (b: Brouillon, m: Mode): boolean =>
  m === "riche" ? richeAContenu(b.riche) : m === "markdown" ? !!b.markdown.trim() : !!(b.fichier || b.fichierNom);

const aDuContenu = (b: Brouillon) => contenuDeLOnglet(b, "riche") || contenuDeLOnglet(b, "markdown") || contenuDeLOnglet(b, "fichier");

/** L'ordre des onglets est celui de l'énoncé : Texte, Markdown, Fichier. */
const ONGLETS: Mode[] = ["riche", "markdown", "fichier"];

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
    const corps = r.ok ? ((await r.json()) as { programme: ProgrammeDeColle | null; eleves: Eleve[] }) : { programme: null, eleves: [] };
    setEleves(corps.eleves);
    setBrouillons(Object.fromEntries(corps.eleves.map((e) => [e.id, brouillonDe(e.planche)])));
    setCourant(corps.eleves[0]?.id ?? null);
    setProgramme(corps.programme);
    setCharge(true);
  }, [creneauId, semaine]);

  useEffect(() => {
    void charger();
  }, [charger]);

  /**
   * Changer d'onglet ne touche à aucun contenu (0.22.8) : ni conversion, ni
   * perte. L'onglet ouvert s'enregistre avec la prochaine modification.
   */
  const changerDeMode = (voulu: Mode) => {
    if (!courant || voulu === mode) return;
    setBrouillons((tous) => ({ ...tous, [courant]: { ...(tous[courant] ?? VIDE), mode: voulu } }));
  };

  const composer = useCallback(
    async (format: "svg" | "pdf", signal?: AbortSignal) => {
      // Le texte entier, et le fichier s'il y en a un : enregistré, il se relit côté serveur.
      const corps = { creneauId, semaine, eleveId: courant, mode, markdown: texteDe(b), avecFichier: !b.fichier && !!b.fichierNom, format };
      if (!b.fichier) {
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
    [creneauId, semaine, courant, mode, b]
  );

  // Recomposé 600 ms après la dernière frappe ; une composition dépassée s'abandonne.
  useEffect(() => {
    // Une planche vide se compose aussi : son en-tête seul.
    if (!charge || !courant) return;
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
  }, [charge, courant, composer, t]);

  useEffect(() => () => { if (apercu) URL.revokeObjectURL(apercu); }, [apercu]);

  /**
   * **Les planches du groupe, à imprimer** (lot 7.3) : un seul PDF, A4 paysage,
   * une colonne par élève. Ce qui attend d'être enregistré part d'abord : le
   * document dit ce que l'écran montre.
   */
  const telechargerLePdf = async () => {
    if (aEnregistrer.length || enVol.current) {
      if (enVol.current) await enVol.current;
      if (aEnregistrer.length && !(await enregistrerRef.current())) return;
    }
    const r = await apiFetch(`/api/lms/colles/planches/groupe?creneau=${encodeURIComponent(creneauId)}&semaine=${semaine}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) {
      const corps = (await r.json().catch(() => ({}))) as { detail?: string; error?: string };
      setRefusApercu(corps.detail ?? t("erreur_indisponible"));
      return;
    }
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `planches-${semaine}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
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
          let fichier: { blobId: string; nom: string; type: string } | undefined;
          if (x.fichier) {
            if (!client) throw new Error("client");
            const { blobId, type } = await client.uploadBlob(x.fichier);
            fichier = { blobId, nom: x.fichier.name, type: type || x.fichier.type };
          }
          // Les trois contenus partent ensemble ; sans fichier ni nom, il n'y en a plus (0.27).
          const retirer = !x.fichier && !x.fichierNom;
          planches.push({ eleveId, mode: x.mode, riche: x.riche, markdown: x.markdown, fichier, ...(retirer ? { retirer } : {}) });
        }
        const r = await apiFetch("/api/lms/colles/planches", {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ creneauId, semaine, planches }),
        });
        if (!r.ok) {
          const corps = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(corps.error ?? "indisponible");
          setRefus(refusDeQuota(corps));
          return false;
        }
        // N'est enregistré que ce qui n'a pas bougé depuis l'envoi. Un fichier
        // parti l'est pour de bon, même si la planche a bougé pendant l'envoi :
        // renvoyé, il se rangerait une seconde fois, « (2) » au nom (0.22.8).
        setBrouillons((tous) =>
          Object.fromEntries(
            Object.entries(tous).map(([id, x]) => {
              const parti = envoyes[id];
              if (!parti) return [id, x];
              if (x === parti) return [id, { ...x, fichierNom: x.fichier?.name ?? x.fichierNom, fichier: null, change: false }];
              if (parti.fichier && x.fichier === parti.fichier) return [id, { ...x, fichierNom: x.fichier.name, fichier: null }];
              return [id, x];
            })
          )
        );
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
    <div className="flex h-full min-h-0 w-full flex-col bg-background">
        {entete((suite) => void fermer(suite))}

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
              {ONGLETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => changerDeMode(m)}
                  className={cn("inline-flex items-center gap-1.5 rounded px-3 py-1", mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
                >
                  {t(`planche_mode_${m}`)}
                  {contenuDeLOnglet(b, m) && <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", mode === m ? "bg-primary-foreground" : "bg-primary")} />}
                </button>
              ))}
            </div>

            {mode === "fichier" && (
              <div className="space-y-2">
                {(b.fichier?.name ?? b.fichierNom) && (
                  <p className="flex items-center gap-2 text-sm">
                    <Paperclip className="w-4 h-4 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{b.fichier?.name ?? b.fichierNom}</span>
                    <button type="button" onClick={() => { if (courant) modifier(courant, { fichier: null, fichierNom: null }); setApercu(null); }} title={t("retirer")} aria-label={t("retirer")} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                      <X className="w-4 h-4" />
                    </button>
                  </p>
                )}
                <input ref={entree} type="file" accept="application/pdf,image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={(e) => { if (courant) modifier(courant, { fichier: e.target.files?.[0] ?? null }); e.target.value = ""; }} />
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => entree.current?.click()} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                    {t("planche_choisir_fichier")}
                  </button>
                  <BoutonScanner onFichier={(fichier) => { if (courant) modifier(courant, { fichier }); }} className="h-auto px-3 py-1.5" />
                </div>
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
            {composeEnCours && <Loader2 className="absolute end-4 top-4 w-4 h-4 animate-spin text-muted-foreground" />}
            {refusApercu && <p className="mb-2 font-mono text-xs text-red-500">{refusApercu}</p>}
            {apercu && (
              <img src={apercu} alt={t("planche_apercu")} className={cn("w-full rounded bg-white shadow-sm", refusApercu && "opacity-50")} />
            )}
          </div>
          </div>
        )}

        <footer className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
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
              <button type="button" onClick={telechargerLePdf} title={t("planche_pdf_titre")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
                <Download className="w-4 h-4" />
                PDF
              </button>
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
