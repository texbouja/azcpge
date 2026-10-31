import type { baseSis } from '@/db/client';
import { elevesDesFilieres, notifierLesEleves } from '@/lib/notifications/aux-eleves';

/**
 * **Un article ou un tutoriel qui paraît** (chantier 0.04.8) : les élèves de
 * son public — ses filières et ses années du cycle, tous si rien n'est
 * coché —, une fois.
 */
export async function notifierLArticle(
  base: ReturnType<typeof baseSis>,
  annee: string,
  a: { id: string; titre: string; rubrique: 'article' | 'tutoriel'; auteur: string; filieres: string[]; annees: number[] }
): Promise<void> {
  const eleves = await elevesDesFilieres(base, annee, a);
  const ou = a.rubrique === 'tutoriel' ? 'tutoriels' : 'articles';
  await notifierLesEleves(eleves, { titre: a.rubrique === 'tutoriel' ? 'Tutoriel' : 'Article', texte: a.titre, lien: `/mur/${ou}/${a.id}` }, `article:${a.id}`, { auteur: a.auteur });
}
