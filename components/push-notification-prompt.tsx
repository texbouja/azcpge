"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, Check, Loader2, X } from "lucide-react";
import { useAuthStore } from "@/stores/auth-store";
import { usePolicyStore } from "@/stores/policy-store";
import { useSettingsStore } from "@/stores/settings-store";
import {
  enableWebPush,
  isWebPushEnabled,
  isWebPushSupported,
  resyncWebPush,
  webPushFailureCode,
  type WebPushStep,
} from "@/lib/web-push";
import { resolveActiveRelayUrl } from "@/lib/push-relays";
import {
  isPWAInstallPromptVisible,
  PWA_INSTALL_PROMPT_VISIBILITY_EVENT,
} from "@/components/pwa-install-prompt";

const DISMISSED_KEY_PREFIX = "bulwark.push.onboarding.dismissed.v1.";
export const PUSH_NOTIFICATION_PROMPT_DELAY_MS = 1_000;

function dismissedKey(accountId: string): string {
  return `${DISMISSED_KEY_PREFIX}${accountId}`;
}

function isExcludedPath(pathname: string): boolean {
  return /(^|\/)settings(?:\/|$)/.test(pathname)
    || /(^|\/)setup(?:\/|$)/.test(pathname)
    || /(^|\/)login(?:\/|$)/.test(pathname);
}

// "Not now" holds for a week (azcpge 0.04.3): kept in memory only, it was lost
// whenever the page structure remounted, and the prompt came back on every
// screen. Refusing in the browser's own dialog counts as "not now" too.
const POSTPONED_KEY_PREFIX = "bulwark.push.onboarding.postponed.v1.";
export const PUSH_NOTIFICATION_PROMPT_POSTPONE_MS = 7 * 24 * 60 * 60 * 1000;

function wasPostponed(accountId: string): boolean {
  try {
    const at = Number(localStorage.getItem(`${POSTPONED_KEY_PREFIX}${accountId}`));
    return Number.isFinite(at) && at > 0 && Date.now() - at < PUSH_NOTIFICATION_PROMPT_POSTPONE_MS;
  } catch {
    return false;
  }
}

function postpone(accountId: string): void {
  try {
    localStorage.setItem(`${POSTPONED_KEY_PREFIX}${accountId}`, String(Date.now()));
  } catch {
    // Storage may be unavailable; the session dismissal still applies.
  }
}

function wasDismissed(accountId: string): boolean {
  try {
    return localStorage.getItem(dismissedKey(accountId)) === "1";
  } catch {
    return false;
  }
}

function dismissPermanently(accountId: string): void {
  try {
    localStorage.setItem(dismissedKey(accountId), "1");
  } catch {
    // Storage may be unavailable in hardened/private browser contexts. The
    // prompt still closes for the current session.
  }
}

export function PushNotificationPrompt() {
  const pathname = usePathname();
  const tPush = useTranslations("settings.notifications.push");
  const tInstall = useTranslations("pwa_install");

  const client = useAuthStore((state) => state.client);
  const username = useAuthStore((state) => state.username);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isDemoMode = useAuthStore((state) => state.isDemoMode);
  const emailNotificationsEnabled = useSettingsStore(
    (state) => state.emailNotificationsEnabled,
  );
  const policyLoaded = usePolicyStore((state) => state.loaded);
  const policy = usePolicyStore((state) => state.policy);
  const userPushRelayUrl = useSettingsStore((state) => state.pushRelayUrl);

  const [showPrompt, setShowPrompt] = useState(false);
  const [isEnabling, setIsEnabling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // What enabling waits on, and its outcome: the user sees both (0.04.3).
  const [step, setStep] = useState<WebPushStep | null>(null);
  const [enabled, setEnabled] = useState(false);
  // Session-only dismissal is per account: dismissing on one account must not
  // re-offer the prompt on an account dismissed earlier in the same session.
  const [sessionDismissedAccountIds, setSessionDismissedAccountIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [pwaPromptVisible, setPwaPromptVisible] = useState(
    isPWAInstallPromptVisible,
  );

  const accountId = client?.getAccountId() ?? null;
  const relayBaseUrl = resolveActiveRelayUrl(policy, userPushRelayUrl);

  const dismissForSession = useCallback((id: string) => {
    setSessionDismissedAccountIds((previous) => {
      if (previous.has(id)) return previous;
      const next = new Set(previous);
      next.add(id);
      return next;
    });
  }, []);

  // A layout effect subscribes before the browser can paint, so a visibility
  // event dispatched by the PWA prompt during the same commit is not missed.
  useLayoutEffect(() => {
    const handlePwaPromptVisibility = (event: Event) => {
      const visible = (event as CustomEvent<{ visible?: boolean }>).detail?.visible;
      setPwaPromptVisible(visible === true);
    };

    window.addEventListener(
      PWA_INSTALL_PROMPT_VISIBILITY_EVENT,
      handlePwaPromptVisibility,
    );
    setPwaPromptVisible(isPWAInstallPromptVisible());
    return () => {
      window.removeEventListener(
        PWA_INSTALL_PROMPT_VISIBILITY_EVENT,
        handlePwaPromptVisibility,
      );
    };
  }, []);

  // Accounts that already have push on get their registration touched up in
  // the background at most once a day: expiry refreshed and the server-side
  // delivery filter installed or repaired (older registrations predate it and
  // would keep waking the device for spam). Deliberately independent of the
  // prompt gating below - dismissing the onboarding prompt must not leave a
  // live registration stale.
  useEffect(() => {
    if (!policyLoaded || !isAuthenticated || !client || !accountId || isDemoMode) return;
    const resync = () => {
      void resyncWebPush({
        client,
        relayBaseUrl,
        accountLabel: username ?? undefined,
      });
    };
    resync();
    // A long-open tab comes back to the foreground: renew the subscription
    // before the server's 7-day expiry (resyncWebPush runs at most daily).
    const onVisible = () => { if (document.visibilityState === 'visible') resync(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [accountId, client, isAuthenticated, isDemoMode, policyLoaded, relayBaseUrl, username]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    if (
      !policyLoaded
      || !isAuthenticated
      || !client
      || !accountId
      || isDemoMode
      || !emailNotificationsEnabled
      || showPrompt
      || isExcludedPath(pathname)
      || sessionDismissedAccountIds.has(accountId)
      || pwaPromptVisible
      || wasDismissed(accountId)
      || wasPostponed(accountId)
      || !isWebPushSupported()
      || Notification.permission === "denied"
    ) {
      return;
    }

    timer = setTimeout(() => {
      void isWebPushEnabled(accountId)
        .then((enabled) => {
          if (!cancelled && !enabled) setShowPrompt(true);
        })
        .catch(() => {
          // Failure to inspect the browser subscription should not trigger an
          // onboarding prompt whose current state we cannot determine.
        });
    }, PUSH_NOTIFICATION_PROMPT_DELAY_MS);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [
    accountId,
    client,
    emailNotificationsEnabled,
    isAuthenticated,
    isDemoMode,
    pathname,
    policyLoaded,
    showPrompt,
    pwaPromptVisible,
    sessionDismissedAccountIds,
  ]);

  const handleEnable = async () => {
    if (!client) return;
    setIsEnabling(true);
    setError(null);
    try {
      await enableWebPush({
        client,
        relayBaseUrl,
        accountLabel: username ?? undefined,
        onStep: setStep,
        testNotification: { title: tPush("essai_titre"), body: tPush("essai_corps") },
      });
      setEnabled(true);
      setTimeout(() => setShowPrompt(false), 2500);
    } catch (err) {
      const code = webPushFailureCode(err);
      setError(tPush(`echec_${code}`));
      // Refusing in the browser's own dialog is an answer: it counts as "not
      // now", and the prompt leaves once the reason has been read.
      if ((code === "permission_refused" || code === "permission_blocked") && accountId) {
        postpone(accountId);
        dismissForSession(accountId);
        setTimeout(() => setShowPrompt(false), 4000);
      }
    } finally {
      setIsEnabling(false);
      setStep(null);
    }
  };

  const handleDismiss = () => {
    if (accountId) {
      postpone(accountId);
      dismissForSession(accountId);
    }
    setShowPrompt(false);
  };

  const handleDismissForever = () => {
    if (accountId) {
      dismissPermanently(accountId);
      dismissForSession(accountId);
    }
    setShowPrompt(false);
  };

  // A screen change neither hides nor re-shows the prompt; the excluded
  // screens (settings, login, setup) only keep it out of the way.
  if (!showPrompt || isExcludedPath(pathname)) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 bg-white dark:bg-neutral-900 rounded-lg shadow-lg border border-neutral-200 dark:border-neutral-800 p-4 max-w-sm animate-in slide-in-from-bottom-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-start gap-3">
          <Bell className="w-5 h-5 mt-0.5 text-blue-600 dark:text-blue-400 shrink-0" />
          <div>
            <h3 className="font-semibold text-sm text-neutral-900 dark:text-white">
              {tPush("title")}
            </h3>
            <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
              {tPush("description")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          disabled={isEnabling}
          className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors disabled:opacity-50"
          aria-label={tPush("dismiss_aria")}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      {enabled ? (
        <p className="flex items-center gap-2 text-sm font-medium text-green-700 dark:text-green-400" role="status">
          <Check className="w-4 h-4" />
          {tPush("active_ici")}
        </p>
      ) : (
      <div className="flex flex-col gap-2">
        {error ? (
          <p className="text-xs text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleDismiss}
            disabled={isEnabling}
            className="flex-1 px-3 py-2 text-sm font-medium text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 rounded hover:bg-neutral-200 dark:hover:bg-neutral-700 transition-colors disabled:opacity-50"
          >
            {tInstall("not_now")}
          </button>
          <button
            type="button"
            onClick={() => void handleEnable()}
            disabled={isEnabling}
            className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium text-white bg-blue-600 rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            {isEnabling ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {isEnabling && step ? tPush(`etape_${step}`) : tPush("enable")}
          </button>
        </div>
        <button
          type="button"
          onClick={handleDismissForever}
          disabled={isEnabling}
          className="w-full text-xs text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300 transition-colors text-center disabled:opacity-50"
        >
          {tInstall("dont_remind")}
        </button>
      </div>
      )}
    </div>
  );
}
