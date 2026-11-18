"use client";

import { useEffect, useMemo, useState } from "react";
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
import { HREF_CAHIER, HREF_CAHIERS, HREF_CORBEILLE, HREF_PUBLICATIONS, HREF_QUIZ, cibleDesQuiz, hrefDeLEspace, hrefDuCours, monterLaBarre, sectionDesQuiz } from "@/lib/lms/barre";
import { LmsCorbeille } from "@/components/lms/lms-corbeille";
import { LmsCahierDuProfesseur } from "@/components/lms/lms-cahier-du-professeur";
import { LmsQuiz } from "@/components/lms/lms-quiz";
import { LmsBanque } from "@/components/lms/lms-banque";
import { LmsEditeur } from "@/components/lms/lms-editeur";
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
function lireLeChemin(segments: string[]): { base: string; publicationId: string | null; documentId: string | null } {
  const i = segments.indexOf("p");
  const avant = i >= 0 ? segments.slice(0, i) : segments;
  const apres = i >= 0 ? segments.slice(i + 1) : [];
  return {
    base: avant.length ? `/lms/${avant.join("/")}` : "",
    publicationId: apres[0] ?? null,
    documentId: apres[1] === "d" ? apres[2] ?? null : null,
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
  // Champ par champ (0.68.1) : un abonnement au store entier re-rendait tout le LMS
  // à chaque renouvellement du jeton, et effaçait une copie d'essai en cours.
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const checkAuth = useAuthStore((s) => s.checkAuth);
  const authLoading = useAuthStore((s) => s.isLoading);
  const logout = useAuthStore((s) => s.logout);
  const client = useAuthStore((s) => s.client);
  const quota = useEmailStore((s) => s.quota);
  const isPushConnected = useEmailStore((s) => s.isPushConnected);
  const fetchQuota = useEmailStore((s) => s.fetchQuota);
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
  useEffect(() => {
    if (verifie && isAuthenticated) void charger();
  }, [verifie, isAuthenticated, charger]);

  const annee = anneeVue ?? donnees?.anneeCourante ?? "";

  const sections = useMemo(() => {
    if (!donnees) return [];
    // Le mur du centre et les témoignages sont au Mur (0.60).
    const montees = monterLaBarre(donnees, annee, {
      mesCours: t("section_mes_cours"),
      cours: t("section_cours"),
      publications: t("onglet_publications"),
      cahiers: t("cahiers_de_texte"),
      cahier: t("cahier_de_textes"),
      corbeille: t("corbeille"),
      quiz: t("onglet_quiz"),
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
    // **Quiz** (0.68.1) : leur section, après les cours de l'année, avant les années passées.
    const quiz = sectionDesQuiz(donnees, t("onglet_quiz"));
    if (quiz) {
      const passee = montees.findIndex((s) => s.id.startsWith("annee-"));
      montees.splice(passee < 0 ? montees.length : passee, 0, quiz as (typeof montees)[number]);
    }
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
    // La direction en forme aussi (Sadik, 12 nov. 2026) : une concentration, un concours blanc.
    if (gere) activites.push({ href: HREF_NOUVELLE_ACTIVITE, libelle: t("nouvelle_activite") });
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
    return [...montees, ...(autres.length ? [{ id: "autres", titre: t("section_autres"), entrees: autres }] : [])];
  }, [donnees, annee, t]);

  // Ce qu'on regarde : le permalien s'il désigne une entrée de la barre, sinon
  // la première — un chemin hors de la barre ne mène nulle part.
  const { base: cheminDemande, publicationId, documentId } = lireLeChemin(linkSegments);
  // Le fil d'une archive n'a pas d'entrée dans la barre, mais son adresse mène ;
  // de même, pour la direction, chaque cours, qu'on ouvre depuis sa classe.
  const cachees = [
    // L'écran des quiz à sélecteur : celui de la direction ; ailleurs, une adresse d'avant qui y mène encore.
    { href: HREF_QUIZ, libelle: t("onglet_quiz") },
    ...(donnees?.cohortes ?? []).map((k) => ({ href: hrefDeLActivite(k.id), libelle: k.nom })),
    ...(donnees?.tout ? donnees.cours.filter((c) => c.annee === annee).map((c) => ({ href: hrefDuCours(c), libelle: c.matiere })) : []),
  ];
  const toutes = [
    ...sections.flatMap((s) => s.entrees),
    ...cachees.filter((e) => !sections.some((s) => s.entrees.some((x) => x.href === e.href))),
  ];
  // `/lms` seul mène à la première entrée de la barre.
  const regardee = toutes.find((e) => e.href === cheminDemande) ?? toutes[0];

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
    if (regardee.href === HREF_CORBEILLE) return t("corbeille");
    if (regardee.href === HREF_QUIZ) return t("onglet_quiz");
    const desQuiz = cibleDesQuiz(regardee.href);
    if (desQuiz) {
      const nom = "cohorteId" in desQuiz ? donnees.cohortes?.find((k) => k.id === desQuiz.cohorteId)?.nom : (() => { const c = donnees.cours.find((x) => x.classeId === desQuiz.classeId && x.matiereId === desQuiz.matiereId); return c ? `${c.classe} · ${c.matiere}` : undefined; })();
      return nom ? `${t("onglet_quiz")} · ${nom}` : t("onglet_quiz");
    }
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
            {regardee?.href === HREF_COLLES ? (
              <LmsColles titre={titre} />
            ) : regardee?.href === HREF_SIMULATIONS ? (
              <LmsColles key="simulations" titre={titre} nature="simulation" />
            ) : regardee?.href === HREF_MARKDOWN || regardee?.href === HREF_TEXTE_RICHE ? (
              <LmsEditeur key={regardee.href} genre={regardee.href === HREF_MARKDOWN ? "markdown" : "riche"} titre={titre} />
            ) : regardee?.href === HREF_BANQUE ? (
              <LmsBanque titre={titre} />
            ) : regardee?.href === HREF_PROGRAMME ? (
              <LmsProgrammeDeColle titre={titre} />
            ) : regardee?.href === HREF_QUIZ || cibleDesQuiz(regardee?.href ?? "") ? (
              <LmsQuiz key={regardee.href} titre={titre} donnees={donnees} cible={cibleDesQuiz(regardee.href)} />
            ) : regardee?.href === HREF_CORBEILLE ? (
              <LmsCorbeille titre={titre} />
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
