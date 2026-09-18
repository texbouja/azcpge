"use client";

import { useEffect } from "react";
import { useAuthStore, redirectToLogin } from "@/stores/auth-store";
import { ecouterSession } from "@/lib/auth/session-channel";

/**
 * **Le garde de session — l'oreille de cet onglet.**
 *
 * Il écoute les déconnexions venues des autres onglets et applique la
 * consigne ici : démonter les clients, oublier l'état, partir à l'écran de
 * connexion. Sans lui, se déconnecter d'un onglet laisse les autres tourner
 * avec leur client JMAP vivant — le cookie disparu ne les concerne pas,
 * puisqu'ils parlent directement au serveur de courrier.
 *
 * Il ne diffuse rien : l'émission appartient à `logout()`, qui sait ce qu'il
 * vient de faire. Un onglet qui est déjà sur l'écran de connexion ne bouge
 * pas — le rediriger le ferait clignoter pour rien.
 */
export function SessionGuard() {
  useEffect(() => {
    return ecouterSession((message) => {
      const etat = useAuthStore.getState();

      if (message.scope === "account" && message.accountId) {
        // Un compte retiré ailleurs : il ne concerne cet onglet que s'il y
        // était actif. Les autres comptes de l'onglet continuent.
        if (etat.activeAccountId !== message.accountId) return;
      }

      if (!etat.isAuthenticated && !etat.client) return;

      // `oublierSession` démonte sans rien rediffuser : la consigne vient
      // d'ailleurs, la relayer ferait tourner les onglets en rond.
      useAuthStore.getState().oublierSession();
      redirectToLogin();
    });
  }, []);

  return null;
}
