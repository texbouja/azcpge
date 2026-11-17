import { notFound } from "next/navigation";
import { IntlProvider } from "@/components/providers/intl-provider";
import { ReglagesRefuses } from "@/components/providers/reglages-refuses";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { CalendarAlertProvider } from "@/components/providers/calendar-alert-provider";
import { EmbeddedBridgeProvider } from "@/components/providers/embedded-bridge-provider";
import { RateLimitToastProvider } from "@/components/providers/rate-limit-toast-provider";
import { TourProvider } from "@/components/tour/tour-provider";
import { ProtocolLaunchHandlerProvider } from "@/components/protocol/protocol-launch-handler-provider";
import { ProInterfaceRedirect } from "@/components/pro/pro-interface-redirect";
import { ImpersonationReconciler } from "@/components/impersonation/impersonation-reconciler";
import { BandeauVoirComme } from "@/components/identite/voir-comme";
import { PluginDialogHost } from "@/components/plugins/plugin-dialog-host";
import { PluginConsentDialog } from "@/components/plugins/plugin-consent-dialog";
import { PluginOAuthCallbackListener } from "@/components/providers/plugin-oauth-callback-listener";
import { SessionGuard } from "@/components/providers/session-guard";
import { MemoireDuRetour } from "@/components/layout/memoire-du-retour";
import { CompteurDAudimat } from "@/components/layout/compteur-d-audimat";
import { PorteDEntree } from "@/components/layout/porte-d-entree";
import { EnceinteDeFonction } from "@/components/identite/enceinte-de-fonction";
import { MotDePasseAChanger } from "@/components/identite/mot-de-passe-a-changer";
import { PWAInstallPrompt } from "@/components/pwa-install-prompt";
import { PushNotificationPrompt } from "@/components/push-notification-prompt";
import { locales } from "@/i18n/routing";

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!(locales as readonly string[]).includes(locale)) notFound();

  let messages;
  try {
    messages = (await import(`@/locales/${locale}/common.json`)).default;
  } catch {
    notFound();
  }

  return (
    <IntlProvider locale={locale} messages={messages}>
      <ThemeProvider>
        <CalendarAlertProvider>
          <RateLimitToastProvider>
            <EmbeddedBridgeProvider>
              <TourProvider>
                <ProtocolLaunchHandlerProvider>
                  <SessionGuard />
                  <ReglagesRefuses />
                  <MemoireDuRetour />
                  <CompteurDAudimat />
                  <PorteDEntree />
                  <EnceinteDeFonction />
                  <MotDePasseAChanger />
                  <ProInterfaceRedirect />
                  <ImpersonationReconciler />
                  <BandeauVoirComme />
                  {children}
                  <PluginDialogHost />
                  <PluginConsentDialog />
                  <PluginOAuthCallbackListener />
                  <PWAInstallPrompt />
                  <PushNotificationPrompt />
                </ProtocolLaunchHandlerProvider>
              </TourProvider>
            </EmbeddedBridgeProvider>
          </RateLimitToastProvider>
        </CalendarAlertProvider>
      </ThemeProvider>
    </IntlProvider>
  );
}
