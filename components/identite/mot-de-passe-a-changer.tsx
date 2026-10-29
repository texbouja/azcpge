"use client";

/**
 * **Le mot de passe à changer** (chantier 0.15.7) — un compte posé à la
 * main, avec un mot de passe remis de vive voix, est mené à *Paramètres ›
 * Sécurité* à chaque écran, tant qu'il ne l'a pas changé. Le changement
 * réussi lève la marque côté serveur ; la question ne se repose plus.
 */
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/stores/auth-store";

const SECURITE = "/settings/security";

export function MotDePasseAChanger() {
  const chemin = usePathname();
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  // Une fois su « non », on ne redemande plus pendant la vie de la page.
  const libre = useRef(false);

  useEffect(() => {
    // Dans les réglages, on le laisse : il y est mené, ou il y cherche Sécurité.
    if (!isAuthenticated || libre.current || chemin.startsWith("/settings")) return;
    let vivant = true;
    void fetch("/api/identite/mot-de-passe-a-changer", { credentials: "include", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { aChanger: false }))
      .then((d: { aChanger?: boolean }) => {
        if (!vivant) return;
        if (d.aChanger) router.replace(SECURITE);
        else libre.current = true;
      })
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [chemin, isAuthenticated, router]);

  return null;
}
