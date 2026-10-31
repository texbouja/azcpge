"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * **Chaque écran ouvert se compte** (chantier 0.80, lot 3) : le socle le
 * poste à sa propre route, qui le transmet à l'audimat. Aucun script tiers :
 * un bloqueur qui couperait la mesure fausserait les chiffres.
 *
 * `keepalive` : un écran quitté pendant l'envoi se compte quand même. Un
 * échec ne se dit pas : compter n'est pas le travail de l'usager.
 */
export function CompteurDAudimat() {
  const chemin = usePathname();
  const precedent = useRef<string | null>(null);

  useEffect(() => {
    const corps = {
      chemin: window.location.pathname,
      precedent: precedent.current,
      ecran: `${window.screen.width}x${window.screen.height}`,
      langue: navigator.language,
      // Arrivé par un avis — une notification, un courrier (0.04.8) : seule part de la requête qui se compte.
      avis: new URLSearchParams(window.location.search).get("depuis") === "avis",
    };
    precedent.current = window.location.pathname;
    fetch("/api/audimat/vue", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corps),
      keepalive: true,
    }).catch(() => {});
  }, [chemin]);

  return null;
}
