import type { Cours, EspaceCommun } from '@/lib/lms/cours';

/**
 * **La barre latérale du LMS, montée selon le rôle** (plan 0.20, § 5).
 *
 * - **qui voit tout** : une section *Cours*, une entrée par classe de
 *   l'année regardée ; l'écran de la classe porte les cartes de ses
 *   matières (Sadik, 28 sept.) ;
 * - **qui publie** : ses cours de l'année, ses espaces communs, puis une
 *   section repliée par année passée ;
 * - **qui étudie** : les matières de sa classe, puis une section repliée par
 *   année passée — il revient à sa MPSI depuis la MP.
 *
 * Fonction pure : les libellés arrivent traduits, les données du serveur.
 */
export interface DonneesLms {
  anneeCourante: string;
  annees: string[];
  cours: Cours[];
  espaces: EspaceCommun[];
  tout: boolean;
  publier: boolean;
}

export interface Libelles {
  mesCours: string;
  /** La section de la direction : ses classes. */
  cours?: string;
  espaces: string;
  profs: string;
}

export interface Section {
  id: string;
  titre: string;
  entrees: Array<{ href: string; libelle: string }>;
  repliee?: boolean;
}

export const hrefDuCours = (c: Pick<Cours, 'classeId' | 'matiereId'>) => `/lms/cours/${c.classeId}/${c.matiereId}`;
export const hrefDeLEspace = (id: string) => `/lms/espace/${id}`;
export const hrefDeLaClasse = (classeId: string) => `/lms/classe/${classeId}`;

function parClasse(cours: Cours[]): Section[] {
  const sections = new Map<string, Section>();
  for (const c of cours) {
    const section = sections.get(c.classeId) ?? { id: `classe-${c.classeId}`, titre: c.classe, entrees: [] };
    section.entrees.push({ href: hrefDuCours(c), libelle: c.matiere });
    sections.set(c.classeId, section);
  }
  return [...sections.values()];
}

export function monterLaBarre(donnees: DonneesLms, anneeVue: string, libelles: Libelles): Section[] {
  if (donnees.tout) {
    const classes = new Map<string, string>();
    for (const c of donnees.cours.filter((x) => x.annee === anneeVue)) classes.set(c.classeId, c.classe);
    if (classes.size === 0) return [];
    return [
      {
        id: 'cours',
        titre: libelles.cours ?? libelles.mesCours,
        entrees: [...classes].map(([id, nom]) => ({ href: hrefDeLaClasse(id), libelle: nom }))
      }
    ];
  }

  const sections: Section[] = [];
  const deLAnnee = donnees.cours.filter((c) => c.annee === donnees.anneeCourante);

  if (donnees.publier) {
    if (deLAnnee.length > 0) {
      sections.push({
        id: 'mes-cours',
        titre: libelles.mesCours,
        entrees: deLAnnee.map((c) => ({ href: hrefDuCours(c), libelle: `${c.classe} · ${c.matiere}` }))
      });
    }
    if (donnees.espaces.length > 0) {
      sections.push({
        id: 'espaces',
        titre: libelles.espaces,
        entrees: donnees.espaces.map((e) => ({
          href: hrefDeLEspace(e.id),
          libelle: e.matiere ? `${e.matiere} · ${e.niveau}` : libelles.profs
        }))
      });
    }
  } else {
    sections.push(...parClasse(deLAnnee));
  }

  for (const annee of donnees.annees.filter((a) => a !== donnees.anneeCourante)) {
    const passes = donnees.cours.filter((c) => c.annee === annee);
    if (passes.length === 0) continue;
    sections.push({
      id: `annee-${annee}`,
      titre: annee,
      repliee: true,
      entrees: passes.map((c) => ({ href: hrefDuCours(c), libelle: `${c.classe} · ${c.matiere}` }))
    });
  }

  return sections;
}
