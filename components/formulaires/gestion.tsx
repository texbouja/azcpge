"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { CalendarPlus, Copy, FileDown, Loader2, Maximize2, Plus, Redo2, Save, Undo2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChoixDesClasses } from "@/components/sis/choix-des-releves";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { Essai } from "@/components/formulaires/essai";
import { EditeurDeFormulaire, questionsEditables, type EtatEdite, type Reglages } from "@/components/formulaires/editeur-de-formulaire";
import { MenuDesTypes } from "@/components/formulaires/menu-des-types";
import { NouvellePeriode, type FormulaireDeLaPeriode } from "@/components/formulaires/nouvelle-periode";
import type { Question } from "@/lib/formulaires/questions";
import { annuler, historiqueNeuf, poser, questionNeuve, retablir } from "@/lib/formulaires/edition";
import type { PublicPossible } from "@/components/lms/types";
import { cn } from "@/lib/utils";
import { plusUneSemaine } from "@/lib/formulaires/semaine";
import { ecrireUnFormulaire, nomDuFichierExporte } from "@/lib/formulaires/import";
import { useAuthStore } from "@/stores/auth-store";
import { garderBrouillon, lireBrouillon, oublierBrouillon } from "@/lib/lms/brouillons";

/**
 * **Gérer un formulaire** (chantier 0.68) — l'écrire, le publier, le retirer,
 * en lire les résultats. Un nouveau formulaire naît en brouillon.
 */
export type OuDuFormulaire = { espace: "mur"; categorie: string } | { espace: "lms"; classeId: string; matiereId: string } | { espace: "lms"; cohorteId: string };

interface Lu {
  id: string;
  nature: "sondage" | "quiz";
  titre: string;
  description: string | null;
  prerequis: string | null;
  definition: { elements?: Question[] };
  anonyme: boolean;
  modifiable: boolean;
  correction: Reglages["correction"];
  ouvreLe: string | null;
  fermeLe: string | null;
  etat: string;
  public: { classes: string[]; cohortes: string[]; personnes: string[] };
  /** L'écrire (0.68.2) : l'auteur d'un quiz seul ; la direction le lit. */
  ecrire?: boolean;
}

const VIDE: Reglages = { titre: "", description: "", prerequis: "", anonyme: false, modifiable: true, correction: "a_la_fermeture", ouvreLe: "", fermeLe: "" };

/** Tout ce que la gestion modifie : l'éditeur, et le public d'un formulaire du Mur. */
interface Etat extends EtatEdite {
  classes: string[];
  professeurs: boolean;
}
const NEUF: Etat = { questions: [], reglages: VIDE, reserve: {}, classes: [], professeurs: false };
/** Ce qui s'enregistre — la réserve n'en est pas : elle ne quitte jamais l'éditeur. */
const empreinte = (e: Etat) => JSON.stringify([e.questions, e.reglages, e.classes, e.professeurs]);

/** Un champ où la frappe a ses propres raccourcis : *Annuler* y reste celui du navigateur. */
const champDeSaisie = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function Gestion({ id, ou, nature, onFait, onModifie }: { id: string | null; ou: OuDuFormulaire; nature: "sondage" | "quiz"; onFait: (id: string | null) => void; onModifie?: (modifie: boolean) => void }) {
  const t = useTranslations("formulaires");
  const [vue, setVue] = useState<"edition" | "essai" | "resultats">("edition");
  const [lu, setLu] = useState<Lu | null>(null);
  /**
   * **L'historique** (0.68.1) : un état unique — questions, réglages,
   * réserve, public — dont chaque geste pose une version ; *Annuler* et
   * *Rétablir* s'y promènent. `enregistre` est l'empreinte de la dernière
   * version écrite au serveur : ce qui en diffère attend d'être enregistré.
   */
  const [h, setH] = useState(() => historiqueNeuf(NEUF));
  const { questions, reglages, reserve, classes, professeurs } = h.present;
  const [enregistre, setEnregistre] = useState(() => empreinte(NEUF));
  const modifie = empreinte(h.present) !== enregistre;
  const [focaliser, setFocaliser] = useState<string | null>(null);
  const [possible, setPossible] = useState<PublicPossible | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [aRetirer, setARetirer] = useState(false);
  const [pleinEcran, setPleinEcran] = useState(false);
  const auMur = ou.espace === "mur";
  // En plein écran : Échap en sort, et la page dessous ne défile plus.
  useEffect(() => {
    if (!pleinEcran) return;
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setPleinEcran(false);
    const avant = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    window.addEventListener("keydown", echap);
    return () => {
      document.documentElement.style.overflow = avant;
      window.removeEventListener("keydown", echap);
    };
  }, [pleinEcran]);

  // Un quiz que l'on n'a pas écrit se lit (0.68.2) : ni geste, ni brouillon, ni raccourci.
  const lectureSeule = !!id && lu?.ecrire === false;
  const [touche, setTouche] = useState(false);
  const changer = useCallback((partiel: Partial<Etat>, cle: string | null = null) => {
    setTouche(true);
    setH((x) => poser(x, { ...x.present, ...partiel }, cle, Date.now()));
  }, []);
  const revenirEnArriere = useCallback(() => setH((x) => annuler(x)), []);
  const revenirEnAvant = useCallback(() => setH((x) => retablir(x)), []);

  useEffect(() => {
    onModifie?.(modifie);
  }, [modifie, onModifie]);

  /**
   * **Le brouillon de l'appareil** (18 nov. 2026) : un rechargement perdait
   * tout ce qui n'était pas enregistré. L'état en cours se garde à chaque
   * changement, se rétablit au retour, s'oublie une fois enregistré.
   */
  const compte = useAuthStore((st) => st.username) ?? "";
  const cleDuBrouillon = `formulaire:${id ?? `nouveau:${JSON.stringify(ou)}`}`;
  const [pret, setPret] = useState(!id);
  useEffect(() => {
    // Un quiz qu'on lit sans l'écrire se montre tel qu'il est enregistré.
    if (!pret || lectureSeule) return;
    const lu = lireBrouillon(compte, cleDuBrouillon);
    if (!lu) return;
    try {
      const b = JSON.parse(lu) as Partial<Etat>;
      setH(historiqueNeuf({ ...NEUF, ...b, reglages: { ...VIDE, ...b.reglages } }));
    } catch {
      oublierBrouillon(compte, cleDuBrouillon);
    }
    // Une fois, quand la version enregistrée est lue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret]);
  useEffect(() => {
    if (pret && touche) garderBrouillon(compte, cleDuBrouillon, JSON.stringify(h.present));
  }, [pret, touche, compte, cleDuBrouillon, h.present]);

  useEffect(() => {
    if (!id) return;
    void apiFetch(`/api/formulaires/${id}`, { headers: getActiveAccountSlotHeaders() }).then(async (r) => {
      if (!r.ok) return setErreur("introuvable");
      const f = ((await r.json()) as { formulaire: Lu }).formulaire;
      setLu(f);
      const etat: Etat = {
        questions: questionsEditables(f.definition),
        reglages: { titre: f.titre, description: f.description ?? "", prerequis: f.prerequis ?? "", anonyme: f.anonyme, modifiable: f.modifiable, correction: f.correction, ouvreLe: f.ouvreLe ?? "", fermeLe: f.fermeLe ?? "" },
        reserve: {},
        classes: f.public.classes,
        professeurs: f.public.personnes.length > 0,
      };
      setH(historiqueNeuf(etat));
      setEnregistre(empreinte(etat));
      setPret(true);
    });
  }, [id]);

  useEffect(() => {
    if (!auMur) return;
    void apiFetch("/api/lms/mur/public", { headers: getActiveAccountSlotHeaders() }).then(async (r) => r.ok && setPossible((await r.json()) as PublicPossible));
  }, [auMur]);

  const corps = () => ({
    ...reglages,
    ouvreLe: reglages.ouvreLe || null,
    fermeLe: reglages.fermeLe || null,
    nature,
    definition: { elements: questions },
    // Le public des annonces : une classe compte quand tous ses élèves sont cochés avec elle.
    ...(auMur
      ? {
          classeIds: classes,
          eleves: (possible?.eleves ?? []).filter((e) => e.classeIds.some((c) => classes.includes(c))).map((e) => e.id),
          professeurs: professeurs ? (possible?.professeurs ?? []).map((p) => p.id) : [],
        }
      : {}),
    ...ou,
  });

  const enregistrer = async (): Promise<string | null> => {
    setEnCours(true);
    setErreur(null);
    const envoye = empreinte(h.present);
    try {
      const r = await apiFetch(id ? `/api/formulaires/${id}` : "/api/formulaires", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps()),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok) {
        setErreur(c.error ?? "indisponible");
        return null;
      }
      setEnregistre(envoye);
      oublierBrouillon(compte, cleDuBrouillon);
      return id ?? c.id ?? null;
    } catch {
      setErreur("indisponible");
      return null;
    } finally {
      setEnCours(false);
    }
  };
  const enregistrerPuisSuivre = () => void enregistrer().then((x) => x && x !== id && onFait(x));

  /**
   * **Dupliquer** (Sadik, 17 nov. 2026 : « un même formulaire doit être
   * publié chaque semaine ») : la copie naît en brouillon, même public, mêmes
   * questions, ouverture et fermeture une semaine plus tard ; elle s'ouvre
   * pour qu'on y corrige les jours.
   */
  const dupliquer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const c = corps();
      const r = await apiFetch("/api/formulaires", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ ...c, ouvreLe: plusUneSemaine(c.ouvreLe), fermeLe: plusUneSemaine(c.fermeLe) }),
      });
      const x = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok || !x.id) return setErreur(x.error ?? "indisponible");
      onFait(x.id);
    } finally {
      setEnCours(false);
    }
  };

  /**
   * **Une nouvelle période** (Sadik, 19 nov. 2026), à la place de *Dupliquer*
   * au Mur : le même formulaire — public, réglages, repas — pour les jours
   * choisis ; titre, questions, ouverture et fermeture calculés.
   */
  const [periode, setPeriode] = useState(false);
  const creerLaPeriode = async (f: FormulaireDeLaPeriode): Promise<boolean> => {
    setErreur(null);
    const r = await apiFetch("/api/formulaires", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ ...corps(), titre: f.titre, definition: f.definition, ouvreLe: f.ouvreLe, fermeLe: f.fermeLe }),
    }).catch(() => null);
    const x = r ? ((await r.json().catch(() => ({}))) as { id?: string; error?: string }) : {};
    if (!r?.ok || !x.id) {
      setErreur(x.error ?? "indisponible");
      return false;
    }
    onFait(x.id);
    return true;
  };

  const geste = async (action: "publier" | "retirer") => {
    const ecrit = action === "publier" ? await enregistrer() : id;
    if (!ecrit) return;
    const r = await apiFetch(`/api/formulaires/${ecrit}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ action }),
    });
    if (!r.ok) return setErreur("indisponible");
    onFait(action === "retirer" ? null : ecrit);
  };

  // Les raccourcis de l'éditeur : Ctrl+S enregistre ; Ctrl+Z et Ctrl+Maj+Z (ou Ctrl+Y)
  // annulent et rétablissent, hors d'un champ de saisie, qui garde les siens.
  const raccourcis = useRef({ enregistrer: enregistrerPuisSuivre, annuler: revenirEnArriere, retablir: revenirEnAvant });
  raccourcis.current = { enregistrer: enregistrerPuisSuivre, annuler: revenirEnArriere, retablir: revenirEnAvant };
  useEffect(() => {
    if (vue === "resultats" || lectureSeule) return;
    const touche = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === "s") {
        e.preventDefault();
        raccourcis.current.enregistrer();
      } else if ((k === "z" || k === "y") && !champDeSaisie(e.target)) {
        e.preventDefault();
        if (k === "y" || e.shiftKey) raccourcis.current.retablir();
        else raccourcis.current.annuler();
      }
    };
    window.addEventListener("keydown", touche);
    return () => window.removeEventListener("keydown", touche);
  }, [vue, lectureSeule]);

  // Quitter la page avec des modifications non enregistrées : le navigateur demande.
  useEffect(() => {
    if (!modifie) return;
    const avant = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", avant);
    return () => window.removeEventListener("beforeunload", avant);
  }, [modifie]);

  if (id && !lu && !erreur) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  const publie = lu && lu.etat !== "brouillon";
  /** **Exporter** (0.68.4) : le formulaire tel qu'il est à l'écran, au format que l'import lit. */
  const exporter = () => {
    const { objet } = ecrireUnFormulaire({
      ...reglages,
      description: reglages.description || null,
      prerequis: reglages.prerequis || null,
      ouvreLe: reglages.ouvreLe || null,
      fermeLe: reglages.fermeLe || null,
      nature,
      definition: { elements: questions },
    });
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(objet, null, 2)}\n`], { type: "application/json;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: nomDuFichierExporte(reglages.titre, nature) }).click();
    URL.revokeObjectURL(url);
  };
  const bouton = "inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-sm hover:bg-muted disabled:opacity-50 sm:px-2.5";
  const icone = "rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent";
  const boutonExporter = (
    <button type="button" onClick={exporter} title={t("exporter_format")} aria-label={t("exporter_format")} className={icone}>
      <FileDown className="h-4 w-4" />
    </button>
  );
  // Le plein écran, au téléphone (Sadik, 18 nov. 2026) : comme l'éditeur markdown.
  const boutonPlein = (
    <button type="button" onClick={() => setPleinEcran((x) => !x)} title={t(pleinEcran ? "quitter_plein_ecran" : "plein_ecran")} aria-label={t(pleinEcran ? "quitter_plein_ecran" : "plein_ecran")} className={cn(icone, "md:hidden")}>
      {pleinEcran ? <X className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
    </button>
  );

  return (
    <div className={cn("space-y-4", pleinEcran && "fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background px-4 pb-8")}>
      {/* La barre de l'éditeur (0.68.1) : fixe en haut, les vues et les gestes. */}
      <div className="sticky top-0 z-20 -mx-4 border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        {/* Les vues du formulaire sont les onglets de premier niveau de l'écran (0.68.1),
            posés sur le bord de la barre ; au téléphone, les gestes passent au-dessus. */}
        <div className="flex flex-col-reverse gap-y-1 pt-1.5 sm:flex-row sm:items-end sm:gap-x-2">
          <div role="tablist" className="flex gap-4 text-sm">
            {(["edition", "essai", ...(id ? (["resultats"] as const) : [])] as const).map((v) => (
              <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)} className={cn("-mb-px border-b-2 px-1 pb-2", vue === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
                {t(`vue_${v}`)}
              </button>
            ))}
          </div>
          {lectureSeule ? (
            <span className="flex items-center gap-1.5 self-end pb-1.5 text-xs text-muted-foreground sm:ms-auto">{t("lecture_seule")}{boutonExporter}{boutonPlein}</span>
          ) : vue === "resultats" ? (
            <span className="self-end pb-1.5 sm:ms-auto">{boutonPlein}</span>
          ) : (
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 self-end pb-1.5 sm:ms-auto">
              {boutonPlein}
              {/* L'état : en toutes lettres au bureau, une pastille au téléphone. */}
              <span role="status" className={cn("me-1 inline-flex items-center gap-1.5 text-xs", modifie ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground")} title={`${t(modifie ? "non_enregistre" : "enregistre")} · ${t("questions_n", { n: questions.length })}`}>
                <span aria-hidden className={cn("h-2 w-2 rounded-full sm:hidden", modifie ? "bg-amber-500" : "bg-emerald-500")} />
                <span className="sr-only sm:not-sr-only">{t(modifie ? "non_enregistre" : "enregistre")}</span>
              </span>
              <button type="button" onClick={revenirEnArriere} disabled={!h.passe.length} title={t("annuler_raccourci")} aria-label={t("annuler")} className={icone}>
                <Undo2 className="h-4 w-4" />
              </button>
              <button type="button" onClick={revenirEnAvant} disabled={!h.futur.length} title={t("retablir_raccourci")} aria-label={t("retablir")} className={icone}>
                <Redo2 className="h-4 w-4" />
              </button>
              {boutonExporter}
              {vue === "edition" && <MenuDesTypes icone={<Plus className="h-4 w-4" />} libelle={t("ajouter_question")} onChoisir={(ty) => { const q = questionNeuve(ty, questions); changer({ questions: [...questions, q] }); setFocaliser(q.name); }} />}
              {id && auMur && (
                <button type="button" disabled={enCours} onClick={() => setPeriode(true)} title={t("nouvelle_periode_aide")} aria-label={t("nouvelle_periode")} className={bouton}>
                  <CalendarPlus className="h-3.5 w-3.5 sm:hidden" />
                  <span className="hidden sm:inline">{t("nouvelle_periode")}</span>
                </button>
              )}
              {id && !auMur && (
                <button type="button" disabled={enCours} onClick={() => void dupliquer()} title={t("dupliquer_aide")} aria-label={t("dupliquer")} className={bouton}>
                  <Copy className="h-3.5 w-3.5 sm:hidden" />
                  <span className="hidden sm:inline">{t("dupliquer")}</span>
                </button>
              )}
              {id && (
                <button type="button" onClick={() => setARetirer(true)} className="rounded-md border border-destructive/40 px-2.5 py-1 text-sm text-destructive hover:bg-destructive/10">
                  {t("retirer")}
                </button>
              )}
              <button type="button" disabled={enCours || (!modifie && !!id)} onClick={enregistrerPuisSuivre} title={t("enregistrer_raccourci")} aria-label={t("enregistrer")} className={bouton}>
                {enCours ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">{t("enregistrer")}</span>
              </button>
              {!publie && (
                <button type="button" disabled={enCours || !questions.length || !reglages.titre.trim()} onClick={() => void geste("publier")} className="rounded-md bg-primary px-2.5 py-1 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {t("publier")}
                </button>
              )}
            </div>
          )}
        </div>
        {erreur && <p role="alert" className="pb-1.5 text-sm text-destructive">{t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}</p>}
      </div>
      {vue === "resultats" && id ? (
        <Resultats id={id} />
      ) : vue === "essai" ? (
        <Essai nature={nature} questions={questions} reglages={reglages} />
      ) : (
        <>
          {auMur && possible && (
            <section className="space-y-1.5">
              <span className="block text-xs text-muted-foreground">{t("public")}</span>
              <ChoixDesClasses classes={possible.classes} cochees={classes} onCocher={(x) => changer({ classes: x })} />
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={professeurs} onChange={(e) => changer({ professeurs: e.target.checked })} />
                {t("public_professeurs")}
              </label>
            </section>
          )}
          <EditeurDeFormulaire quiz={nature === "quiz"} questions={questions} reglages={reglages} reserve={reserve} onChanger={changer} focaliser={focaliser} onFocaliser={setFocaliser} lecture={lectureSeule} />
        </>
      )}
      {periode && (
        <NouvellePeriode modele={{ elements: questions }} reglages={{ ouvreLe: reglages.ouvreLe || null, fermeLe: reglages.fermeLe || null }} onCreer={creerLaPeriode} onFermer={() => setPeriode(false)} />
      )}
      <ConfirmDialog isOpen={aRetirer} onClose={() => setARetirer(false)} onConfirm={() => { setARetirer(false); void geste("retirer"); }} title={t("retirer")} message={t("retirer_message")} confirmText={t("retirer")} variant="destructive" />
    </div>
  );
}

interface LesResultats {
  nature: "sondage" | "quiz";
  anonyme: boolean;
  attendus: number;
  repondu: number;
  copies: Array<{ personneId: string | null; nom: string | null; donnees: Record<string, unknown>; note: number | null; points?: number | null; bareme?: number | null }>;
  questions: Array<{ name: string; titre: string; type: string; reponses: number; choix?: Record<string, number>; reussite?: number | null }>;
}

/** **Les résultats** : la participation, chaque question, les copies ; l'export. */
export function Resultats({ id }: { id: string }) {
  const t = useTranslations("formulaires");
  const format = useFormatter();
  const [r, setR] = useState<LesResultats | null | "erreur">(null);
  const charger = useCallback(async () => {
    const x = await apiFetch(`/api/formulaires/${id}/resultats`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setR(x?.ok ? ((await x.json()) as LesResultats) : "erreur");
  }, [id]);
  useEffect(() => {
    void charger();
  }, [charger]);
  const obtenir = async (): Promise<ObtenuDExport> => {
    const x = await apiFetch(`/api/formulaires/${id}/resultats?format=xlsx`, { headers: getActiveAccountSlotHeaders() });
    if (!x.ok) return x.status === 404 ? "rien" : "echec";
    return { blob: await x.blob(), nom: /filename="([^"]+)"/.exec(x.headers.get("Content-Disposition") ?? "")?.[1] ?? "formulaire.xlsx" };
  };
  const total = useMemo(() => (r && r !== "erreur" ? r.copies.length : 0), [r]);
  if (r === null) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  if (r === "erreur") return <p role="alert" className="text-sm text-destructive">{t("erreur_indisponible")}</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm tabular-nums">{t("participation", { repondu: r.repondu, attendus: r.attendus })}</span>
        <div className="ms-auto">
          <MenuDExport obtenir={obtenir} desactive={!total} />
        </div>
      </div>
      <ol className="space-y-2">
        {r.questions.map((q, i) => (
          <li key={q.name} className="rounded-md border border-border p-3">
            <div className="flex items-start gap-2">
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <TexteEnLigne texte={q.titre} className="min-w-0 flex-1 max-w-[72ch] text-sm" />
              {q.reussite !== undefined && q.reussite !== null && <span className="flex-none text-sm font-semibold tabular-nums">{q.reussite} %</span>}
            </div>
            {q.choix && (
              <ul className="mt-2 space-y-1 ps-5">
                {Object.entries(q.choix)
                  .sort((a, b) => b[1] - a[1])
                  .map(([c, n]) => (
                    <li key={c} className="flex items-center gap-2 text-sm">
                      <span className="w-24 flex-none truncate sm:w-40" title={c}>
                        <TexteEnLigne texte={c === "true" ? t("vrai") : c === "false" ? t("faux") : c} />
                      </span>
                      <span className="h-2 rounded bg-primary/60" style={{ width: `${Math.max(4, (n / Math.max(1, q.reponses)) * 60)}%` }} />
                      <span className="tabular-nums text-xs text-muted-foreground">{n}</span>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {!r.anonyme && r.copies.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="px-3 py-2 text-start font-medium">{t("repondant")}</th>
                {r.nature === "quiz" && <th className="px-3 py-2 text-end font-medium">{t("points")}</th>}
                {r.nature === "quiz" && <th className="px-3 py-2 text-end font-medium">{t("note_sur_20")}</th>}
              </tr>
            </thead>
            <tbody>
              {r.copies.map((c, i) => (
                <tr key={c.personneId ?? i} className="border-b border-border last:border-0">
                  <td className="px-3 py-1.5">{c.nom}</td>
                  {r.nature === "quiz" && <td className="px-3 py-1.5 text-end tabular-nums text-muted-foreground">{c.points !== null && c.points !== undefined && c.bareme ? t("points_sur", { points: c.points, bareme: c.bareme }) : "—"}</td>}
                  {r.nature === "quiz" && <td className="px-3 py-1.5 text-end font-semibold tabular-nums">{c.note === null ? "—" : format.number(c.note)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
