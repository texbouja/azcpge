"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, FileQuestion, Globe, Loader2, Pencil, Plus, Send, Undo2, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { IconePdf } from "@/components/icons";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { DepuisContenu, type DocumentLie } from "@/components/lms/depuis-contenu";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { lireLesEncadres } from "@/components/lms/planche-html";
import { creerSource } from "@/lib/lms/source-de-texte";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { EditeurEnDeuxVolets } from "@/components/lms/editeur-en-deux-volets";

/** L'éditeur de *Planche* : qui valide y met le texte en conformité (0.36.2). */

/**
 * **Les sujets proposés** (chantier 0.64.1) — sur l'écran d'une matière des
 * *Sujets de concours* : un professeur propose un sujet et suit ses
 * propositions ; sisadmin@ les lit, les publie ou les renvoie. Les fichiers
 * restent dans les Files de l'auteur jusqu'à la décision.
 */
interface Proposition {
  id: string;
  auteur: string;
  matiere: string;
  concours: string;
  filiere: string | null;
  session: number;
  epreuve: string;
  titre: string | null;
  resume: string;
  chapitres: string[];
  document: string | null;
  pdfs: Array<{ noeud: string; nom: string }>;
  etat: "en_attente" | "publiee" | "renvoyee" | "retiree";
  motif: string | null;
}

interface Lues {
  miennes: Proposition[];
  aValider: Proposition[];
  proposer: boolean;
  valider: boolean;
}

const intitule = (p: Pick<Proposition, "concours" | "filiere" | "session" | "epreuve">) => [p.concours, p.filiere, String(p.session), p.epreuve].filter(Boolean).join(" · ");
const champ = "w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm";
const bouton = "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-50";

export function PropositionsDeSujets({ matiere, chapitresConnus }: { matiere: string; chapitresConnus: string[] }) {
  const t = useTranslations("lms");
  const [lues, setLues] = useState<Lues | null>(null);
  // `?propositions=1` : la tâche de *Mes tâches* ouvre la file ; `mes` : les siennes.
  const [panneau, setPanneau] = useEtatDeLEcran("propositions");
  const [formulaire, setFormulaire] = useState(false);
  /** La proposition qu'on modifie (0.64.2) : le formulaire s'ouvre rempli. */
  const [aModifier, setAModifier] = useState<Proposition | null>(null);
  /** Celle que qui valide met en conformité avant de la publier (0.36.2). */
  const [aConformer, setAConformer] = useState<Proposition | null>(null);

  const charger = useCallback(async () => {
    const r = await apiFetch("/api/lms/sujets/propositions", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setLues(r?.ok ? ((await r.json()) as Lues) : null);
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  if (!lues) return null;
  const aValider = lues.aValider.filter((p) => p.matiere === matiere);
  const miennes = lues.miennes.filter((p) => p.matiere === matiere);

  return (
    <div className="mb-3 space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {lues.proposer && (
          <button type="button" onClick={() => setFormulaire(true)} className={bouton}>
            <Plus className="h-4 w-4" />
            {t("sujets_proposer")}
          </button>
        )}
        {miennes.length > 0 && (
          <button type="button" onClick={() => setPanneau(panneau === "mes" ? "" : "mes")} aria-pressed={panneau === "mes"} className={cn(bouton, panneau === "mes" && "border-primary text-primary")}>
            {t("sujets_mes_propositions")} <span className="tabular-nums text-muted-foreground">{miennes.length}</span>
          </button>
        )}
        {lues.valider && (
          <button type="button" onClick={() => setPanneau(panneau === "1" ? "" : "1")} aria-pressed={panneau === "1"} className={cn(bouton, panneau === "1" && "border-primary text-primary")}>
            <FileQuestion className="h-4 w-4" />
            {t("sujets_propositions")} <span className="tabular-nums text-muted-foreground">{aValider.length}</span>
          </button>
        )}
      </div>

      {panneau === "mes" && <MesPropositions propositions={miennes} onChange={charger} onModifier={setAModifier} />}
      {panneau === "1" && lues.valider && <PropositionsAValider propositions={aValider} onChange={charger} onConformer={setAConformer} />}
      {aConformer && (
        <FormulaireDeProposition
          key={`conforme-${aConformer.id}`}
          matiere={matiere}
          chapitresConnus={chapitresConnus}
          existante={aConformer}
          valider
          onFerme={() => setAConformer(null)}
          onFait={() => {
            setAConformer(null);
            void charger();
          }}
        />
      )}
      {(formulaire || aModifier) && (
        <FormulaireDeProposition
          key={aModifier?.id ?? "nouvelle"}
          matiere={matiere}
          chapitresConnus={chapitresConnus}
          existante={aModifier}
          onFerme={() => {
            setFormulaire(false);
            setAModifier(null);
          }}
          onFait={() => {
            setFormulaire(false);
            setAModifier(null);
            setPanneau("mes");
            void charger();
          }}
        />
      )}
    </div>
  );
}

/** **Proposer un sujet** : la fiche, le résumé, puis le texte *Sur site* et des PDF de ses Files. */
function FormulaireDeProposition({
  matiere,
  chapitresConnus,
  existante,
  valider,
  onFerme,
  onFait,
}: {
  matiere: string;
  chapitresConnus: string[];
  /** Qui valide la met en conformité, puis la publie (0.36.2) : la fiche, le texte, les PDF à écarter. */
  valider?: boolean;
  /** Modifier celle-ci (0.64.2) — en attente, ou renvoyée : corrigée, elle retourne à la validation ; publiée, sa page seule se corrige, en ligne aussitôt (0.64.4). */
  existante?: Proposition | null;
  onFerme: () => void;
  onFait: () => void;
}) {
  const t = useTranslations("lms");
  const [f, setF] = useState(() =>
    existante
      ? { concours: existante.concours, filiere: existante.filiere ?? "", session: String(existante.session), epreuve: existante.epreuve, titre: existante.titre ?? "", resume: existante.resume }
      : { concours: "", filiere: "", session: String(new Date().getFullYear()), epreuve: "", titre: "", resume: "" }
  );
  const [chapitres, setChapitres] = useState<string[]>(existante?.chapitres ?? []);
  const [chapitre, setChapitre] = useState("");
  const [document, setDocument] = useState<DocumentLie | null>(existante?.document ? { id: existante.document, nom: "" } : null);
  const [pdfs, setPdfs] = useState<Array<{ noeud: string; nom: string }>>(existante?.pdfs ?? []);
  // Le nom du texte *Sur site* d'une proposition qu'on modifie : lu dans son Contenu.
  useEffect(() => {
    if (!existante?.document) return;
    void apiFetch("/api/lms/contenu", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? ((await r.json()) as { documents: Array<{ id: string; nom: string }> }).documents : []))
      .then((docs) => {
        const d = docs.find((x) => x.id === existante.document);
        if (d) setDocument((v) => (v && v.id === d.id ? { id: d.id, nom: d.nom } : v));
      })
      .catch(() => undefined);
  }, [existante?.document]);
  // Le texte de l'auteur, que qui valide corrige ; nul tant qu'il n'est pas lu.
  const [texte, setTexte] = useState<string | null>(null);
  useEffect(() => {
    if (!valider || !existante?.document) return;
    void apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(existante.id)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => setTexte(r.ok ? ((await r.json()) as { texte: string }).texte : ""))
      .catch(() => setTexte(""));
  }, [valider, existante?.id, existante?.document]);
  const { dialogProps, confirm } = useConfirmDialog();
  const [fautifs, setFautifs] = useState<string[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // Depuis le disque (0.36.2) : un `.md` naît dans Contenu et devient le document ; un PDF s'y dépose et se joint.
  const disque = useRef<HTMLInputElement>(null);
  const [depot, setDepot] = useState(false);
  const deposer = async (choisis: File[]) => {
    setDepot(true);
    setErreur(null);
    try {
      for (const x of choisis) {
        if (/\.md$/i.test(x.name)) {
          const r = await apiFetch("/api/lms/contenu", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({ nom: x.name.replace(/\.md$/i, ""), texte: await x.text() }),
          });
          if (!r.ok) return setErreur("indisponible");
          setDocument((await r.json()) as DocumentLie);
        } else {
          const forme = new FormData();
          forme.append("fichier", x);
          const r = await apiFetch("/api/lms/contenu/deposer", { method: "POST", headers: getActiveAccountSlotHeaders(), body: forme });
          if (!r.ok) return setErreur(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible");
          const n = (await r.json()) as { id: string; nom: string };
          setPdfs((v) => [...v, { noeud: n.id, nom: n.nom }]);
        }
      }
    } catch {
      setErreur("indisponible");
    } finally {
      setDepot(false);
    }
  };
  const poser = (cle: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((v) => ({ ...v, [cle]: e.target.value }));
  const ajouterLeChapitre = () => {
    const c = chapitre.trim();
    if (c && !chapitres.includes(c)) setChapitres((v) => [...v, c]);
    setChapitre("");
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (valider && existante && !(await confirm({ title: t("sujets_publier"), message: intitule({ ...existante, ...f, session: Number(f.session) }), confirmText: t("sujets_publier") }))) return;
    setEnCours(true);
    setErreur(null);
    const r = valider && existante
      ? await apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(existante.id)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify({ geste: "publier", conforme: { ...f, chapitres, pdfs, ...(texte !== null ? { texte } : {}) } }),
        }).catch(() => null)
      : await apiFetch(existante ? `/api/lms/sujets/propositions/${encodeURIComponent(existante.id)}` : "/api/lms/sujets/propositions", {
      method: existante ? "PUT" : "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ matiere, ...f, chapitres, document: document?.id ?? null, pdfs }),
    }).catch(() => null);
    setEnCours(false);
    if (r?.ok) return onFait();
    const corps = ((await r?.json().catch(() => ({}))) ?? {}) as { error?: string; champs?: string[] };
    setFautifs(corps.champs ?? []);
    setErreur(corps.error ?? "indisponible");
  };
  const fautif = (c: string) => fautifs.includes(c) && "border-red-500";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <ConfirmDialog {...dialogProps} />
      <form onSubmit={envoyer} className="max-h-full w-full max-w-lg space-y-3 overflow-y-auto rounded-lg border border-border bg-background p-4 shadow-xl lg:max-w-6xl">
        <h2 className="text-base font-semibold">
          {t(valider ? "sujets_conformer" : existante ? "sujets_modifier" : "sujets_proposer")} · {matiere}
        </h2>
        {existante?.etat === "renvoyee" && existante.motif && <TexteEnLigne as="p" texte={existante.motif} className="max-w-[72ch] whitespace-pre-wrap rounded-md bg-amber-500/10 px-2.5 py-1.5 text-xs" />}
        <div className="grid grid-cols-2 gap-2">
          <input value={f.concours} onChange={poser("concours")} placeholder={t("sujets_champ_concours")} aria-label={t("sujets_champ_concours")} className={cn(champ, fautif("concours"))} />
          <input value={f.filiere} onChange={poser("filiere")} placeholder={t("sujets_champ_filiere")} aria-label={t("sujets_champ_filiere")} className={champ} />
          <input value={f.session} onChange={poser("session")} inputMode="numeric" placeholder={t("sujets_champ_session")} aria-label={t("sujets_champ_session")} className={cn(champ, fautif("session"))} />
          <input value={f.epreuve} onChange={poser("epreuve")} placeholder={t("sujets_champ_epreuve")} aria-label={t("sujets_champ_epreuve")} className={cn(champ, fautif("epreuve"))} />
        </div>
        <input dir="auto" value={f.titre} onChange={poser("titre")} placeholder={t("sujets_champ_titre")} aria-label={t("sujets_champ_titre")} className={champ} />
        <textarea dir="auto" value={f.resume} onChange={poser("resume")} rows={4} placeholder={t("sujets_champ_resume")} aria-label={t("sujets_champ_resume")} className={cn(champ, "resize-y", fautif("resume"))} />

        <div className="space-y-1.5">
          <div className="flex gap-1.5">
            <input
              value={chapitre}
              onChange={(e) => setChapitre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  ajouterLeChapitre();
                }
              }}
              list="sujets-chapitres"
              placeholder={t("sujets_champ_chapitre")}
              aria-label={t("sujets_champ_chapitre")}
              className={champ}
            />
            <datalist id="sujets-chapitres">
              {chapitresConnus.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
            <button type="button" onClick={ajouterLeChapitre} title={t("sujets_ajouter_chapitre")} aria-label={t("sujets_ajouter_chapitre")} className="rounded-md border border-border p-1.5 hover:bg-muted">
              <Plus className="h-4 w-4" />
            </button>
          </div>
          {chapitres.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {chapitres.map((c) => (
                <span key={c} className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 ps-2 pe-1 text-xs">
                  {c}
                  <button type="button" onClick={() => setChapitres((v) => v.filter((x) => x !== c))} aria-label={t("retirer")} className="rounded-full p-0.5 hover:bg-background">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Publiée, ses fichiers sont ceux que la validation a vus : seule la page se corrige (0.64.4). */}
        {(valider || existante?.etat !== "publiee") && (
        <div className={cn("space-y-1.5 rounded-md border border-dashed p-2", fautifs.includes("fichiers") ? "border-red-500" : "border-border")}>
          {valider && existante?.document && (
            <div className="overflow-hidden rounded-md border border-border">
              {texte === null ? <Loader2 className="mx-auto my-6 h-5 w-5 animate-spin text-muted-foreground" /> : <EditeurEnDeuxVolets valeur={texte} onChange={setTexte} />}
            </div>
          )}
          {!valider && document && (
            <div className="flex items-center gap-2 text-sm">
              <Globe className="h-4 w-4 text-primary" />
              <span className="min-w-0 flex-1 truncate">{document.nom.replace(/\.md$/i, "") || t("sur_site")}</span>
              <span className="text-xs text-muted-foreground">{t("sur_site")}</span>
              {/* Le texte se corrige dans l'éditeur, jusqu'à la décision (0.64.2). */}
              <Link href={`/lms/editeurs/markdown?doc=${encodeURIComponent(document.id)}`} target="_blank" title={t("sujets_modifier_texte")} aria-label={t("sujets_modifier_texte")} className="rounded p-1 hover:bg-muted">
                <Pencil className="h-4 w-4" />
              </Link>
              <button type="button" onClick={() => setDocument(null)} aria-label={t("retirer")} className="rounded p-1 hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {pdfs.map((p) => (
            <div key={p.noeud} className="flex items-center gap-2 text-sm">
              <IconePdf className="h-4 w-4" />
              <span className="min-w-0 flex-1 truncate">{p.nom}</span>
              <button type="button" onClick={() => setPdfs((v) => v.filter((x) => x.noeud !== p.noeud))} aria-label={t("retirer")} className="rounded p-1 hover:bg-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          {!valider && (
            <>
              <input
                ref={disque}
                type="file"
                multiple
                accept=".pdf,.md,application/pdf,text/markdown"
                className="hidden"
                onChange={(e) => {
                  const choisis = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  // Un seul document : le premier `.md` choisi, s'il n'y en a pas déjà un.
                  const md = document ? [] : choisis.filter((x) => /\.md$/i.test(x.name)).slice(0, 1);
                  void deposer([...md, ...choisis.filter((x) => /\.pdf$/i.test(x.name))]);
                }}
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => disque.current?.click()} disabled={depot} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60">
                  {depot ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {t("ajouter_fichiers")}
                </button>
                {!document && <DepuisContenu onDocument={setDocument} />}
                <DepuisFichiers
                  formats={["pdf"]}
                  onFichier={() => undefined}
                  lier={{ formats: ["pdf"], onLien: (x) => setPdfs((v) => (v.some((p) => p.noeud === x.id) ? v : [...v, { noeud: x.id, nom: x.nom }])) }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
                />
              </div>
            </>
          )}
        </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2">
          {erreur && <p role="alert" className="me-auto text-sm text-red-500">{t.has(`sujets_erreur_${erreur}`) ? t(`sujets_erreur_${erreur}`) : t("indisponible")}</p>}
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-1.5 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button type="submit" disabled={enCours} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50">
            {enCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {t(valider ? "sujets_publier" : !existante ? "sujets_envoyer" : existante.etat === "renvoyee" ? "sujets_soumettre_a_nouveau" : "enregistrer")}
          </button>
        </div>
      </form>
    </div>
  );
}

const PUCES: Record<Proposition["etat"], string> = {
  en_attente: "bg-muted text-muted-foreground",
  publiee: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  renvoyee: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  retiree: "bg-muted text-muted-foreground",
};

/** Ses propositions : leur état, le motif d'un renvoi, *Modifier* (0.64.2 ; publiée, la correction va en ligne, 0.64.4), *Retirer* tant qu'elle attend. */
function MesPropositions({ propositions, onChange, onModifier }: { propositions: Proposition[]; onChange: () => Promise<void>; onModifier: (p: Proposition) => void }) {
  const t = useTranslations("lms");
  const { dialogProps, confirm } = useConfirmDialog();
  const retirer = async (p: Proposition) => {
    if (!(await confirm({ title: t("sujets_retirer"), message: intitule(p), confirmText: t("sujets_retirer"), variant: "destructive" }))) return;
    await apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(p.id)}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() }).catch(() => null);
    await onChange();
  };
  return (
    <ul className="divide-y divide-border rounded-md border border-border">
      <ConfirmDialog {...dialogProps} />
      {propositions.map((p) => (
        <li key={p.id} className="flex flex-wrap items-start gap-2 px-3 py-2 text-sm">
          <div className="min-w-0 flex-1">
            <p className="font-medium">{intitule(p)}</p>
            {p.etat === "renvoyee" && p.motif && <TexteEnLigne as="p" texte={p.motif} className="mt-0.5 max-w-[72ch] whitespace-pre-wrap text-xs text-muted-foreground" />}
          </div>
          <span className={cn("rounded px-1.5 py-0.5 text-xs", PUCES[p.etat])}>{t(`sujets_etat_${p.etat}`)}</span>
          {p.etat !== "retiree" && (
            <button type="button" onClick={() => onModifier(p)} title={t("sujets_modifier")} aria-label={t("sujets_modifier")} className="rounded p-1 hover:bg-muted">
              <Pencil className="h-4 w-4" />
            </button>
          )}
          {p.etat === "en_attente" && (
            <button type="button" onClick={() => void retirer(p)} title={t("sujets_retirer")} aria-label={t("sujets_retirer")} className="rounded p-1 hover:bg-muted">
              <X className="h-4 w-4" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** **La file de sisadmin@** : chaque proposition, sa fiche, son texte et ses PDF ; *Mettre en conformité* (0.36.2), *Publier* ou *Renvoyer*. */
function PropositionsAValider({ propositions, onChange, onConformer }: { propositions: Proposition[]; onChange: () => Promise<void>; onConformer: (p: Proposition) => void }) {
  const t = useTranslations("lms");
  const { dialogProps, confirm } = useConfirmDialog();
  const [lue, setLue] = useState<Proposition | null>(null);
  const [renvoi, setRenvoi] = useState<{ id: string; motif: string } | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const geste = async (id: string, corps: Record<string, string>) => {
    setEnCours(id);
    setErreur(null);
    const r = await apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    }).catch(() => null);
    setEnCours(null);
    if (!r?.ok) setErreur(((await r?.json().catch(() => ({}))) as { error?: string })?.error ?? "indisponible");
    await onChange();
  };
  const publier = async (p: Proposition) => {
    if (await confirm({ title: t("sujets_publier"), message: intitule(p), confirmText: t("sujets_publier") })) await geste(p.id, { geste: "publier" });
  };
  const pdf = async (p: Proposition, noeud: string) => {
    const r = await apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(p.id)}?pdf=${encodeURIComponent(noeud)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) window.open(URL.createObjectURL(await r.blob()), "_blank", "noopener");
  };

  if (lue) return <ApercuDeProposition proposition={lue} onRetour={() => setLue(null)} />;
  if (!propositions.length) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <ul className="space-y-2">
      <ConfirmDialog {...dialogProps} />
      {erreur && <p role="alert" className="text-sm text-red-500">{t.has(`sujets_erreur_${erreur}`) ? t(`sujets_erreur_${erreur}`) : t("indisponible")}</p>}
      {propositions.map((p) => (
        <li key={p.id} className="space-y-1.5 rounded-lg border border-border px-4 py-3 text-sm">
          <p className="font-semibold">{intitule(p)}</p>
          {p.titre && <TexteEnLigne as="p" texte={p.titre} className="italic text-muted-foreground" />}
          <TexteEnLigne as="p" texte={p.resume} className="max-w-[72ch] whitespace-pre-wrap" />
          <p className="text-xs text-muted-foreground">
            {p.auteur}
            {p.chapitres.length > 0 && <> · {p.chapitres.join(" · ")}</>}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {p.document && (
              <button type="button" onClick={() => setLue(p)} className={bouton}>
                <Globe className="h-4 w-4 text-primary" />
                {t("sur_site")}
              </button>
            )}
            {p.pdfs.map((x) => (
              <button key={x.noeud} type="button" onClick={() => void pdf(p, x.noeud)} className={bouton}>
                <IconePdf className="h-4 w-4" />
                {x.nom.replace(/\.pdf$/i, "")}
              </button>
            ))}
          </div>
          {renvoi?.id === p.id ? (
            <div className="space-y-1.5">
              <textarea dir="auto" value={renvoi.motif} onChange={(e) => setRenvoi({ id: p.id, motif: e.target.value })} rows={3} placeholder={t("sujets_motif")} aria-label={t("sujets_motif")} className={cn(champ, "resize-y")} />
              <div className="flex justify-end gap-1.5">
                <button type="button" onClick={() => setRenvoi(null)} className="rounded-md px-2.5 py-1 text-sm hover:bg-muted">
                  {t("annuler")}
                </button>
                <button type="button" disabled={!renvoi.motif.trim() || enCours === p.id} onClick={() => void geste(p.id, { geste: "renvoyer", motif: renvoi.motif }).then(() => setRenvoi(null))} className={bouton}>
                  <Undo2 className="h-4 w-4" />
                  {t("sujets_renvoyer")}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-1.5">
              <button type="button" onClick={() => onConformer(p)} title={t("sujets_conformer")} className={bouton}>
                <Pencil className="h-4 w-4" />
                {t("sujets_conformer")}
              </button>
              <button type="button" onClick={() => setRenvoi({ id: p.id, motif: "" })} className={bouton}>
                <Undo2 className="h-4 w-4" />
                {t("sujets_renvoyer")}
              </button>
              <button type="button" disabled={enCours === p.id} onClick={() => void publier(p)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-2.5 py-1 text-sm text-primary-foreground disabled:opacity-50">
                {enCours === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                {t("sujets_publier")}
              </button>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Le texte proposé, rendu comme il le sera *Sur site*. */
function ApercuDeProposition({ proposition, onRetour }: { proposition: Proposition; onRetour: () => void }) {
  const t = useTranslations("lms");
  const [texte, setTexte] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/lms/sujets/propositions/${encodeURIComponent(proposition.id)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setTexte(((await r.json()) as { texte: string }).texte) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    void lireLesEncadres().then((e) => vivant && setEncadres(e));
    return () => {
      vivant = false;
    };
  }, [proposition.id]);
  const source = useMemo(() => (texte === null ? null : creerSource(texte)), [texte]);
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      <div className="flex flex-none items-center gap-2 border-b border-border px-4 py-2">
        <button type="button" onClick={onRetour} title={t("retour")} aria-label={t("retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
          <X className="h-4 w-4" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{intitule(proposition)}</h2>
      </div>
      {erreur ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown source={source} encadres={encadres} lecture className="m-4 min-h-0 flex-1 rounded-md border border-border" />
      )}
    </div>
  );
}
