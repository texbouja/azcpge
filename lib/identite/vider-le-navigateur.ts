/**
 * **Les états du compte, dans le navigateur** (0.16, 0.15.1) — ce qu'il faut
 * vider quand le compte de la page change (*Voir comme*, en entrant comme en
 * sortant) : sans cela, la page réhydratée réécrit le compte précédent, et le
 * menu garde son nom. Les clés sont celles d'`ImpersonationReconciler`.
 */
import { evictAll } from '@/lib/account-state-manager';

const ETATS_DU_COMPTE = ['account-registry', 'auth-storage', 'identity-storage', 'contact-storage', 'calendar-storage', 'calendar-notification-storage'];

export function viderLesEtatsDuCompte(): void {
  try {
    evictAll();
  } catch {
    /* au mieux */
  }
  for (const cle of ETATS_DU_COMPTE) {
    try {
      window.localStorage.removeItem(cle);
    } catch {
      /* stockage inaccessible */
    }
  }
}
