"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { GraduationCap, Users, UserRound, Upload, AlertTriangle, Loader2 } from "lucide-react";
import { NavigationRail } from "@/components/layout/navigation-rail";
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

const ECRANS = [
  { id: "inscriptions", href: "/sis/inscriptions", icon: Users, vide: "inscriptions_vide" },
  { id: "fiche", href: "/sis/fiche", icon: UserRound, vide: "fiche_vide" },
  { id: "import", href: "/sis/import", icon: Upload, vide: "import_vide" }
] as const;

type EcranId = (typeof ECRANS)[number]["id"];

export interface SisAppProps {
  /** Les segments du chemin après `/sis` — le permalien de l'écran demandé. */
  linkSegments?: string[];
}

export function SisApp({ linkSegments = [] }: SisAppProps) {
  const t = useTranslations("sis");
  const { session, erreur, enCours, charger } = useSisStore();
  const sisEnabled = usePolicyStore((s) => s.isFeatureEnabled("sisEnabled"));
  const isMobile = useIsMobile();
  const isEmbedded = useIsEmbedded();
  const { isAuthenticated, checkAuth, isLoading: authLoading } = useAuthStore();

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
  // écran, et le lot 4 s'en servira pour tenir un bouton d'écriture.
  const visibles = useMemo(
    () =>
      ECRANS.filter((ecran) => Object.keys(session?.ecrans[ecran.id] ?? {}).length > 0),
    [session]
  );

  const demande = linkSegments[0] as EcranId | undefined;
  const actif = visibles.find((ecran) => ecran.id === demande) ?? visibles[0];
  const IconeEcran = actif?.icon;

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
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Rail — colonne sur bureau, barre du bas sur téléphone */}
        {!isMobile && !isEmbedded && (
          <div
            className="w-14 bg-secondary flex flex-col flex-shrink-0"
            style={{ borderRight: "1px solid rgba(128, 128, 128, 0.3)" }}
          >
            <NavigationRail collapsed />
          </div>
        )}

        <div className="flex flex-col flex-1 min-w-0 min-h-0">
          <header className="border-b border-border px-4 py-3">
            <div className="flex items-center gap-2 mb-2">
              <GraduationCap className="w-5 h-5 text-primary flex-shrink-0" />
              <h1 className="text-base font-semibold truncate">{t("title")}</h1>
            </div>
            <nav
              aria-label={t("title")}
              className="flex gap-1 overflow-x-auto -mx-1 px-1"
            >
              {visibles.map((ecran) => {
                const Icone = ecran.icon;
                return (
                  <Link
                    key={ecran.id}
                    href={ecran.href}
                    className={cn(
                      "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors",
                      ecran.id === actif.id
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <Icone className="w-4 h-4 flex-shrink-0" />
                    {t(`ecran_${ecran.id}`)}
                  </Link>
                );
              })}
            </nav>
          </header>

          <main className="flex-1 min-h-0 overflow-y-auto">
            <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">
              <IconeEcran className="w-10 h-10 text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">{t(actif.vide)}</p>
            </div>
          </main>
        </div>
      </div>

      {isMobile && !isEmbedded && <NavigationRail orientation="horizontal" />}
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
