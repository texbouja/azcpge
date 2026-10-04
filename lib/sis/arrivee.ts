/**
 * **« Untel a rejoint la plateforme »** (chantier 0.18) — noté à la création
 * de sa première façon d'entrer : le mot de passe choisi par l'invitation, ou
 * Google lié.
 *
 * Une fois par personne, et seulement pour une personne inscrite au SIS hors
 * de la démonstration : un compte d'essai ou de service n'arrive nulle part.
 */
import { and, eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { evenements, inscriptions, personnes } from '@/db/schema';
import { user } from '@/db/schema/identite';
import { noter } from '@/lib/sis/evenements';
import { logger } from '@/lib/logger';

export async function noterLArrivee(utilisateurId: string): Promise<void> {
  try {
    const base = baseSis();
    const [u] = await base.select({ email: user.email }).from(user).where(eq(user.id, utilisateurId)).limit(1);
    if (!u) return;
    const [p] = await base
      .select({ id: personnes.id, email: personnes.email })
      .from(personnes)
      .where(and(sql`lower(${personnes.email}) = ${u.email.toLowerCase()}`, eq(personnes.demonstration, false)))
      .limit(1);
    if (!p) return;
    const [deja] = await base
      .select({ id: evenements.id })
      .from(evenements)
      .where(and(eq(evenements.sorte, 'arrivee'), eq(evenements.objetId, p.id)))
      .limit(1);
    if (deja) return;
    const classes = await base.selectDistinct({ id: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, p.id));
    await noter(base, {
      sorte: 'arrivee',
      acteur: p.email,
      objet: 'personne',
      objetId: p.id,
      classeIds: classes.map((c) => c.id).filter((c): c is string => !!c),
      donnees: {}
    });
  } catch (erreur) {
    logger.warn('SIS : l’arrivée n’a pas pu se noter', { error: erreur instanceof Error ? erreur.message : 'inconnu' });
  }
}
