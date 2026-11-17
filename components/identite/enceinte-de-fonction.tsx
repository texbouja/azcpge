"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/stores/auth-store";

/**
 * **L'enceinte d'un compte de fonction** (0.15.8) : sans boîte, il n'a que le
 * Mur. Toute autre adresse — le courrier à la racine, l'accueil, le SIS — l'y
 * ramène ; la connexion reste ouverte, pour qu'il puisse en changer.
 */
const OUVERTS = ["/mur", "/login", "/invitation"];

export function EnceinteDeFonction() {
  const fonction = useAuthStore((s) => s.compteDeFonction && s.isAuthenticated);
  const chemin = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!fonction) return;
    if (OUVERTS.some((o) => chemin === o || chemin.startsWith(`${o}/`))) return;
    router.replace("/mur" as never);
  }, [fonction, chemin, router]);

  return null;
}
