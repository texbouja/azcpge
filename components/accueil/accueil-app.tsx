"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { MobileHeader } from "@/components/layout/mobile-header";
import { AppTopBannerSlot } from "@/components/plugins/app-top-banner-slot";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useEmailStore } from "@/stores/email-store";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from "@/stores/auth-store";
import { useSisStore } from "@/stores/sis-store";
import { useIsMobile } from "@/hooks/use-media-query";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings-store";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Bandeau, type PersonneDuBandeau } from "@/components/accueil/bandeau";
import { Fil, type CarteDuFil } from "@/components/accueil/fil";
import { collesDeLEleve, courrierNonLu, tachesDuJour } from "@/components/accueil/composer";

interface EntreeDuServeur {
  cle: string;
  genre: "publication" | "annonce";
  quand: string;
  titre: string;
  auteur: string;
  contexte: string | null;
  lien: string;
}

const parDate = (a: CarteDuFil, b: CarteDuFil) => b.quand.localeCompare(a.quand);
const avantSept = (maintenant: string) => {
  const d = new Date(`${maintenant.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return d.toISOString().slice(0, 10);
};

/**
 * **L'accueil** (chantier 0.08) — l'écran où l'on entre : le bandeau de la
 * personne, puis le fil de ce qui la concerne. Il n'appartient à aucun
 * module et ne porte pas de nom (Sadik, 2 nov.) : le logo du rail y mène, et
 * au téléphone la maison à côté de la cloche.
 *
 * La coque est celle des modules — le rail, l'en-tête au téléphone —, sans
 * barre latérale : il n'a qu'un écran.
 */
export function AccueilApp() {
  const t = useTranslations("accueil");
  const ts = useTranslations("sis");
  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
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

  const [personne, setPersonne] = useState<PersonneDuBandeau | null>(null);
  const [fil, setFil] = useState<{ aujourdhui: CarteDuFil[]; semaine: CarteDuFil[]; maintenant: string; precedente: string | null } | null>(null);
  useEffect(() => {
    if (!session) return;
    let vivant = true;
    void (async () => {
      const r = await apiFetch("/api/accueil", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      if (!r?.ok || !vivant) return;
      const lu = (await r.json()) as { personne: PersonneDuBandeau; entrees: EntreeDuServeur[]; auteurs: Record<string, string>; maintenant: string; fuseau: string };
      setPersonne(lu.personne);
      const duServeur = lu.entrees.map(
        (e): CarteDuFil => ({ cle: e.cle, genre: e.genre, quand: e.quand, titre: e.titre, details: [lu.auteurs[e.auteur] ?? e.auteur, e.contexte].filter((x): x is string => !!x), lien: e.lien })
      );
      // Les sources du SIS, par leurs routes : celles qu'on ouvre seulement.
      const jmap = useAuthStore.getState().client;
      const [taches, colles, courrier] = await Promise.all([
        session.ecrans.taches?.consulter ? tachesDuJour(ts) : Promise.resolve([]),
        session.ecrans.mes_colles?.consulter ? collesDeLEleve(t, ts, avantSept(lu.maintenant)) : Promise.resolve({ aujourdhui: [], semaine: [] }),
        jmap ? courrierNonLu(jmap, lu.fuseau, new Date()) : Promise.resolve([]),
      ]);
      if (!vivant) return;
      // La visite précédente se lit avant d'être remplacée par celle-ci.
      const reglages = useSettingsStore.getState();
      setFil({
        aujourdhui: [...taches, ...colles.aujourdhui].sort((a, b) => a.quand.localeCompare(b.quand)),
        semaine: [...duServeur, ...colles.semaine, ...courrier].sort(parDate),
        maintenant: lu.maintenant,
        precedente: reglages.derniereVisiteAccueil,
      });
      reglages.updateSetting("derniereVisiteAccueil", lu.maintenant);
    })();
    return () => {
      vivant = false;
    };
  }, [session, t, ts]);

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
            <NavigationRail collapsed quota={quota} isPushConnected={isPushConnected} onLogout={logout} onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {inlineApp && <InlineAppView apps={loadedApps} activeAppId={inlineApp.id} onClose={closeInlineApp} />}
          {!inlineApp && <MobileHeader title="" sansMenu />}
          <main className={cn("min-h-0 flex-1 overflow-y-auto", inlineApp && "hidden")}>
            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-4">
              {personne && <Bandeau personne={personne} />}
              {fil ? <Fil {...fil} /> : personne && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
            </div>
          </main>
        </div>
      </div>
      {isMobile && !isEmbedded && (
        <NavigationRail orientation="horizontal" onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
      )}
      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
    </div>
  );
}
