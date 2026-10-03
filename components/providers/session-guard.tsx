"use client";

import { useEffect } from "react";
import { viderLesEtatsDuCompte } from "@/lib/identite/vider-le-navigateur";
import { useAuthStore, redirectToLogin, marquerSessionExpiree, saveRedirectAfterLogin } from "@/stores/auth-store";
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
      // **Le compte de la session a changé ailleurs** (*Voir comme*, 0.15.1) :
      // le cookie est commun aux onglets, celui-ci agirait déjà au nom de
      // l'autre en montrant le sien. Il se vide, puis se recharge.
      if (message.type === "identite") {
        viderLesEtatsDuCompte();
        window.location.reload();
        return;
      }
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
        // **L'identité du socle** (0.15) : la session vit dans Better Auth, pas
        // dans le cookie de session de Bulwark — qui n'existe plus. Le lire
        // ici renvoyait à l'écran de connexion à chaque retour au premier plan
        // (un changement d'application, l'appareil photo d'un scan), et la
        // page, démontée, perdait ce qu'elle tenait. Hors du socle, la route
        // n'existe pas (404) : on retombe sur la session de Bulwark.
        const socle = await apiFetch("/api/identite/get-session", { cache: "no-store" });
        if (socle.status !== 404) {
          if (!socle.ok) return; // un doute ne déconnecte pas
          if ((await socle.json().catch(() => null)) !== null) return;
          // **Une session « voir comme » échue** (0.15.1) : la session de qui
          // regardait est peut-être encore là, gardée. *Sortir* la lui rend ;
          // sans cela il restait sans session, et sans le menu qui y ramène.
          const rendue = await apiFetch("/api/identite/voir-comme/sortir", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })
            .then(async (r) => (r.ok ? ((await r.json()) as { rendue?: boolean }).rendue === true : false))
            .catch(() => false);
          if (rendue) {
            viderLesEtatsDuCompte();
            window.location.reload();
            return;
          }
          // La session était là et ne l'est plus : l'inactivité l'a fermée (0.15.1).
          marquerSessionExpiree();
          useAuthStore.getState().oublierSession();
          saveRedirectAfterLogin();
          redirectToLogin();
          return;
        }

        const reponse = await apiFetch(`/api/auth/session?slot=${emplacement}`, { method: "PUT" });
        if (reponse.ok) return;

        // Une expiration se dit ; une session absente se tait. Le serveur
        // seul fait la différence, et il la nomme.
        try {
          const corps = (await reponse.clone().json()) as { reason?: unknown };
          if (corps?.reason === "idle") marquerSessionExpiree();
        } catch {
          /* corps illisible : on repart sans message, ce qui est correct */
        }
      } catch {
        // Réseau injoignable : on ne déconnecte pas sur un doute. Une session
        // révoquée se reverra au prochain retour de cache, et le canal du
        // lot 3 couvre la déconnexion faite depuis cette machine.
        return;
      }

      useAuthStore.getState().oublierSession();
      // La page où l'on était — celle qu'une notification venait d'ouvrir
      // (0.04.3) — est celle où l'on revient après la connexion.
      saveRedirectAfterLogin();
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

  // **Le battement d'activité.**
  //
  // L'expiration ne vaut que ce que vaut le signal qui la nourrit, et le socle
  // en voit peu : le navigateur parle JMAP directement au serveur de courrier,
  // si bien que lire son courrier pendant quarante minutes ne touche pas cette
  // application. Sans battement, l'expiration déconnecterait des gens en train
  // de travailler.
  //
  // Il part sur un **geste réel** — pointeur, clavier, défilement — jamais sur
  // une minuterie seule : un onglet laissé ouvert doit expirer, c'est tout
  // l'objet de la mesure. Et il est espacé, parce qu'il réécrit un cookie
  // chiffré.
  useEffect(() => {
    const PAS_MS = 5 * 60 * 1000;
    let dernier = 0;

    const battre = () => {
      const maintenant = Date.now();
      if (maintenant - dernier < PAS_MS) return;
      if (document.visibilityState !== "visible") return;

      const etat = useAuthStore.getState();
      if (!etat.isAuthenticated) return;

      dernier = maintenant;

      const compte = etat.activeAccountId
        ? useAccountStore.getState().getAccountById(etat.activeAccountId)
        : useAccountStore.getState().getActiveAccount();
      const emplacement = typeof compte?.cookieSlot === "number" ? compte.cookieSlot : 0;

      // Un battement qui échoue ne déconnecte pas : c'est la revalidation et
      // les routes qui tranchent, lui ne fait que témoigner. Le socle d'abord
      // (0.15.1) : il repousse l'échéance d'inactivité du poste partagé ; hors
      // du socle, la route n'existe pas (404) et l'on frappe celle de Bulwark.
      void apiFetch("/api/identite/activite", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })
        .then((r) => (r.status === 404 ? apiFetch(`/api/auth/session/activity?slot=${emplacement}`, { method: "POST" }) : r))
        .catch(() => {});
    };

    const options = { passive: true } as const;
    window.addEventListener("pointerdown", battre, options);
    window.addEventListener("keydown", battre, options);
    window.addEventListener("scroll", battre, options);

    return () => {
      window.removeEventListener("pointerdown", battre);
      window.removeEventListener("keydown", battre);
      window.removeEventListener("scroll", battre);
    };
  }, []);

  return null;
}
