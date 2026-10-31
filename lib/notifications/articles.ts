import type { baseSis } from '@/db/client';
import { elevesDesFilieres, notifierLesEleves } from '@/lib/notifications/aux-eleves';
import { idDeLaMatiere } from '@/lib/lms/sujets';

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

/**
 * **Un sujet de concours qui paraît** (0.04.8). Il n'a pas de cibles : la
 * filière qu'il porte est celle du concours (PSI, PC…), non celle de qui le
 * lit. Il va donc aux classes scientifiques — les élèves MP —, et un sujet
 * ECS aux élèves ECS (Sadik, 31 oct.).
 */
export const filieresDuSujet = (filiere: string | null): string[] => (filiere?.trim().toUpperCase() === 'ECS' ? ['ECS'] : ['MP']);

export async function notifierLeSujet(
  base: ReturnType<typeof baseSis>,
  annee: string,
  s: { id: string; matiere: string; concours: string; filiere: string | null; session: number; epreuve: string; auteur: string }
): Promise<number> {
  const eleves = await elevesDesFilieres(base, annee, { filieres: filieresDuSujet(s.filiere), annees: [] });
  return notifierLesEleves(
    eleves,
    { titre: `Sujet de concours · ${s.matiere}`, texte: [s.concours, s.filiere, String(s.session), s.epreuve].filter(Boolean).join(' · '), lien: `/mur/sujets/${idDeLaMatiere(s.matiere)}` },
    `sujet:${s.id}`,
    { auteur: s.auteur }
  );
}
