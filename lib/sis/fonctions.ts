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
 * Le rôle à poser pour une personne : sa fonction si elle en a une, sinon ce
 * que son métier dit. **Une personne d'*Administration* sans fonction est de
 * la scolarité**, jamais élève : sans cela, une inscription faite avant que
 * sa fonction soit posée poussait un compte `eleve`.
 */
export function roleMetier(
  adresse: string,
  enseigne: boolean,
  fonctions: Map<string, RoleMaison>,
  administration = false
): RoleMaison {
  return fonctions.get(adresse.split('@')[0].toLowerCase()) ?? (enseigne ? 'tutor' : administration ? 'staff' : 'eleve');
}

/**
 * **Les fonctions qu'on nomme à l'inscription, dans *Administration*** — la
 * scolarité (`staff`) et la direction (`superStaff`). `admin` ne se nomme pas
 * d'un écran : c'est `sisadmin@`, posé à la main (0.02).
 */
export const FONCTIONS_D_ADMINISTRATION = ['staff', 'superStaff'] as const;
export type FonctionDAdministration = (typeof FONCTIONS_D_ADMINISTRATION)[number];

/**
 * **Qui nomme à quoi.** La direction se nomme par l'administrateur applicatif
 * seul (`sisadmin@`, rôle `admin` — décidé au début du projet) ; la
 * scolarité, par lui ou par la direction. Stalwart accepterait davantage :
 * un superStaff y crée un superStaff. La règle est celle du centre, et elle
 * se tient ici. Pure.
 */
export function fonctionsNommables(roles: string[]): FonctionDAdministration[] {
  if (roles.includes('admin')) return ['staff', 'superStaff'];
  if (roles.includes('superStaff')) return ['staff'];
  return [];
}

/**
 * **Écrit (ou retire) la fonction d'une adresse** dans `parametres.fonctions`
 * — la source que lisent la poussée d'un compte et le script de bascule.
 * `ancienne` : l'adresse d'avant une correction, dont la clé part.
 */
export async function ecrireFonction(
  base: Pick<ReturnType<typeof baseSis>, 'select' | 'insert'>,
  adresse: string,
  fonction: FonctionDAdministration | null,
  par: string,
  ancienne?: string
): Promise<void> {
  const cle = (a: string) => a.split('@')[0].toLowerCase();
  const [ligne] = await base.select({ valeur: parametres.valeur }).from(parametres).where(eq(parametres.cle, 'fonctions')).limit(1);
  const brut = ligne ? (JSON.parse(ligne.valeur) as Record<string, string>) : {};
  if (ancienne && cle(ancienne) !== cle(adresse)) delete brut[cle(ancienne)];
  if (fonction) brut[cle(adresse)] = fonction;
  else delete brut[cle(adresse)];
  const valeur = JSON.stringify(brut);
  await base
    .insert(parametres)
    .values({ cle: 'fonctions', valeur, modifiePar: par })
    .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: par, modifieLe: new Date() } });
}
