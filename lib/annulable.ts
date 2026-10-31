import { toast } from '@/stores/toast-store';

/**
 * **Un geste qu'on peut défaire** (chantier 0.96) : sitôt fait, une
 * notification le dit, avec *Annuler* — trente secondes, et une croix pour
 * la fermer aussitôt (Sadik, 31 oct.). Rien ne
 * s'interpose avant le geste : l'erreur se rattrape après.
 *
 * `defaire` rend vrai si le retour a réussi ; `apres`, appelé alors, relit
 * l'écran. Les libellés viennent de l'écran, dans sa langue.
 */
export function proposerDAnnuler(libelles: { fait: string; annuler: string; defait: string; echec: string }, defaire: () => Promise<boolean>, apres?: () => void): void {
  toast.info(libelles.fait, {
    duration: 30_000,
    pauseOnHover: true,
    action: {
      label: libelles.annuler,
      onClick: () => {
        void defaire()
          .catch(() => false)
          .then((ok) => {
            if (ok) {
              toast.success(libelles.defait);
              apres?.();
            } else toast.error(libelles.echec);
          });
      },
    },
  });
}
