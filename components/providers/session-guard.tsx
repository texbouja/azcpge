"use client";

import { useEffect } from "react";
import { useAuthStore, redirectToLogin } from "@/stores/auth-store";
import { ecouterSession } from "@/lib/auth/session-channel";
import { useAccountStore } from "@/stores/account-store";
import { apiFetch } from "@/lib/browser-navigation";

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

  // **La revalidation au retour de cache.**
  //
  // Le navigateur garde une page entière — son tas mémoire compris — quand on
  // la quitte, pour la rendre instantanément au bouton Précédent. Pour un
  // webmail, ça veut dire qu'une page quittée après une déconnexion revient
  // avec son client JMAP vivant et les identifiants qu'il tient. Sur un poste
  // partagé, la personne suivante appuie sur Précédent et lit le courrier de
  // la précédente : rien dans le code ne s'y opposait.
  //
  // `pageshow` avec `persisted` est le seul signal qui distingue « la page
  // revient du cache » de « la page se monte ». On demande alors au serveur si
  // la session existe encore — lui seul le sait, le cookie étant `httpOnly` —
  // et on démonte si elle n'existe plus.
  useEffect(() => {
    const verifier = async () => {
      const etat = useAuthStore.getState();
      if (!etat.isAuthenticated && !etat.client) return;

      const compte = etat.activeAccountId
        ? useAccountStore.getState().getAccountById(etat.activeAccountId)
        : useAccountStore.getState().getActiveAccount();
      const emplacement = typeof compte?.cookieSlot === "number" ? compte.cookieSlot : 0;

      try {
        const reponse = await apiFetch(`/api/auth/session?slot=${emplacement}`, { method: "PUT" });
        if (reponse.ok) return;
      } catch {
        // Réseau injoignable : on ne déconnecte pas sur un doute. Une session
        // révoquée se reverra au prochain retour de cache, et le canal du
        // lot 3 couvre la déconnexion faite depuis cette machine.
        return;
      }

      useAuthStore.getState().oublierSession();
      redirectToLogin();
    };

    const surPageshow = (evenement: PageTransitionEvent) => {
      if (evenement.persisted) void verifier();
    };
    const surVisibilite = () => {
      if (document.visibilityState === "visible") void verifier();
    };

    window.addEventListener("pageshow", surPageshow);
    document.addEventListener("visibilitychange", surVisibilite);

    return () => {
      window.removeEventListener("pageshow", surPageshow);
      document.removeEventListener("visibilitychange", surVisibilite);
    };
  }, []);

  return null;
}
