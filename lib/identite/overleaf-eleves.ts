import type { StalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';

/**
 * **Overleaf pour les élèves — le courrier** (chantier 0.07.1, lots 3 et 4).
 *
 * L'accès ouvert, et comment entrer : l'atelier, *Se connecter*, son compte
 * du centre. Il part quand le compte Overleaf de l'élève existe — créé
 * d'avance par la tâche de la machine —, ou quand sisadmin@ le renvoie.
 * L'adresse de l'atelier vient du client OIDC, jamais d'ici.
 */

/** L'origine d'une adresse de retour OIDC (`https://atelier/oidc/login/callback`). */
export function origineDuRetour(retour: string | null | undefined): string | null {
  try {
    return retour ? new URL(retour).origin : null;
  } catch {
    return null;
  }
}

/** Le courrier, tel qu'il part. Pur. */
export function courrierDOuverture(prenom: string, atelier: string): { sujet: string; corps: string } {
  return {
    sujet: "L'atelier LaTeX (Overleaf) vous est ouvert",
    corps: [
      `Bonjour ${prenom},`,
      "Votre accès à l'atelier LaTeX du centre (Overleaf) est ouvert.",
      `Pour vous connecter :\n1. Ouvrez ${atelier}\n2. Cliquez sur « Se connecter ».\n3. Entrez avec votre compte du centre : la même adresse et le même mot de passe que sur la plateforme.`,
      'Vos projets vous attendent dans votre espace, à chaque connexion.'
    ].join('\n\n')
  };
}

export async function envoyerLeCourrier(creds: StalwartCredentials, adresse: string, prenom: string, atelier: string): Promise<void> {
  const { sujet, corps } = courrierDOuverture(prenom, atelier);
  await expedierCourrier(creds, { destinataire: adresse, sujet, corps, lien: atelier });
}
