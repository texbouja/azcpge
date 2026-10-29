"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { NavigationRail } from "@/components/layout/navigation-rail";
import { SidebarAppsModal } from "@/components/layout/sidebar-apps-modal";
import { InlineAppView } from "@/components/layout/inline-app-view";
import { useSidebarApps } from "@/hooks/use-sidebar-apps";
import { useEmailStore } from "@/stores/email-store";
import { useAuthStore, redirectToLogin, saveRedirectAfterLogin } from "@/stores/auth-store";
import { useThemeStore } from "@/stores/theme-store";
import { useConfig } from "@/hooks/use-config";
import { useIsMobile } from "@/hooks/use-media-query";
import { useIsEmbedded } from "@/hooks/use-is-embedded";
import { cn } from "@/lib/utils";

/**
 * **Les discussions** (chantier 0.95) — Element, encadré. Le socle lui dit
 * son thème, clair ou sombre, au chargement et à chaque changement : le
 * module `azcpge` d'Element l'applique (exploitation/matrix/element).
 */
export function DiscussionsApp() {
  const t = useTranslations("sidebar");
  const { discussionsUrl, isLoading } = useConfig();
  const { showAppsModal, inlineApp, loadedApps, handleManageApps, handleInlineApp, closeInlineApp, closeAppsModal } = useSidebarApps();
  const { isAuthenticated, checkAuth, isLoading: authLoading, logout, client } = useAuthStore();
  const { quota, isPushConnected, fetchQuota } = useEmailStore();
  const theme = useThemeStore((s) => s.resolvedTheme);
  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
  const cadre = useRef<HTMLIFrameElement>(null);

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

  const direLeTheme = useCallback(() => {
    if (!discussionsUrl) return;
    cadre.current?.contentWindow?.postMessage({ azcpge: "theme", theme }, new URL(discussionsUrl).origin);
  }, [discussionsUrl, theme]);
  useEffect(direLeTheme, [direLeTheme]);
  // Element prévient quand son module écoute (`azcpge: "pret"`) : le thème part alors.
  useEffect(() => {
    if (!discussionsUrl) return;
    const origine = new URL(discussionsUrl).origin;
    const ecouter = (e: MessageEvent) => {
      if (e.origin === origine && e.data?.azcpge === "pret") direLeTheme();
    };
    window.addEventListener("message", ecouter);
    return () => window.removeEventListener("message", ecouter);
  }, [discussionsUrl, direLeTheme]);

  const rail = (
    <NavigationRail collapsed quota={quota} isPushConnected={isPushConnected} onLogout={logout} onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />
  );
  const railDuTelephone = <NavigationRail orientation="horizontal" onManageApps={handleManageApps} onInlineApp={handleInlineApp} onCloseInlineApp={closeInlineApp} activeAppId={inlineApp?.id ?? null} />;

  if (!verifie || authLoading || !isAuthenticated || isLoading) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col overflow-hidden bg-background pt-[env(safe-area-inset-top)]", isEmbedded ? "h-full" : "h-dvh")}>
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {!isMobile && !isEmbedded && (
          <div className="flex w-14 flex-shrink-0 flex-col bg-secondary" style={{ borderRight: "1px solid rgba(128, 128, 128, 0.3)" }}>
            {rail}
          </div>
        )}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {inlineApp && <InlineAppView apps={loadedApps} activeAppId={inlineApp.id} onClose={closeInlineApp} />}
          <main className={cn("min-h-0 flex-1", inlineApp && "hidden")}>
            {discussionsUrl && (
              <iframe ref={cadre} src={discussionsUrl} title={t("discussions")} onLoad={direLeTheme} className="h-full w-full border-0" allow="clipboard-read; clipboard-write; fullscreen" />
            )}
          </main>
        </div>
      </div>
      {isMobile && !isEmbedded && railDuTelephone}
      <SidebarAppsModal isOpen={showAppsModal} onClose={closeAppsModal} />
    </div>
  );
}
