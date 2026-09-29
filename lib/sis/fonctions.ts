import { eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres } from '@/db/schema';
import { logger } from '@/lib/logger';

/**
 * **Les fonctions du centre — qui exerce une charge, par-delà le métier.**
 *
 * Le rôle d'une personne se déduit d'ordinaire de ce qu'elle fait : des
 * affectations, donc elle enseigne (`tutor`) ; sinon elle étudie (`eleve`).
 * Mais la scolarité et la direction ne s'expriment ni en cours ni en classes :
 * rien dans le métier ne dit que Najia BAKAL dirige.
 *
 * Cette correspondance vit donc **en base**, sous `parametres.fonctions`, et
 * non dans le code. Deux raisons, et la seconde compte plus que la première :
 * nommer quelqu'un ne demande pas un déploiement ; et la poussée depuis
 * l'écran comme le script de bascule lisent **la même source** — sans quoi
 * pousser une directrice depuis la liste la rétrograderait en élève.
 *
 * La clé est la partie locale de l'adresse du centre, qui ne change jamais.
 */
export type RoleMaison = 'eleve' | 'tutor' | 'staff' | 'superStaff' | 'admin';

const ROLES: ReadonlySet<string> = new Set(['eleve', 'tutor', 'staff', 'superStaff', 'admin']);

export async function lireFonctions(): Promise<Map<string, RoleMaison>> {
  try {
    const lignes = await baseSis()
      .select({ valeur: parametres.valeur })
      .from(parametres)
      .where(eq(parametres.cle, 'fonctions'))
      .limit(1);

    if (lignes.length === 0) return new Map();

    const brut = JSON.parse(lignes[0].valeur) as Record<string, unknown>;

    return new Map(
      Object.entries(brut)
        .filter(([, role]) => typeof role === 'string' && ROLES.has(role))
        .map(([local, role]) => [local.toLowerCase(), role as RoleMaison])
    );
  } catch (error) {
    // Une correspondance illisible ne doit pas empêcher d'inscrire : on
    // retombe sur le métier, qui est toujours vrai.
    logger.warn('SIS : les fonctions du centre sont illisibles', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return new Map();
  }
}

/**
 * **Le rôle d'une personne se lit à l'écran où elle est inscrite**
 * (Sadik, 29 sept.) : *Enseignants* → `tutor`, *Administration* → `staff`,
 * *Direction* → `superStaff`, le reste → `eleve`. Un enseignant est `tutor`
 * **même sans affectation** — un colleur extérieur, un professeur dont les
 * classes viennent plus tard, naissaient `eleve`.
 *
 * `parametres.fonctions` l'emporte encore quand elle nomme l'adresse : c'est
 * la source des scripts de bascule, vidée une fois les statuts repris.
 */
export function roleDeLaPersonne(
  personne: { email: string; statut: string; enseigne?: boolean },
  fonctions: Map<string, RoleMaison>
): RoleMaison {
  const nommee = fonctions.get(personne.email.split('@')[0].toLowerCase());
  if (nommee) return nommee;
  if (personne.statut === 'direction') return 'superStaff';
  if (personne.statut === 'administration') return 'staff';
  if (personne.statut === 'enseignant' || personne.enseigne) return 'tutor';
  return 'eleve';
}

/** La fonction qui range dans les groupes de la direction (plan 0.20, § 8) — nulle hors administration. */
export function fonctionDeLaPersonne(personne: { email: string; statut: string }, fonctions: Map<string, RoleMaison>): RoleMaison | null {
  const role = roleDeLaPersonne(personne, fonctions);
  return role === 'staff' || role === 'superStaff' || role === 'admin' ? role : null;
}

/**
 * **Qui inscrit à la direction.** Le superStaff tient les inscriptions — il
 * inscrit élèves, enseignants et administration — ; la direction lui échappe
 * et reste à l'administrateur applicatif (`sisadmin@`, rôle `admin`). Stalwart
 * accepterait davantage ; la règle est celle du centre, tenue ici. Pure.
 */
export function inscritLaDirection(roles: string[]): boolean {
  return roles.includes('admin');
}
