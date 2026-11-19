"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Clock, Loader2, Megaphone, Paperclip, Plus, Search } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { heureMuraleAffichee, jourMuralEnMots } from "@/lib/lms/affichage";
import { HREF_CAHIER, HREF_QUIZ, hrefDesQuizDeLActivite, hrefDesQuizDuCours, hrefDuCours } from "@/lib/lms/barre";
import { LmsFormulaire } from "@/components/lms/lms-formulaire";
import { LmsAnnonce } from "@/components/lms/lms-annonce";
import { LmsPublication } from "@/components/lms/lms-publication";
import { LmsCahier } from "@/components/lms/lms-cahier";
import { useSearchParams } from "next/navigation";
import { DisqueCategorie, MenuCategories } from "@/components/lms/lms-categorie";
import type { DonneesCours, Portee, Resume } from "@/components/lms/types";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran, useEtatFacultatifDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";

/**
 * **Le fil d'un cours, d'un espace commun, ou de ce qu'on m'a partagé** —
 * les catégories en tête, en filtres, une recherche, puis les publications,
 * la plus récente d'abord.
 */
export interface LmsCoursProps {
  portee: Portee;
  titre: string;
  donnees: DonneesCours;
  hrefBase: string;
  publicationId: string | null;
  /** Le document lié qu'on lit dans la publication (0.32.5). */
  documentId?: string | null;
  onChange: () => void;
}

export function LmsCours({ portee, titre, donnees, hrefBase, publicationId, documentId, onChange }: LmsCoursProps) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const router = useRouter();
  // Catégorie, recherche et vue vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtre, setFiltre] = useEtatFacultatifDeLEcran("categorie");
  const [cherchee, setCherchee] = useEtatDeLEcran("q");
  const [recherche, setRecherche] = useState(cherchee);
  const [liste, setListe] = useState<Resume[] | null>(null);
  const [publier, setPublier] = useState(false);
  const [annoncer, setAnnoncer] = useState(false);
  const [envoyes, setEnvoyes] = useState<number | null>(null);
  /** Le fil des publications, ou — pour la direction — le cahier de textes (0.25). */
  // `?vue=cahier` : la carte d'une classe ouvre la frise directement.
  const parametres = useSearchParams();
  const [vueLue, setVue] = useEtatDeLEcran("vue", "publications");
  const vue = vueLue === "cahier" ? "cahier" : "publications";
  const demandee = vue === "cahier";

  useEffect(() => {
    const minuterie = setTimeout(() => setCherchee(recherche.trim()), 300);
    return () => clearTimeout(minuterie);
  }, [recherche, setCherchee]);

  // Ce que l'on peut viser d'ici, et avec quelle matière.
  const { cibles, ciblesParDefaut, matiereId, peutPublier } = useMemo(() => reglagesDe(portee, donnees), [portee, donnees]);

  // Où reprendre une publication d'archive : ses cours de l'année, ses activités vivantes.
  const destinations = useMemo(() => {
    const annee = donnees.anneeCourante;
    const candidates: Array<{ href: string; libelle: string; portee: Portee }> = [
      ...donnees.cours
        .filter((c) => c.annee === annee)
        .map((c) => ({ href: hrefDuCours(c), libelle: `${c.classe} · ${c.matiere}`, portee: { genre: "cours" as const, classeId: c.classeId, matiereId: c.matiereId } })),
      ...(donnees.cohortes ?? []).map((k) => ({ href: `/lms/activite/${k.id}`, libelle: k.nom, portee: { genre: "cohorte" as const, id: k.id } })),
    ];
    return candidates.map((d) => ({ ...d, ...reglagesDe(d.portee, donnees) })).filter((d) => d.peutPublier);
  }, [donnees]);

  const charger = useCallback(async () => {
    const p = new URLSearchParams();
    if (portee.genre === "cours") {
      p.set("classeId", portee.classeId);
      p.set("matiereId", portee.matiereId);
    } else if (portee.genre === "espace") p.set("espace", portee.id);
    else if (portee.genre === "cohorte") p.set("cohorte", portee.id);
    else p.set("partages", "1");
    if (filtre) p.set("categorie", filtre);
    if (cherchee) p.set("q", cherchee);
    const reponse = await apiFetch(`/api/lms/publications?${p}`, { headers: getActiveAccountSlotHeaders() });
    setListe(reponse.ok ? ((await reponse.json()) as { publications: Resume[] }).publications : []);
  }, [portee, filtre, cherchee]);

  useEffect(() => {
    if (!publicationId) void charger();
  }, [charger, publicationId]);

  // Une ancienne adresse `?vue=quiz` mène à l'écran des quiz (0.68.1), le quiz ouvert compris.
  const versLesQuiz = vueLue === "quiz" && (portee.genre === "cours" || portee.genre === "cohorte");
  useEffect(() => {
    if (!versLesQuiz) return;
    const q = new URLSearchParams();
    const ouvert = parametres?.get("formulaire");
    if (ouvert) q.set("formulaire", ouvert);
    // L'écran des quiz du cours ou de l'activité, pour tous, direction comprise (0.68.2).
    const ou = portee.genre === "cours" ? hrefDesQuizDuCours(portee) : portee.genre === "cohorte" ? hrefDesQuizDeLActivite(portee.id) : HREF_QUIZ;
    router.replace(`${ou}${q.size ? `?${q}` : ""}` as never);
  }, [versLesQuiz, portee, parametres, router]);

  // Une ancienne adresse `?vue=cahier` d'un professeur mène à son écran.
  const versLeCahier = demandee && portee.genre === "cours" && !donnees.tout;
  useEffect(() => {
    if (!versLeCahier || portee.genre !== "cours") return;
    const q = new URLSearchParams(parametres?.toString() ?? "");
    q.delete("vue");
    q.set("classe", portee.classeId);
    q.set("matiere", portee.matiereId);
    router.replace(`${HREF_CAHIER}?${q}` as never);
  }, [versLeCahier, portee, parametres, router]);

  if (publicationId) {
    return (
      <LmsPublication
        key={publicationId}
        id={publicationId}
        documentId={documentId}
        hrefRetour={hrefBase}
        portee={portee}
        categories={donnees.categories}
        cibles={cibles}
        destinations={destinations}
        onChange={onChange}
      />
    );
  }

  const categorieDe = (id: string) => donnees.categories.find((c) => c.id === id);
  // Le cahier d'un cours : son professeur l'écrit, la direction le lit ; les
  // élèves ne le lisent pas (Sadik, 1ᵉʳ oct.). Le professeur l'écrit dans son
  // écran à lui, *Cahier de textes* (0.25.2) ; la direction le lit ici.
  const cahier = portee.genre === "cours" && donnees.tout;

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        {peutPublier && (
          <div className="ms-auto flex gap-2">
            {portee.genre === "cours" && (
              <button type="button" onClick={() => setAnnoncer(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                <Megaphone className="w-4 h-4" />
                {t("annonce")}
              </button>
            )}
            <button type="button" onClick={() => setPublier(true)} data-tour="lms-publier" className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
              <Plus className="w-4 h-4" />
              {t("publier")}
            </button>
          </div>
        )}
      </div>

      {/* Le cahier d'un cours, pour la direction. Les quiz ont leur écran (0.68.1). */}
      {cahier && (
        <div role="tablist" className="flex gap-4 border-b border-border text-sm">
          {(["publications", "cahier"] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)} className={cn("-mb-px border-b-2 px-1 pb-2", vue === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t(v === "cahier" ? "cahier" : "onglet_publications")}
            </button>
          ))}
        </div>
      )}

      {vue === "cahier" && cahier && portee.genre === "cours" ? (
        <LmsCahier classeId={portee.classeId} matiereId={portee.matiereId} />
      ) : (
        <>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder={t("rechercher")}
                className="w-full rounded-md border border-border bg-background ps-9 pe-3 py-2 text-sm"
              />
            </div>
            {/* Les catégories de *Mes cours*, dans une activité aussi (0.68.4). */}
            <MenuCategories categories={donnees.categories.filter((c) => !c.nature)} filtre={filtre} onChoisir={setFiltre} />
          </div>

          {envoyes !== null && <p className="text-sm text-muted-foreground">{t("annonce_envoyee", { n: envoyes })}</p>}

          {liste === null ? (
            <Loader2 className="w-6 h-6 animate-spin mx-auto my-8 text-muted-foreground" />
          ) : liste.length === 0 ? (
            <p className="text-sm text-muted-foreground py-8 text-center">{t("aucune_publication")}</p>
          ) : (
            <ul className="divide-y divide-border rounded-md border border-border">
              {liste.map((p) => (
                <li key={p.id}>
                  <Link href={`${hrefBase}/p/${p.id}`} className={cn("flex items-start gap-3 px-3 py-2.5 hover:bg-muted/40", p.retireeLe && "opacity-50")}>
                    <span className={cn("mt-2 w-2 h-2 rounded-full flex-shrink-0", p.nouveau ? "bg-primary" : "bg-transparent")} aria-hidden />
                    {categorieDe(p.categorieId) && <DisqueCategorie categorie={categorieDe(p.categorieId)!} petit />}
                    <div className="min-w-0 flex-1">
                      <TexteEnLigne as="p" texte={p.titre} className="mt-0.5 text-sm font-semibold truncate" />
                      {p.description && <TexteEnLigne as="p" texte={p.description} className="max-w-[72ch] text-xs text-muted-foreground line-clamp-2 break-words" />}
                      <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                        {p.publieeLeMurale ? (
                          <span>{jourMuralEnMots(p.publieeLeMurale, locale)}</span>
                        ) : p.programmeePour ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {heureMuraleAffichee(p.programmeePour)}
                          </span>
                        ) : null}
                        {p.retireeLe && <span>{t("etat_retiree")}</span>}
                        {p.quiz && <EtatDuQuiz quiz={p.quiz} locale={locale} />}
                        {p.echec && <AlertTriangle className="w-3 h-3 text-red-500" aria-label={t("echec_minuteur")} />}
                      </p>
                    </div>
                    <span className="mt-1 text-xs text-muted-foreground inline-flex items-center gap-1 flex-shrink-0">
                      <Paperclip className="w-3 h-3" />
                      {p.pieces}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {publier && (
        <LmsFormulaire
          portee={portee}
          matiereId={matiereId}
          matieres={donnees.matieres}
          categories={donnees.categories}
          cibles={cibles}
          ciblesParDefaut={ciblesParDefaut}
          onFerme={() => setPublier(false)}
          onFait={(id) => {
            setPublier(false);
            onChange();
            router.push(`${hrefBase}/p/${id}`);
          }}
        />
      )}

      {annoncer && matiereId && (
        <LmsAnnonce
          matiereId={matiereId}
          cibles={cibles}
          ciblesParDefaut={ciblesParDefaut}
          onFerme={() => setAnnoncer(false)}
          onFait={(n) => {
            setAnnoncer(false);
            setEnvoyes(n);
          }}
        />
      )}
    </div>
  );
}

/** Ce qu'une portée laisse viser, avec quelle matière, et si l'on peut y publier. */
export function reglagesDe(
  portee: Portee,
  donnees: DonneesCours
): { cibles: Array<{ id: string; nom: string }>; ciblesParDefaut: string[]; matiereId: string | null; peutPublier: boolean } {
    const annee = donnees.anneeCourante;
    if (portee.genre === "cours") {
      const siens = donnees.cours.filter((c) => c.annee === annee && c.matiereId === portee.matiereId);
      const enseigne = donnees.publier && siens.some((c) => c.classeId === portee.classeId);
      return {
        cibles: siens.map((c) => ({ id: c.classeId, nom: c.classe })),
        ciblesParDefaut: [portee.classeId],
        matiereId: portee.matiereId,
        peutPublier: enseigne,
      };
    }
    if (portee.genre === "espace") {
      const espace = donnees.espaces.find((e) => e.id === portee.id);
      const matiere = donnees.cours.find((c) => c.annee === annee && c.matiere === espace?.matiere);
      return {
        cibles: espace?.niveau ? donnees.classesDuNiveau[espace.niveau] ?? [] : [],
        ciblesParDefaut: [],
        matiereId: matiere?.matiereId ?? null,
        peutPublier: donnees.publier && !!espace,
      };
    }
    if (portee.genre === "cohorte") {
      // Une cohorte à son terme ne reçoit plus rien (lot 5).
      const cohorte = donnees.cohortes?.find((k) => k.id === portee.id);
      const vivante = !!cohorte && cohorte.annee === annee && cohorte.finLe >= (donnees.aujourdhui ?? "");
      return { cibles: [], ciblesParDefaut: [], matiereId: null, peutPublier: donnees.publier && !!cohorte?.publier && vivante };
    }
    return { cibles: [], ciblesParDefaut: [], matiereId: null, peutPublier: false };
}

/** **Le quiz sur sa carte** (0.68.4) : l'élève y lit ce qu'il a à faire, ou sa note ; qui l'écrit, ses copies. */
function EtatDuQuiz({ quiz, locale }: { quiz: NonNullable<Resume["quiz"]>; locale: string }) {
  const t = useTranslations("lms");
  if (quiz.copies !== undefined) return <span className="tabular-nums">{t("quiz_copies", { n: quiz.copies })}</span>;
  if (quiz.rendu)
    return <span className="font-medium tabular-nums text-foreground">{quiz.note === null ? t("quiz_rendu") : t("quiz_note", { note: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(quiz.note) })}</span>;
  if (quiz.ouverture === "ouvert") return <span className="font-medium text-primary">{t("quiz_a_faire")}</span>;
  if (quiz.ouverture === "a_venir") return <span>{t("quiz_a_venir")}</span>;
  if (quiz.ouverture === "ferme") return <span>{t("quiz_ferme")}</span>;
  return null;
}
