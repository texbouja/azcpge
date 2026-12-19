"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Megaphone } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { MobileHeader } from "@/components/layout/mobile-header";
import { AppTopBannerSlot } from "@/components/plugins/app-top-banner-slot";
import { BoutonDeRepli, useBarreRepliee } from "@/components/layout/barre-repliable";
import { LmsSidebar } from "@/components/lms/lms-sidebar";
import { LmsFlux } from "@/components/lms/lms-flux";
import { LmsBlog } from "@/components/lms/lms-blog";
import { LmsProgrammes } from "@/components/lms/lms-programmes";
import { LmsProgrammesMarocains } from "@/components/lms/lms-programmes-marocains";
import { LmsTemoignages } from "@/components/lms/lms-temoignages";
import { LmsSujets } from "@/components/lms/lms-sujets";
import { useUIStore } from "@/stores/ui-store";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useEmailStore } from "@/stores/email-store";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from "@/stores/auth-store";
import { useSisStore } from "@/stores/sis-store";
import { useIsMobile } from "@/hooks/use-media-query";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { HREF_MUR, HREF_MUR_ANNONCES, HREF_MUR_ARTICLES, HREF_MUR_FORMULAIRES, HREF_MUR_PROGRAMMES, HREF_MUR_PROGRAMMES_MA, HREF_MUR_SUJETS, HREF_MUR_TEMOIGNAGES, HREF_MUR_TUTORIELS, categorieDesFormulaires, lireLeCheminDuMur, matiereDesSujets, matiereDesTemoignages } from "@/lib/mur/adresses";
import { CATEGORIES_DU_MUR, categoriesLues } from "@/lib/formulaires/acces";
import { EspaceDeFormulaires } from "@/components/formulaires/espace-de-formulaires";
import { cn } from "@/lib/utils";

/**
 * **Le module Mur — la coque** (chantier 0.60, lot 1) : le mur du centre
 * quitte le LMS, où il était presque un intrus (Sadik, 17 oct.). La forme est
 * celle du LMS et du SIS — le rail, la barre repliable, l'en-tête au
 * téléphone — et ses écrans sont ceux qu'il avait : *Annonces* et
 * *Programmes* dans *Infos*, *Articles* et *Tutoriels* (0.63) dans *Blog*,
 * *Témoignages* et *Sujets de concours* (0.64) par matière.
 *
 * Il ne lit pas les données du LMS : qui l'ouvre et qui y annonce se lisent
 * dans la session du socle (l'écran `lms` : `consulter`, `annoncer`).
 */
type Matiere = { id: string; nom: string };
/** Lues une fois par chargement de la page. */
let matieresLues: Matiere[] | null = null;
/** Les matières des sujets de concours (0.64), de même. */
let matieresDesSujetsLues: Matiere[] | null = null;

export function MurApp({ linkSegments = [] }: { linkSegments?: string[] }) {
  const t = useTranslations("mur");
  const tLms = useTranslations("lms");
  const [replie, basculerLaBarre] = useBarreRepliee("mur");
  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
  const panneauOuvert = useUIStore((s) => s.sidebarOpen);
  const setPanneauOuvert = useUIStore((s) => s.setSidebarOpen);
  const idDuPanneau = "mur-panneau";
  const { showAppsModal, inlineApp, loadedApps, handleManageApps, handleInlineApp, closeInlineApp, closeAppsModal } = useSidebarApps();
  const { isAuthenticated, checkAuth, isLoading: authLoading, logout, client } = useAuthStore();
  const { quota, isPushConnected, fetchQuota } = useEmailStore();
  useEffect(() => {
    if (client && !quota) void fetchQuota(client);
  }, [client, quota, fetchQuota]);

  const [verifie, setVerifie] = useState(() => useAuthStore.getState().isAuthenticated && !!useAuthStore.getState().client);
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

  const session = useSisStore((s) => s.session);
  const enCours = useSisStore((s) => s.enCours);
  const charger = useSisStore((s) => s.charger);
  useEffect(() => {
    if (verifie && isAuthenticated && !session && !enCours) void charger();
  }, [verifie, isAuthenticated, session, enCours, charger]);
  const lms = session?.ecrans?.lms;
  /** Le Mur entier : qui consulte le LMS ou y annonce. */
  const toutLeMur = !!(lms?.consulter || lms?.annoncer);
  /** Les catégories de formulaires qu'une fonction lit (0.15.8) — et elles seules. */
  const lues = useMemo(() => categoriesLues(session?.ecrans), [session?.ecrans]);
  const entre = toutLeMur || lues.length > 0;
  const annoncer = !!lms?.annoncer;

  // **Les matières des témoignages** (0.39, 0.60 lot 3) : les entrées de leur
  // section. Le module se remonte à chaque clic : elles se gardent hors de lui,
  // sans quoi la section disparaît et revient à chaque écran.
  const [matieres, setMatieres] = useState<Matiere[]>(() => matieresLues ?? []);
  useEffect(() => {
    if (!toutLeMur || matieresLues) return;
    void apiFetch("/api/lms/temoignages", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return;
        matieresLues = ((await r.json()) as { matieres?: Matiere[] }).matieres ?? [];
        setMatieres(matieresLues);
      })
      .catch(() => undefined);
  }, [toutLeMur]);

  const [matieresDesSujets, setMatieresDesSujets] = useState<Matiere[]>(() => matieresDesSujetsLues ?? []);
  useEffect(() => {
    if (!toutLeMur || matieresDesSujetsLues) return;
    void apiFetch("/api/lms/sujets", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return;
        matieresDesSujetsLues = ((await r.json()) as { matieres?: Matiere[] }).matieres ?? [];
        setMatieresDesSujets(matieresDesSujetsLues);
      })
      .catch(() => undefined);
  }, [toutLeMur]);

  const sections = useMemo(
    () => !toutLeMur
      ? [{ id: "formulaires", titre: t("section_formulaires"), entrees: lues.map((c) => ({ href: `${HREF_MUR_FORMULAIRES}/${c}`, libelle: t(`formulaires_${c}`) })) }]
      : [
      {
        id: "infos",
        titre: t("section_infos"),
        entrees: [
          { href: HREF_MUR_ANNONCES, libelle: tLms("annonces") },
          { href: HREF_MUR_PROGRAMMES, libelle: tLms("programmes_officiels") },
          { href: HREF_MUR_PROGRAMMES_MA, libelle: tLms("programmes_marocains") },
        ],
      },
      {
        id: "blog",
        titre: t("section_blog"),
        entrees: [
          { href: HREF_MUR_ARTICLES, libelle: t("articles") },
          { href: HREF_MUR_TUTORIELS, libelle: t("tutoriels") },
        ],
      },
      // Ordre : annonces, blog, sujets, témoignages, formulaires (Sadik, 18 nov.).
      ...(matieresDesSujets.length
        ? [{ id: "sujets", titre: tLms("section_sujets"), entrees: matieresDesSujets.map((m) => ({ href: `${HREF_MUR_SUJETS}/${m.id}`, libelle: m.nom })) }]
        : []),
      ...(matieres.length
        ? [{ id: "temoignages", titre: tLms("section_temoignages"), entrees: matieres.map((m) => ({ href: `${HREF_MUR_TEMOIGNAGES}/${m.id}`, libelle: m.nom })) }]
        : []),
      {
        id: "formulaires",
        titre: t("section_formulaires"),
        entrees: CATEGORIES_DU_MUR.map((c) => ({ href: `${HREF_MUR_FORMULAIRES}/${c}`, libelle: t(`formulaires_${c}`) })),
      },
    ],
    [t, tLms, matieres, matieresDesSujets, toutLeMur, lues]
  );

  const chemin = lireLeCheminDuMur(linkSegments);
  // `/mur` seul, ou un chemin inconnu : les annonces (Sadik, 17 oct.).
  // Une fonction n'a que ses catégories : toute autre adresse du Mur mène à la première.
  const parDefaut = toutLeMur || !lues.length ? HREF_MUR_ANNONCES : `${HREF_MUR_FORMULAIRES}/${lues[0]}`;
  const demande = chemin.base || HREF_MUR_ANNONCES;
  const base = toutLeMur || (lues as string[]).includes(categorieDesFormulaires(demande) ?? "") ? demande : parDefaut;
  const matiere = matiereDesTemoignages(base);
  const matiereSujets = matiereDesSujets(base);
  const categorie = categorieDesFormulaires(base);
  const categorieConnue = categorie && (CATEGORIES_DU_MUR as readonly string[]).includes(categorie) ? categorie : null;
  const titre =
    base === HREF_MUR_ANNONCES ? tLms("annonces")
      : base === HREF_MUR_PROGRAMMES ? tLms("programmes_officiels")
      : base === HREF_MUR_PROGRAMMES_MA ? tLms("programmes_marocains")
        : base === HREF_MUR_ARTICLES ? t("articles")
          : base === HREF_MUR_TUTORIELS ? t("tutoriels")
          : matiere ? (matieres.find((m) => m.id === matiere)?.nom ?? tLms("section_temoignages"))
            : matiereSujets ? (matieresDesSujets.find((m) => m.id === matiereSujets)?.nom ?? tLms("section_sujets"))
            : categorieConnue ? t(`formulaires_${categorieConnue}`)
            : t("title");

  const rail = (
    <NavigationRail collapsed quota={quota} isPushConnected={isPushConnected} onLogout={logout} onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
  );
  const railDuTelephone = <NavigationRail orientation="horizontal" onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />;

  if (!verifie || authLoading || !isAuthenticated || (!session && (enCours || !useSisStore.getState().erreur))) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)]", isEmbedded ? "h-full" : "h-dvh")}>
      <AppTopBannerSlot />
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {!isMobile && !isEmbedded && (
          <div className="flex w-14 flex-shrink-0 flex-col bg-secondary" style={{ borderRight: "1px solid rgba(128, 128, 128, 0.3)" }}>
            {rail}
          </div>
        )}

        {entre && (
          <div
            id={idDuPanneau}
            className={cn(
              "flex flex-shrink-0 flex-col border-e border-border bg-background",
              isMobile
                ? cn("absolute inset-y-0 left-0 z-50 w-64 pt-[env(safe-area-inset-top)] transform transition-transform duration-300 ease-in-out", !panneauOuvert && "-translate-x-full")
                : cn("transition-[width] duration-200", replie ? "w-12" : "w-56")
            )}
          >
            <header className={cn("flex items-center border-b border-border", replie && !isMobile ? "justify-center px-1 py-2" : "gap-2 px-2 py-2")}>
              {!isMobile && <BoutonDeRepli repliee={replie} onBasculer={basculerLaBarre} />}
              {(!replie || isMobile) && (
                <>
                  <Megaphone className={cn("h-5 w-5 flex-shrink-0 text-primary", isMobile && "ms-1")} />
                  <h1 className="truncate text-base font-semibold">{t("title")}</h1>
                </>
              )}
            </header>
            <LmsSidebar sections={sections} cheminActif={base} onChoisir={isMobile ? () => setPanneauOuvert(false) : undefined} ariaLabel={t("title")} repliee={replie && !isMobile} />
          </div>
        )}

        {isMobile && panneauOuvert && entre && <div className="absolute inset-0 z-40 bg-black/40" onClick={() => setPanneauOuvert(false)} aria-hidden />}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {inlineApp && <InlineAppView apps={loadedApps} activeAppId={inlineApp.id} onClose={closeInlineApp} />}
          {!inlineApp && entre && <MobileHeader title={titre} sidebarId={idDuPanneau} />}
          <main className={cn("min-h-0 flex-1 overflow-y-auto", inlineApp && "hidden")}>
            {!entre ? (
              <div className="flex h-full items-center justify-center p-6 text-center">
                <div className="space-y-3">
                  <Megaphone className="mx-auto h-10 w-10 text-muted-foreground" />
                  <p className="text-sm font-medium">{tLms("sans_acces")}</p>
                </div>
              </div>
            ) : base === HREF_MUR_PROGRAMMES ? (
              <LmsProgrammes titre={titre} programmeId={chemin.id} />
            ) : base === HREF_MUR_PROGRAMMES_MA ? (
              <LmsProgrammesMarocains titre={titre} />
            ) : base === HREF_MUR_ARTICLES ? (
              <LmsBlog key="article" rubrique="article" titre={titre} articleId={chemin.id} />
            ) : base === HREF_MUR_TUTORIELS ? (
              <LmsBlog key="tutoriel" rubrique="tutoriel" titre={titre} articleId={chemin.id} />
            ) : categorieConnue ? (
              <EspaceDeFormulaires key={categorieConnue} ou={{ espace: "mur", categorie: categorieConnue }} nature="sondage" titre={titre} />
            ) : matiereSujets ? (
              <LmsSujets matiere={matiereSujets} accueil={base} sujetId={chemin.id} />
            ) : matiere ? (
              <LmsTemoignages matiere={matiere} accueil={base} entre={chemin.entre} />
            ) : (
              <LmsFlux titre={titre} annoncer={annoncer} annonceId={chemin.id} />
            )}
          </main>
        </div>
      </div>
      {isMobile && !isEmbedded && railDuTelephone}
      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
    </div>
  );
}

export { HREF_MUR };
