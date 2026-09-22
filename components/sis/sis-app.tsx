"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useTranslations } from "next-intl";
import { GraduationCap, AlertTriangle, Loader2 } from "lucide-react";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { MobileHeader } from "@/components/layout/mobile-header";
import { useUIStore } from "@/stores/ui-store";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useEmailStore } from "@/stores/email-store";
import { SisSidebar } from "@/components/sis/sis-sidebar";
import { ECRANS, THEMES, ecranDeClasse, type EcranSis, type ClasseSis } from "@/components/sis/nomenclature";
import { Grille } from "@/components/sis/grille";
import { Classes } from "@/components/sis/classes";
import { EmploiDuTemps } from "@/components/sis/emploi-du-temps";
import { Agenda } from "@/components/sis/agenda";
import { Absences } from "@/components/sis/absences";
import { Devoirs } from "@/components/sis/devoirs";
import { Moyennes } from "@/components/sis/moyennes";
import { Appreciations } from "@/components/sis/appreciations";
import { Baremes } from "@/components/sis/baremes";
import { Conseils } from "@/components/sis/conseils";
import { MaFiche } from "@/components/sis/ma-fiche";
import { Import } from "@/components/sis/import";
import { AppTopBannerSlot } from "@/components/plugins/app-top-banner-slot";
import { useSisStore } from "@/stores/sis-store";
import { usePolicyStore } from "@/stores/policy-store";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from "@/stores/auth-store";
import { useIsMobile } from "@/hooks/use-media-query";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { cn } from "@/lib/utils";

/**
 * Le module SIS — squelette du périmètre 0.02 : les écrans **Inscriptions**,
 * **Ma fiche** et **Import**, chacun vide, chacun déjà gated par le RBAC
 * d'écran (l'absence d'écran dans la session vaut refus). Les permaliens
 * suivent le modèle du calendrier : `/sis`, `/sis/inscriptions`,
 * `/sis/fiche`, `/sis/import` — l'écran demandé doit être permis, sinon le
 * module retombe sur le premier qui l'est.
 */

export interface SisAppProps {
  /** Les segments du chemin après `/sis` — le permalien de l'écran demandé. */
  linkSegments?: string[];
}

export function SisApp({ linkSegments = [] }: SisAppProps) {
  const t = useTranslations("sis");
  const { session, erreur, enCours, charger } = useSisStore();
  const sisEnabled = usePolicyStore((s) => s.isFeatureEnabled("sisEnabled"));
  const isMobile = useIsMobile();
  /**
   * **Le tiroir prend son état là où le courrier prend le sien.** Le SIS en
   * tenait un second, local : deux états pour un même tiroir finissent par
   * diverger, et la barre du haut qu'on adopte lit celui-ci.
   */
  const panneauOuvert = useUIStore((s) => s.sidebarOpen);
  const setPanneauOuvert = useUIStore((s) => s.setSidebarOpen);
  // Le bouton sandwich l'annonce par `aria-controls` : sans cet identifiant,
  // il dit qu'il commande quelque chose sans dire quoi.
  const idDuPanneau = "sis-panneau";
  // Les entrées de classe viennent de la base : ouvrir une classe au centre
  // la fait apparaître dans la barre sans qu'on redéploie.
  const [classesSis, setClassesSis] = useState<ClasseSis[]>([]);

  // **Le contrat du rail, en entier.** Un module qui monte `NavigationRail`
  // sans lui n'a ni le « + » des applications, ni l'ouverture d'une
  // application en place — et le manque ne se voit qu'à l'usage, module par
  // module. Les modules de Bulwark le tiennent tous ; `sis` le tient aussi,
  // parce qu'un module maison qui s'en dispense se signale comme pièce
  // rapportée, et parce que la prochaine capacité du rail lui manquerait
  // pareillement.
  const {
    showAppsModal,
    inlineApp,
    loadedApps,
    handleManageApps,
    handleInlineApp,
    closeInlineApp,
    closeAppsModal,
  } = useSidebarApps();
  const isEmbedded = useIsEmbedded();
  const { isAuthenticated, checkAuth, isLoading: authLoading, logout } = useAuthStore();
  // Le pied du rail montre le quota et l'état de la notification push : les
  // taire dans `sis` ferait clignoter l'un des deux en changeant de module,
  // ce qui se remarque plus qu'on ne le croit.
  const { quota, isPushConnected } = useEmailStore();

  // Garde d'authentification, modèle des autres modules : une vérification
  // au montage, puis la redirection vers la connexion — jamais un état
  // intermédiaire qui clignote à chaque navigation.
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

  useEffect(() => {
    charger();
  }, [charger]);

  // Un écran se montre dès qu'une de ses actions est permise. La carte porte
  // le détail (écran → action → accès) : le module s'en sert pour ouvrir un
  // écran, et le garde d'écriture s'en sert pour tenir un bouton.
  const permis = useCallback(
    (id: string) => Object.keys(session?.ecrans[id] ?? {}).length > 0,
    [session]
  );

  /** Le droit d'un écran — son identifiant, sauf s'il en désigne un autre. */
  /**
   * Un écran s'ouvre sur son droit — et sur une **action** précise quand
   * toutes ne se valent pas : la saisie n'est pas la consultation.
   */
  const ouvert = useCallback(
    (ecran: EcranSis) => {
      const actions = session?.ecrans[ecran.droit ?? ecran.id];
      if (!actions) return false;

      return ecran.action ? !!actions[ecran.action] : Object.keys(actions).length > 0;
    },
    [session]
  );

  const visibles = useMemo(() => ECRANS.filter(ouvert), [ouvert]);

  // Un thème dont aucun écran n'est permis ne se rend pas : une section vide
  // annoncerait une porte qui n'existe pas.
  const themes = useMemo(() => {
    const fixes = THEMES.map((theme) => ({ ...theme, ecrans: theme.ecrans.filter(ouvert) })).filter(
      (theme) => theme.ecrans.length > 0
    );

    if (classesSis.length === 0 || !permis("inscriptions")) return fixes;

    // Le thème des classes se glisse après l'annuaire (Inscriptions, en tête
    // depuis le 22 sept. 2026) : c'est là qu'on va le plus souvent, une fois
    // la rentrée faite.
    const classes = {
      id: "classes",
      ecrans: classesSis.map((c) => ({ ...ecranDeClasse(c), libelle: c.nom, badge: c.effectif })),
    };

    return [fixes[0], classes, ...fixes.slice(1)].filter(Boolean);
  }, [permis, ouvert, classesSis]);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const reponse = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
        if (!reponse.ok || !vivant) return;
        const corps = (await reponse.json()) as { classes?: ClasseSis[] };
        setClassesSis(corps.classes ?? []);
      } catch {
        // Sans classes, la barre garde ses entrées fixes : l'annuaire se
        // consulte encore, au complet.
      }
    })();

    return () => {
      vivant = false;
    };
  }, []);

  const demande = linkSegments[0];
  // Le second segment dit **ce qu'on regarde** — une classe, les candidats,
  // les enseignants. Ce n'est pas un écran : les droits restent ceux de
  // l'écran demandé.
  const portee = linkSegments[1] ?? "";
  const classeRegardee = classesSis.find((c) => c.id === portee);
  const actif = visibles.find((ecran) => ecran.id === demande) ?? visibles[0];
  const IconeEcran = actif?.icone;

  // Le titre de ce qu'on regarde — la grille et l'en-tête du téléphone le
  // portent tous deux, sans quoi l'un annonce « Inscriptions » quand l'autre
  // montre les enseignants.
  const titreDeLaPortee = classeRegardee
    ? classeRegardee.nom
    : portee === "candidats"
      ? t("groupe_candidats")
      : portee === "enseignants"
        ? t("groupe_enseignants")
        : portee === "administration"
          ? t("groupe_administration")
          : t("groupe_eleves");

  if (!sisEnabled) {
    return (
      <PleinEcran>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t("desactive")}</p>
      </PleinEcran>
    );
  }

  if (!verifie || authLoading || !isAuthenticated) {
    return (
      <PleinEcran>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
      </PleinEcran>
    );
  }

  if (erreur) {
    return (
      <PleinEcran>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t("indisponible")}</p>
      </PleinEcran>
    );
  }

  if (!session || enCours) {
    return (
      <PleinEcran>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{t("chargement")}</p>
      </PleinEcran>
    );
  }

  if (!actif) {
    // Aucun écran permis : le compte ne porte aucun rôle maison, ou aucun
    // dont le RBAC d'écran parle. Le refus se dit, il ne se devine pas.
    return (
      <PleinEcran>
        <GraduationCap className="w-10 h-10 text-muted-foreground mx-auto" />
        <p className="text-sm font-medium">{t("sans_acces")}</p>
      </PleinEcran>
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
        {/* Rail des applications — colonne sur bureau, barre du bas sur téléphone */}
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

        {/* Barre latérale des écrans — le code visuel de Mail et Contacts :
            en flux sur bureau, en panneau glissant sur écran étroit. */}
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
              : "w-56"
          )}
        >
          <header className="border-b border-border px-3 py-3 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-primary flex-shrink-0" />
            <h1 className="text-base font-semibold truncate">{t("title")}</h1>
          </header>
          <SisSidebar
            themes={themes}
            cheminActif={`/sis/${linkSegments.join("/")}`}
            onChoisir={isMobile ? () => setPanneauOuvert(false) : undefined}
          />
        </div>

        {isMobile && panneauOuvert && (
          <div
            className="absolute inset-0 z-40 bg-black/40"
            onClick={() => setPanneauOuvert(false)}
            aria-hidden
          />
        )}

        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          {inlineApp && (
            <InlineAppView apps={loadedApps} activeAppId={inlineApp.id} onClose={closeInlineApp} />
          )}

          {/* **La barre du courrier, telle quelle** — même sandwich, même
              menu utilisateur, mêmes gestes. Une seule différence : là où le
              courrier met un champ de recherche, le SIS met le nom de l'écran
              regardé. Il n'a pas de recherche globale, et une barre qui promet
              ce qui n'existe pas vaut moins qu'une barre sobre. */}
          {!inlineApp && (
            <MobileHeader
              title={actif.id === "inscriptions" || actif.id === "classes" ? titreDeLaPortee : t(`ecran_${actif.id}`)}
              sidebarId={idDuPanneau}
            />
          )}

          <main className={cn("flex-1 min-h-0 overflow-y-auto", inlineApp && "hidden")}>
            {actif.id === "inscriptions" ? (
              <Grille
                portee={portee}
                titre={titreDeLaPortee}
                statutImplicite={portee === "enseignants" ? "enseignant" : undefined}
                classeImplicite={classeRegardee?.id ?? null}
              />
            ) : actif.id === "classes" ? (
              <Classes classeId={classeRegardee?.id ?? null} />
            ) : actif.id === "edt" ? (
              // Sans portée, « mes séances » ; avec, celles d'une classe.
              <EmploiDuTemps
                classeId={classeRegardee?.id ?? null}
                titre={classeRegardee ? classeRegardee.nom : t("ecran_edt")}
              />
            ) : actif.id === "agenda" ? (
              <Agenda />
            ) : actif.id === "absences" ? (
              // L'appel n'est plus un écran : il s'ouvre en fenêtre depuis
              // celui-ci, sur la séance que le professeur choisit.
              <Absences />
            ) : actif.id === "saisie" ? (
              // Rien ne s'y crée : un devoir naît dans l'agenda, et cet écran
              // le lit pour le faire noter.
              <Devoirs />
            ) : actif.id === "moyennes" ? (
              <Moyennes />
            ) : actif.id === "conseils" ? (
              // Il naît dans l'agenda ; sa sélection de classes est le
              // périmètre du rang (règle 15).
              <Conseils />
            ) : actif.id === "baremes" ? (
              // Il ne décide de rien : on y relève, le conseil y puise.
              <Baremes />
            ) : actif.id === "appreciations" ? (
              // La plume du professeur (règle 24) : il perd celle des notes,
              // il garde celle du commentaire.
              <Appreciations />
            ) : actif.id === "fiche" ? (
              <MaFiche />
            ) : actif.id === "import" ? (
              <Import />
            ) : (
              <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">
                <IconeEcran className="w-10 h-10 text-muted-foreground mx-auto" />
                <p className="text-sm text-muted-foreground">{t(actif.vide)}</p>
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
