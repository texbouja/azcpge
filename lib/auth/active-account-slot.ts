import { useAccountStore } from '@/stores/account-store';
import { useAuthStore } from '@/stores/auth-store';

/**
 * L'emplacement de cookie du compte actif.
 *
 * Le compte actif se lit d'abord en mémoire (l'état de *cet* onglet), puis
 * dans le registre. L'ordre compte : le registre est partagé par tous les
 * onglets, et c'est celui d'à côté qui l'a peut-être écrit en dernier.
 */
export function getActiveAccountSlot(): number | null {
  const authState = useAuthStore.getState();
  const accountState = useAccountStore.getState();
  const activeAccountId = authState.activeAccountId ?? accountState.activeAccountId;
  const activeAccount = activeAccountId
    ? accountState.getAccountById(activeAccountId)
    : accountState.getActiveAccount();

  return typeof activeAccount?.cookieSlot === 'number' ? activeAccount.cookieSlot : null;
}

export function getActiveAccountSlotHeaders(): Record<string, string> {
  const slot = getActiveAccountSlot();
  return slot === null ? {} : { 'X-JMAP-Cookie-Slot': String(slot) };
}