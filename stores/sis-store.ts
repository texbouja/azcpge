/**
 * La session SIS du compte courant, côté client.
 *
 * Une seule requête par chargement de page : le rail en a besoin pour savoir
 * si l'item `sis` se montre, le module pour savoir quels écrans ouvrir, et
 * les deux se montent en même temps. La réponse vient de
 * `GET /api/sis/session`, résolue côté serveur avec les credentials chiffrés
 * du compte — ce que le navigateur reçoit n'est qu'un avis d'affichage,
 * jamais une preuve : les routes d'écriture reverrifient seules (lot 4).
 */
import { create } from 'zustand';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';

export type AccesEcran = 'lecture' | 'ecriture';

/**
 * Écran → action → accès, la forme rendue par `GET /api/sis/session`. Le
 * navigateur garde les actions telles quelles : il s'en sert pour montrer ou
 * cacher un bouton, jamais pour autoriser — les routes d'écriture revérifient
 * seules (lot 4).
 */
export type EcransAutorises = Record<string, Record<string, AccesEcran>>;

export interface SessionSis {
  roles: string[];
  ecrans: EcransAutorises;
}

interface SisState {
  session: SessionSis | null;
  /** `indisponible` — la résolution a échoué ; rien ne s'affiche, refus par défaut. */
  erreur: string | null;
  enCours: boolean;
  charger: () => Promise<void>;
}

/** Le garde « une seule fois » — le rail et le module se montent ensemble. */
let lance: Promise<void> | null = null;

export const useSisStore = create<SisState>()((set) => ({
  session: null,
  erreur: null,
  enCours: false,

  charger: () => {
    if (lance) return lance;

    set({ enCours: true });

    lance = (async () => {
      try {
        // Le slot actif : la session SIS suit le compte actif, comme le
        // pass-through JMAP.
        const reponse = await apiFetch('/api/sis/session', {
          headers: getActiveAccountSlotHeaders()
        });

        if (reponse.status === 401) {
          // Non authentifié : la garde du module conduit à la page de
          // connexion — rien à mémoriser ici, **pas même la réponse** : après
          // la connexion, sans rechargement, la session doit se relire (sinon
          // le module attend sans fin — incident du 28 sept., 0.31).
          lance = null;
          set({ session: null, erreur: null, enCours: false });
          return;
        }

        if (!reponse.ok) {
          lance = null;
          set({ session: null, erreur: 'indisponible', enCours: false });
          return;
        }

        const corps = (await reponse.json()) as SessionSis;

        set({
          session: { roles: corps.roles ?? [], ecrans: corps.ecrans ?? {} },
          erreur: null,
          enCours: false
        });
      } catch {
        lance = null;
        set({ session: null, erreur: 'indisponible', enCours: false });
      }
    })();

    return lance;
  }
}));
