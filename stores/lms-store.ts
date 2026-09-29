/**
 * **La barre du LMS, côté client** (amendement 0.20, 29 sept.) — ce que
 * `GET /api/lms/cours` rend : cours, espaces, activités, colles.
 *
 * Un clic dans la barre change les segments de l'adresse, et Next remonte le
 * module entier, rail et barre compris. Gardées dans le composant, ces données
 * se perdaient à chaque clic : un chargeur plein écran recouvrait le rail le
 * temps de les relire, comme un rechargement de page. Le SIS garde sa session
 * dans un store (`sis-store.ts`) qui survit au remontage ; le LMS fait de même.
 *
 * **Lue une fois par compte.** La clé est le compte actif : un autre compte ne
 * lit jamais la barre du précédent. `relire()` la rafraîchit sans l'effacer —
 * la barre reste à l'écran pendant qu'on la relit.
 */
import { create } from 'zustand';
import { apiFetch } from '@/lib/browser-navigation';
import { getActiveAccountSlotHeaders } from '@/lib/auth/active-account-slot';
import type { DonneesCours } from '@/components/lms/types';

export type PhaseLms = 'chargement' | 'pret' | 'refus' | 'erreur';

interface LmsState {
  phase: PhaseLms;
  donnees: DonneesCours | null;
  /** Le compte dont la barre a été lue (l'en-tête du compte actif). */
  compte: string | null;
  /** L'année regardée ; nulle, l'année courante. Elle survit au clic. */
  anneeVue: string | null;
  charger: () => Promise<void>;
  relire: () => Promise<void>;
  voirLAnnee: (annee: string | null) => void;
}

const compteActif = () => JSON.stringify(getActiveAccountSlotHeaders());

/** Le garde « une seule fois » : le module se remonte à chaque clic. */
let lance: Promise<void> | null = null;

async function lire(set: (s: Partial<LmsState>) => void, compte: string): Promise<void> {
  try {
    const reponse = await apiFetch('/api/lms/cours', { headers: getActiveAccountSlotHeaders() });
    if (reponse.status === 401) {
      // Non authentifié : rien à mémoriser, pas même la réponse — après la
      // connexion, la barre doit se relire (incident du 28 sept., 0.31).
      lance = null;
      set({ phase: 'chargement', donnees: null, compte: null });
      return;
    }
    if (reponse.status === 404) return set({ phase: 'refus', donnees: null, compte });
    if (!reponse.ok) {
      lance = null;
      return set({ phase: 'erreur', compte });
    }
    set({ phase: 'pret', donnees: (await reponse.json()) as DonneesCours, compte });
  } catch {
    lance = null;
    set({ phase: 'erreur', compte });
  }
}

export const useLmsStore = create<LmsState>()((set, get) => ({
  phase: 'chargement',
  donnees: null,
  compte: null,
  anneeVue: null,

  charger: () => {
    const compte = compteActif();
    // Un autre compte : on oublie tout, y compris l'année regardée.
    if (get().compte !== null && get().compte !== compte) {
      lance = null;
      set({ phase: 'chargement', donnees: null, compte: null, anneeVue: null });
    }
    if (lance) return lance;
    lance = lire(set, compte);
    return lance;
  },

  relire: () => {
    lance = lire(set, compteActif());
    return lance;
  },

  voirLAnnee: (annee) => set({ anneeVue: annee })
}));
