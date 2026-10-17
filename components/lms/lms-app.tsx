"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { AlertTriangle, Library, Loader2 } from "lucide-react";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { useLmsStore } from "@/stores/lms-store";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { MobileHeader } from "@/components/layout/mobile-header";
import { AppTopBannerSlot } from "@/components/plugins/app-top-banner-slot";
import { LmsSidebar } from "@/components/lms/lms-sidebar";
import { BoutonDeRepli, useBarreRepliee } from "@/components/layout/barre-repliable";
import { LmsCours } from "@/components/lms/lms-cours";
import { LmsAdministration } from "@/components/lms/lms-administration";
import { LmsCohortes } from "@/components/lms/lms-cohortes";
import { LmsDirection } from "@/components/lms/lms-direction";
import { LmsColles } from "@/components/lms/lms-colles";
import { LmsProgrammeDeColle } from "@/components/lms/lms-programme-de-colle";
import type { Portee } from "@/components/lms/types";
import { useUIStore } from "@/stores/ui-store";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useEmailStore } from "@/stores/email-store";
import { usePolicyStore } from "@/stores/policy-store";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from "@/stores/auth-store";
import { useIsMobile } from "@/hooks/use-media-query";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { HREF_CAHIER, HREF_CAHIERS, HREF_PUBLICATIONS, hrefDeLEspace, hrefDuCours, monterLaBarre } from "@/lib/lms/barre";
import { LmsCahierDuProfesseur } from "@/components/lms/lms-cahier-du-professeur";
import { LmsBanque } from "@/components/lms/lms-banque";
import { LmsEditeur } from "@/components/lms/lms-editeur";
import { LmsFlux } from "@/components/lms/lms-flux";
import { LmsBlog } from "@/components/lms/lms-blog";
import { LmsProgrammes } from "@/components/lms/lms-programmes";
import { LmsTemoignages } from "@/components/lms/lms-temoignages";

/** Les témoignages (0.39), par matière (0.60, lot 3) — jusqu'au Mur (lot 1). */
const HREF_TEMOIGNAGES = "/lms/temoignages";
import { cn } from "@/lib/utils";

/**
 * **Le module LMS — la coque** (chantier 0.20, lot 4) : le rail, la barre
 * latérale montée selon le rôle et l'année, le fil d'un cours. La forme est
 * celle du SIS, trait pour trait : un module maison qui invente sa coque se
 * signale comme pièce rapportée.
 */
export interface LmsAppProps {
  /** Les segments du chemin après `/lms`. */
  linkSegments?: string[];
}


const HREF_PARTAGES = "/lms/partages";
/** Le mur du centre (0.34, 0.34.1) : les annonces. */
const HREF_ANNONCES = "/lms/annonces";
const HREF_BLOG = "/lms/blog";
const HREF_PROGRAMMES_OFFICIELS = "/lms/programmes";
const HREF_ADMINISTRATION = "/lms/administration";
// Le mot visible est « activité » ; le code garde « cohorte » (AGENTS.md).
const HREF_COLLES = "/lms/colles";
const HREF_PROGRAMME = "/lms/colles/programme";
const HREF_SIMULATIONS = "/lms/simulations";
const HREF_BANQUE = "/lms/colles/banque";
const HREF_MARKDOWN = "/lms/editeurs/markdown";
const HREF_TEXTE_RICHE = "/lms/editeurs/texte-riche";
/** La liste des activités d'une nature (0.20.3) ; et la modale d'une activité nouvelle. */
const hrefDeLaNature = (nature: string) => `/lms/activites/${nature}`;
const HREF_NOUVELLE_ACTIVITE = "/lms/nouvelle-activite";
const HREF_ARCHIVES = "/lms/archives";
const hrefDeLActivite = (id: string) => `/lms/activite/${id}`;

/**
 * Le permalien lu : l'entrée de la barre qu'il désigne, et la publication
 * ouverte s'il en nomme une (`…/p/<id>`), et le document qu'on y lit
 * (`…/p/<id>/d/<lien>`, 0.32.5).
 */
function lireLeChemin(segments: string[]): { base: string; publicationId: string | null; documentId: string | null; articleId: string | null; annonceId: string | null; programmeId?: string | null; temoignagesEntre?: boolean } {
  // Les témoignages (0.39, 0.60) : `/lms/temoignages/<matière>`, les avant-propos ; `…/planches`, les planches.
  if (segments[0] === "temoignages" && /^[a-z][a-z0-9_-]{0,40}$/.test(segments[1] ?? "")) return { base: `${HREF_TEMOIGNAGES}/${segments[1]}`, publicationId: null, documentId: null, articleId: null, annonceId: null, temoignagesEntre: segments[2] === "planches" };
  // Les programmes officiels (0.38) : `/lms/programmes/<id>`, le programme ouvert.
  if (segments[0] === "programmes") return { base: HREF_PROGRAMMES_OFFICIELS, publicationId: null, documentId: null, articleId: null, annonceId: null, programmeId: segments[1] ? decodeURIComponent(segments[1]) : null };
  // Le blog (0.36) : `/lms/blog/<id>`, l'article ouvert ; le mur (0.34.4) : `/lms/annonces/<id>`, l'annonce ouverte.
  if (segments[0] === "blog") return { base: HREF_BLOG, publicationId: null, documentId: null, articleId: segments[1] ?? null, annonceId: null };
  if (segments[0] === "annonces") return { base: HREF_ANNONCES, publicationId: null, documentId: null, articleId: null, annonceId: segments[1] ?? null };
  const i = segments.indexOf("p");
  const avant = i >= 0 ? segments.slice(0, i) : segments;
  const apres = i >= 0 ? segments.slice(i + 1) : [];
  return {
    base: avant.length ? `/lms/${avant.join("/")}` : "",
    publicationId: apres[0] ?? null,
    documentId: apres[1] === "d" ? apres[2] ?? null : null,
    articleId: null,
    annonceId: null,
  };
}


export function LmsApp({ linkSegments = [] }: LmsAppProps) {
  const router = useRouter();
  const t = useTranslations("lms");
  const [replie, basculerLaBarre] = useBarreRepliee("lms");
  const lmsEnabled = usePolicyStore((s) => s.isFeatureEnabled("lmsEnabled"));
  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
  const panneauOuvert = useUIStore((s) => s.sidebarOpen);
  const setPanneauOuvert = useUIStore((s) => s.setSidebarOpen);
  const idDuPanneau = "lms-panneau";

  const { showAppsModal, inlineApp, loadedApps, handleManageApps, handleInlineApp, closeInlineApp, closeAppsModal } =
    useSidebarApps();
  const { isAuthenticated, checkAuth, isLoading: authLoading, logout, client } = useAuthStore();
  const { quota, isPushConnected, fetchQuota } = useEmailStore();
  // La jauge du rail, ouverte ici sans passer par le courrier (0.10.4, lot 4).
  useEffect(() => {
    if (client && !quota) void fetchQuota(client);
  }, [client, quota, fetchQuota]);

  const [verifie, setVerifie] = useState(
    () => useAuthStore.getState().isAuthenticated && !!useAuthStore.getState().client
  );
  useEffect(() => {
    if (verifie) return;
    checkAuth().finally(() => setVerifie(true));
  }, [verifie, checkAuth]);
  useEffect(() => {
    if (verifie && !isAuthenticated && !authLoading) {
      saveRedirectAfterLogin();
      redirectToLogin();
    }
  }, [verifie, isAuthenticated, authLoading]);

  // **La barre vit dans un store** (amendement 0.20) : le module se remonte à
  // chaque clic, et elle ne doit pas se relire — ni le rail disparaître.
  const { phase, donnees, anneeVue, charger, relire, voirLAnnee } = useLmsStore();
  // **Les années des témoignages** (0.39) : les entrées de leur section.
  const [matieresDesTemoignages, setMatieresDesTemoignages] = useState<{ id: string; nom: string }[]>([]);
  useEffect(() => {
    void apiFetch("/api/lms/temoignages", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setMatieresDesTemoignages(((await r.json()) as { matieres?: { id: string; nom: string }[] }).matieres ?? []) : undefined))
      .catch(() => undefined);
  }, []);
  useEffect(() => {
    if (verifie && isAuthenticated) void charger();
  }, [verifie, isAuthenticated, charger]);

  const annee = anneeVue ?? donnees?.anneeCourante ?? "";

  const sections = useMemo(() => {
    if (!donnees) return [];
    // **Le mur du centre** (0.34.1), en tête : les annonces et le blog (0.36), à tous.
    const annonces = {
      id: "annonces",
      titre: t("section_mur"),
      entrees: [
        { href: HREF_ANNONCES, libelle: t("annonces") },
        { href: HREF_BLOG, libelle: t("blog") },
        { href: HREF_PROGRAMMES_OFFICIELS, libelle: t("programmes_officiels") },
      ],
    };
    // **Les témoignages** (0.39) : une section à part, sous le mur, une entrée par année.
    const temoignages = matieresDesTemoignages.length
      ? [{ id: "temoignages", titre: t("section_temoignages"), entrees: matieresDesTemoignages.map((m) => ({ href: `${HREF_TEMOIGNAGES}/${m.id}`, libelle: m.nom })) }]
      : [];
    const montees = monterLaBarre(donnees, annee, {
      mesCours: t("section_mes_cours"),
      cours: t("section_cours"),
      publications: t("onglet_publications"),
      cahiers: t("cahiers_de_texte"),
      cahier: t("cahier_de_textes"),
      espaces: t("section_espaces"),
      profs: t("espace_profs"),
    }).map((s) => ({
      ...s,
      // Le repère « nouveau », à côté de la matière : l'élève seul en a.
      entrees: s.entrees.map((e) => {
        const [, , , classeId, matiereId] = e.href.split("/");
        return { ...e, badge: donnees.nouveaux[`${classeId}|${matiereId}`] };
      }),
    }));
    // **Colles** (0.22, lot 6) : dès qu'on en a une, comme colleur ou élève —
    // même sans cours (un colleur extérieur).
    // Le programme de la semaine (0.28) : au professeur d'une matière qui a des colles.
    const entreesColles = [
      ...(donnees.colles?.colleur || donnees.colles?.eleve ? [{ href: HREF_COLLES, libelle: t("mes_colles") }] : []),
      // *Mes simulations* (0.33) : au professeur qui en tient.
      ...(donnees.colles?.simulations ? [{ href: HREF_SIMULATIONS, libelle: t("mes_simulations") }] : []),
      ...(donnees.colles?.programme ? [{ href: HREF_PROGRAMME, libelle: t("planche_programme") }] : []),
      // La banque de planches (0.30) : à qui colle.
      ...(donnees.colles?.colleur ? [{ href: HREF_BANQUE, libelle: t("ma_banque") }] : []),
    ];
    if (entreesColles.length) {
      montees.push({ id: "colles", titre: t("section_colles"), entrees: entreesColles } as (typeof montees)[number]);
    }
    // **Activités** (0.20.3) : *Nouvelle activité* pour qui en forme ; puis
    // une entrée par nature, dès qu'elle a une activité vivante qui le
    // concerne — formée, encadrée, ou dont l'élève est membre ; puis Archives.
    // Une nature ouvre la liste de ses activités ; une archive s'ouvre depuis Archives.
    const siennes = donnees.cohortes ?? [];
    const aujourdhui = donnees.aujourdhui ?? "";
    const passees = siennes.filter((k) => k.finLe < aujourdhui);
    const vivantes = siennes.filter((k) => k.finLe >= aujourdhui && k.annee === donnees.anneeCourante);
    const gere = donnees.publier || donnees.tout;
    const activites = [];
    if (donnees.publier && !donnees.tout) activites.push({ href: HREF_NOUVELLE_ACTIVITE, libelle: t("nouvelle_activite") });
    const natures = donnees.categories.filter((c) => c.nature && vivantes.some((k) => k.nature === c.nature));
    activites.push(...natures.map((c) => ({ href: hrefDeLaNature(c.nature as string), libelle: c.nom })));
    if (gere || passees.length) activites.push({ href: HREF_ARCHIVES, libelle: t("archives") });
    if (activites.length) montees.push({ id: "activites", titre: t("section_activites"), entrees: activites } as (typeof montees)[number]);
    // **Les éditeurs** (0.32, 0.32.9) : à qui crée du contenu — professeurs, direction, colleurs, élèves.
    if (donnees.editeurs ?? (donnees.publier || donnees.tout || donnees.colles?.colleur)) {
      montees.push({
        id: "editeurs",
        titre: t("section_editeurs"),
        entrees: [
          { href: HREF_MARKDOWN, libelle: t("editeur_markdown") },
          { href: HREF_TEXTE_RICHE, libelle: t("editeur_texte_riche") },
        ],
      } as (typeof montees)[number]);
    }
    const autres = [];
    if (donnees.partages) autres.push({ href: HREF_PARTAGES, libelle: t("partages") });
    if (donnees.administrer) autres.push({ href: HREF_ADMINISTRATION, libelle: t("administration") });
    return [annonces, ...temoignages, ...montees, ...(autres.length ? [{ id: "autres", titre: t("section_autres"), entrees: autres }] : [])];
  }, [donnees, annee, t, matieresDesTemoignages]);

  // Ce qu'on regarde : le permalien s'il désigne une entrée de la barre, sinon
  // la première — un chemin hors de la barre ne mène nulle part.
  const { base: cheminDemande, publicationId, documentId, articleId, annonceId, programmeId = null, temoignagesEntre = false } = lireLeChemin(linkSegments);
  // Le fil d'une archive n'a pas d'entrée dans la barre, mais son adresse mène ;
  // de même, pour la direction, chaque cours, qu'on ouvre depuis sa classe.
  const cachees = [
    ...(donnees?.cohortes ?? []).map((k) => ({ href: hrefDeLActivite(k.id), libelle: k.nom })),
    ...(donnees?.tout ? donnees.cours.filter((c) => c.annee === annee).map((c) => ({ href: hrefDuCours(c), libelle: c.matiere })) : []),
    // Une année des témoignages mène avant même que la barre ait lu les années.
    ...(cheminDemande.startsWith(`${HREF_TEMOIGNAGES}/`) ? [{ href: cheminDemande, libelle: cheminDemande.slice(HREF_TEMOIGNAGES.length + 1) }] : []),
  ];
  const toutes = [
    ...sections.flatMap((s) => s.entrees),
    ...cachees.filter((e) => !sections.some((s) => s.entrees.some((x) => x.href === e.href))),
  ];
  // `/lms` seul mène où il menait : la première entrée hors des annonces ;
  // sans autre entrée (le staff), le Flux — jamais la modale d'une annonce.
  const regardee =
    toutes.find((e) => e.href === cheminDemande) ?? sections.slice(1).flatMap((s) => s.entrees)[0] ?? toutes.find((e) => e.href === HREF_ANNONCES);

  const portee = useMemo<Portee | null>(() => {
    if (!regardee) return null;
    const morceaux = regardee.href.split("/");
    if (morceaux[2] === "cours") return { genre: "cours", classeId: morceaux[3], matiereId: morceaux[4] };
    if (morceaux[2] === "espace") return { genre: "espace", id: morceaux[3] };
    if (morceaux[2] === "activite") return { genre: "cohorte", id: morceaux[3] };
    if (regardee.href === HREF_PARTAGES) return { genre: "partages" };
    return null;
  }, [regardee]);

  const titre = useMemo(() => {
    if (!donnees || !regardee) return t("title");
    const cours = donnees.cours.find((c) => hrefDuCours(c) === regardee.href);
    if (cours) return `${cours.classe} · ${cours.matiere}`;
    const espace = donnees.espaces.find((e) => hrefDeLEspace(e.id) === regardee.href);
    if (espace) return espace.matiere ? `${espace.matiere} · ${espace.niveau}` : t("espace_profs");
    const cohorte = donnees.cohortes?.find((k) => hrefDeLActivite(k.id) === regardee.href);
    if (cohorte) return cohorte.nom;
    if (regardee.href === HREF_PUBLICATIONS) return t("onglet_publications");
    if (regardee.href === HREF_CAHIERS) return t("cahiers_de_texte");
    if (regardee.href === HREF_CAHIER) return t("cahier_de_textes");
    if (regardee.href === HREF_COLLES) return t("mes_colles");
    if (regardee.href === HREF_SIMULATIONS) return t("mes_simulations");
    if (regardee.href === HREF_PROGRAMME) return t("planche_programme");
    if (regardee.href === HREF_BANQUE) return t("ma_banque");
    if (regardee.href === HREF_MARKDOWN) return t("editeur_markdown");
    if (regardee.href === HREF_TEXTE_RICHE) return t("editeur_texte_riche");
    if (regardee.href === HREF_NOUVELLE_ACTIVITE) return t("nouvelle_activite");
    const nature = donnees.categories.find((c) => c.nature && hrefDeLaNature(c.nature) === regardee.href);
    if (nature) return nature.nom;
    if (regardee.href === HREF_ARCHIVES) return t("archives");
    if (regardee.href === HREF_PARTAGES) return t("partages");
    if (regardee.href === HREF_ANNONCES) return t("annonces");
    if (regardee.href === HREF_BLOG) return t("blog");
    if (regardee.href === HREF_PROGRAMMES_OFFICIELS) return t("programmes_officiels");
    if (regardee.href.startsWith(`${HREF_TEMOIGNAGES}/`)) return regardee.libelle;
    if (regardee.href === HREF_ADMINISTRATION) return t("administration");
    return t("title");
  }, [donnees, regardee, t]);

  const gereLesActivites = !!donnees && (donnees.publier || donnees.tout);
  // Une publication ouverte depuis l'écran de la direction garde *Publications* éclairé.
  const coursOuvert = donnees?.tout ? donnees.cours.find((c) => hrefDuCours(c) === regardee?.href) : undefined;
  const cheminActif = coursOuvert ? HREF_PUBLICATIONS : regardee?.href ?? "";

  if (!lmsEnabled) {
    return (
      <PleinEcran>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t("desactive")}</p>
      </PleinEcran>
    );
  }

  if (!verifie || authLoading || !isAuthenticated || phase === "chargement") {
    return (
      <PleinEcran>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
      </PleinEcran>
    );
  }

  /**
   * **Un refus ou une panne se disent dans la coque** (recette 0.22) : en plein
   * écran, ils masquaient le rail et la barre d'onglets — au téléphone, on
   * restait pris sans pouvoir aller ailleurs.
   */
  const dansLaCoque = (contenu: React.ReactNode) => (
    <div className={cn("flex flex-col bg-background overflow-hidden pt-[env(safe-area-inset-top)]", isEmbedded ? "h-full" : "h-dvh")}>
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {!isMobile && !isEmbedded && (
          <div className="w-14 bg-secondary flex flex-col flex-shrink-0" style={{ borderRight: "1px solid rgba(128, 128, 128, 0.3)" }}>
            <NavigationRail collapsed quota={quota} isPushConnected={isPushConnected} onLogout={logout} onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
          </div>
        )}
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-lg text-center space-y-3">{contenu}</div>
        </main>
      </div>
      {isMobile && !isEmbedded && (
        <NavigationRail orientation="horizontal" onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
      )}
      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
    </div>
  );

  if (phase === "refus") {
    return dansLaCoque(
      <>
        <Library className="w-10 h-10 text-muted-foreground mx-auto" />
        <p className="text-sm font-medium">{t("sans_acces")}</p>
      </>
    );
  }

  if (phase === "erreur" || !donnees) {
    return dansLaCoque(
      <>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t("indisponible")}</p>
      </>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col bg-background overflow-hidden pt-[env(safe-area-inset-top)]",
        isEmbedded ? "h-full" : "h-dvh"
      )}
    >
      <AppTopBannerSlot />
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {!isMobile && !isEmbedded && (
          <div
            className="w-14 bg-secondary flex flex-col flex-shrink-0"
            style={{ borderRight: "1px solid rgba(128, 128, 128, 0.3)" }}
          >
            <NavigationRail
              collapsed
              quota={quota}
              isPushConnected={isPushConnected}
              onLogout={logout}
              onManageApps={handleManageApps}
              onInlineApp={handleInlineApp}
              onCloseInlineApp={closeInlineApp}
              activeAppId={inlineApp?.id ?? null}
            />
          </div>
        )}

        <div
          id={idDuPanneau}
          className={cn(
            "border-e border-border flex flex-col flex-shrink-0 bg-background",
            isMobile
              ? cn(
                  "absolute inset-y-0 left-0 z-50 w-64 pt-[env(safe-area-inset-top)]",
                  "transform transition-transform duration-300 ease-in-out",
                  !panneauOuvert && "-translate-x-full"
                )
              : cn("transition-[width] duration-200", replie ? "w-12" : "w-56")
          )}
        >
          {/* Le double chevron du courrier (0.02.8) : repliée, la barre ne garde que ses icônes. */}
          <header className={cn("border-b border-border flex items-center", replie && !isMobile ? "justify-center px-1 py-2" : "gap-2 px-2 py-2")}>
            {!isMobile && <BoutonDeRepli repliee={replie} onBasculer={basculerLaBarre} />}
            {(!replie || isMobile) && (
              <>
                <Library className={cn("w-5 h-5 text-primary flex-shrink-0", isMobile && "ms-1")} />
                <h1 className="text-base font-semibold truncate">{t("title")}</h1>
              </>
            )}
            {(!replie || isMobile) && donnees.tout && donnees.annees.length > 1 && (
              <select
                value={annee}
                onChange={(e) => voirLAnnee(e.target.value)}
                aria-label={t("annee")}
                className="ms-auto text-xs bg-transparent border border-border rounded px-1 py-0.5"
              >
                {donnees.annees.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            )}
          </header>
          {sections.length > 0 ? (
            <LmsSidebar
              sections={sections}
              cheminActif={cheminActif}
              onChoisir={isMobile ? () => setPanneauOuvert(false) : undefined}
              ariaLabel={t("title")}
              repliee={replie && !isMobile}
            />
          ) : (
            !(replie && !isMobile) && <p className="px-3 py-4 text-sm text-muted-foreground">{t("sans_cours")}</p>
          )}
        </div>

        {isMobile && panneauOuvert && (
          <div className="absolute inset-0 z-40 bg-black/40" onClick={() => setPanneauOuvert(false)} aria-hidden />
        )}

        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {inlineApp && <InlineAppView apps={loadedApps} activeAppId={inlineApp.id} onClose={closeInlineApp} />}
          {!inlineApp && <MobileHeader title={titre} sidebarId={idDuPanneau} />}

          <main data-tour="lms-contenu" className={cn("flex-1 min-h-0 overflow-y-auto", inlineApp && "hidden")}>
            {regardee?.href === HREF_ANNONCES ? (
              <LmsFlux titre={titre} annoncer={!!donnees.annoncer} annonceId={annonceId} />
            ) : regardee?.href === HREF_BLOG ? (
              <LmsBlog titre={titre} articleId={articleId} />
            ) : regardee?.href === HREF_PROGRAMMES_OFFICIELS ? (
              <LmsProgrammes titre={titre} programmeId={programmeId} />
            ) : regardee?.href.startsWith(`${HREF_TEMOIGNAGES}/`) ? (
              <LmsTemoignages matiere={regardee.href.slice(HREF_TEMOIGNAGES.length + 1)} accueil={regardee.href} entre={temoignagesEntre} />
            ) : regardee?.href === HREF_COLLES ? (
              <LmsColles titre={titre} />
            ) : regardee?.href === HREF_SIMULATIONS ? (
              <LmsColles key="simulations" titre={titre} nature="simulation" />
            ) : regardee?.href === HREF_MARKDOWN || regardee?.href === HREF_TEXTE_RICHE ? (
              <LmsEditeur key={regardee.href} genre={regardee.href === HREF_MARKDOWN ? "markdown" : "riche"} titre={titre} />
            ) : regardee?.href === HREF_BANQUE ? (
              <LmsBanque titre={titre} />
            ) : regardee?.href === HREF_PROGRAMME ? (
              <LmsProgrammeDeColle titre={titre} />
            ) : regardee?.href === HREF_CAHIER ? (
              <LmsCahierDuProfesseur titre={titre} cours={donnees.cours.filter((c) => c.annee === donnees.anneeCourante)} />
            ) : regardee?.href === HREF_PUBLICATIONS || regardee?.href === HREF_CAHIERS ? (
              <LmsDirection key={regardee.href} quoi={regardee.href === HREF_CAHIERS ? "cahier" : "publications"} titre={titre} categories={donnees.categories} />
            ) : regardee?.href === HREF_NOUVELLE_ACTIVITE || regardee?.href === HREF_ARCHIVES || regardee?.href.startsWith(hrefDeLaNature("")) ? (
              <LmsCohortes
                key={regardee.href}
                titre={titre}
                archives={regardee.href === HREF_ARCHIVES}
                nature={regardee.href.startsWith(hrefDeLaNature("")) ? regardee.href.slice(hrefDeLaNature("").length) : undefined}
                nouvelle={regardee.href === HREF_NOUVELLE_ACTIVITE}
                natures={donnees.categories.filter((c) => c.nature).map((c) => ({ id: c.nature as string, nom: c.nom }))}
                siennes={gereLesActivites ? undefined : donnees.cohortes ?? []}
                aujourdhui={donnees.aujourdhui ?? ""}
                onChange={() => void relire()}
                onCreee={(id) => router.push(hrefDeLActivite(id) as never)}
              />
            ) : regardee?.href === HREF_ADMINISTRATION ? (
              <LmsAdministration titre={titre} categories={donnees.categories} onChange={() => void relire()} />
            ) : regardee && portee ? (
              <LmsCours
                key={regardee.href}
                portee={portee}
                titre={titre}
                donnees={donnees}
                hrefBase={regardee.href}
                publicationId={publicationId}
                documentId={documentId}
                onChange={() => void relire()}
              />
            ) : (
              <div className="max-w-3xl mx-auto px-4 py-10 text-center">
                <Library className="w-10 h-10 text-muted-foreground mx-auto" />
              </div>
            )}
          </main>
        </div>
      </div>

      {isMobile && !isEmbedded && (
        <NavigationRail
          orientation="horizontal"
          onManageApps={handleManageApps}
          onInlineApp={handleInlineApp}
          onCloseInlineApp={closeInlineApp}
          activeAppId={inlineApp?.id ?? null}
        />
      )}

      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
    </div>
  );
}

function PleinEcran({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh items-center justify-center bg-background p-6">
      <div className="max-w-lg text-center space-y-3">{children}</div>
    </div>
  );
}
