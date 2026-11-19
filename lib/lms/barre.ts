import type { Cours, EspaceCommun } from '@/lib/lms/cours';

/**
 * **La barre latérale du LMS, montée selon le rôle** (plan 0.20, § 5).
 *
 * - **qui voit tout** : la section *Cours*, ses *Publications* et ses
 *   *Cahiers de texte* — tous les cours de l'année, sur une période (0.26.1) ;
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
  /** La section de la direction et ses deux écrans. */
  cours?: string;
  publications?: string;
  cahiers?: string;
  /** Le cahier de textes du professeur, à part de ses cours (0.25.2). */
  cahier?: string;
  /** La corbeille des publications du professeur (0.42, lot 8). */
  corbeille?: string;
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
/** Les écrans de la direction : tous les cours, sur une période (0.26, 0.26.1). */
export const HREF_PUBLICATIONS = '/lms/publications';
export const HREF_CAHIERS = '/lms/cahiers';
/** Le cahier de textes du professeur : tous ses cours, un écran (0.25.2). */
export const HREF_CAHIER = '/lms/cahier';
/** Ses publications supprimées, trente jours (0.42, lot 8). */
export const HREF_CORBEILLE = '/lms/corbeille';
/**
 * **Les adresses de l'ancienne section *Quiz*** (0.68.1–0.68.3) : un quiz
 * se publie désormais dans le fil de son cours ou de son activité (0.68.4).
 * L'adresse d'un cours ou d'une activité mène à son fil, filtré sur *Quiz* ;
 * celle de la section, à l'accueil du LMS. `null` : une autre adresse. Pur.
 */
export function filDesQuizDAvant(href: string): string | null {
  const cours = /^\/lms\/quiz\/cours\/([^/]+)\/([^/]+)$/.exec(href);
  if (cours) return `${hrefDuCours({ classeId: cours[1], matiereId: cours[2] })}?categorie=quiz`;
  const activite = /^\/lms\/quiz\/activite\/([^/]+)$/.exec(href);
  if (activite) return `/lms/activite/${activite[1]}?categorie=quiz`;
  return /^\/lms\/quiz(\/|$)/.test(href) ? '/lms' : null;
}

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
    if (!donnees.cours.some((x) => x.annee === anneeVue)) return [];
    const titre = libelles.cours ?? libelles.mesCours;
    return [
      {
        id: 'cours',
        titre,
        entrees: [
          { href: HREF_PUBLICATIONS, libelle: libelles.publications ?? HREF_PUBLICATIONS },
          { href: HREF_CAHIERS, libelle: libelles.cahiers ?? HREF_CAHIERS }
        ]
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
        entrees: [
          ...deLAnnee.map((c) => ({ href: hrefDuCours(c), libelle: `${c.classe} · ${c.matiere}` })),
          { href: HREF_CAHIER, libelle: libelles.cahier ?? HREF_CAHIER },
          { href: HREF_CORBEILLE, libelle: libelles.corbeille ?? HREF_CORBEILLE }
        ]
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
