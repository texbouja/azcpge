"use client";

import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { ECRANS_D_ACCUEIL, ecranParDefaut } from "@/lib/accueil";
import { useSisStore } from "@/stores/sis-store";

/**
 * **La porte du socle** (chantier 0.12.1) — quand rien n'est choisi, l'accueil
 * dépend du rôle, que seul le serveur connaît : la porte lit la session et
 * mène à l'écran du rôle (`ecranParDefaut`). Une page de passage : elle ne
 * se retient pas comme dernier écran (`estUnePage`).
 *
 * Sans session, la connexion ; elle ramène ici. Session illisible : *Ma
 * fiche*, qui est à chacun.
 */
export default function Accueil() {
  const router = useRouter();

  useEffect(() => {
    let vivant = true;
    void (async () => {
      const etat = useSisStore.getState();
      if (!etat.session) await etat.charger();
      if (!vivant) return;
      const { session, erreur } = useSisStore.getState();
      const vers = session ? ECRANS_D_ACCUEIL[ecranParDefaut(session.roles)] : erreur ? ECRANS_D_ACCUEIL.fiche : "/login";
      router.replace(vers as never);
    })();
    return () => {
      vivant = false;
    };
  }, [router]);

  return (
    <div className="flex h-dvh items-center justify-center bg-background">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}
