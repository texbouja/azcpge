/**
 * **Qui tient un relevé de copies** (chantier 0.99, lot 5) : un lecteur de
 * la publication. Il voit toutes les copies du devoir (lot 13) ; s'il
 * l'écrit, il en change toutes les notes (lot 15). La
 * publication vit en Espaces communs, que seuls les professeurs du niveau
 * lisent : la règle de lecture du LMS suffit à en écarter les autres.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { acteurDe, peutEcrire, peutLire, relationsDe, type Acteur } from '@/lib/lms/acces';
import { personneDe, type PublicationDuDepot } from '@/lib/lms/copies-corrigees';
import { CATEGORIE_DS } from '@/lib/lms/releve-des-copies';
import { droitsDesTaches } from '@/lib/mur/droits-des-taches';

export type ReleveOuvert = {
  acteur: Acteur;
  /** Le rôle sous lequel il agit, pour la trace. */
  role: string;
  publication: { id: string; titre: string; matiereId: string; espace: string | null; annee: string };
  correcteur: { id: string; nom: string };
  /** Il écrit la publication : il règle la fourchette du devoir (lot 13), et change toute note (lot 15). */
  ecrire: boolean;
  /** Où déposer des scans : un DS d'un espace commun, que le professeur écrit (lot 6) ; sinon `null`. */
  depot: PublicationDuDepot | null;
};

export async function ouvrirLeReleve(request: NextRequest, id: string): Promise<{ reponse: NextResponse } | ReleveOuvert> {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return { reponse: verdict.reponse };
  const acteur = await acteurDe(request, verdict.garde);
  if (!acteur) return { reponse: NextResponse.json({ error: 'Non authentifié' }, { status: 401 }) };
  const introuvable = { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  const [pub] = await acteur.base.select().from(lmsPublications).where(eq(lmsPublications.id, id)).limit(1);
  const relations = await relationsDe(acteur.base, [id]);
  if (!pub || !peutLire(acteur, pub, relations)) return introuvable;
  const correcteur = await personneDe(acteur.base, acteur.adresse);
  if (!correcteur) return introuvable;
  // Un DS d'espace commun vit dans `lms` (0.42, lot 10.4) ; le compte des tâches y écrit.
  const ecrit = peutEcrire(acteur, pub, relations);
  const peutDeposer = !!pub.espace && pub.categorieId === CATEGORIE_DS && !pub.compte && !!acteur.lmsId && ecrit;
  const ecrire = peutDeposer ? await droitsDesTaches('lms:copies') : null;
  const depot = peutDeposer && ecrire ? { id: pub.id, dossier: pub.dossier, compte: acteur.lmsId!, ecrire } : null;
  return { acteur, role: verdict.garde.session.roles[0] ?? 'inconnu', publication: { id: pub.id, titre: pub.titre, matiereId: pub.matiereId, espace: pub.espace, annee: pub.annee }, correcteur, ecrire: ecrit, depot };
}
