import type { Acteur } from '@/lib/lms/acces';
import { composerLesEnonces, enoncesDuDepot, fichierDeLaPlanche, renommerLeDepot } from '@/lib/lms/enonces';
import { texteDeLaPlanche } from '@/lib/lms/planche-contenu';
import { creneauAffiche, type EnoncesDePlanche } from '@/lib/sis/planche';
import { sourceDesRapports } from '@/lib/sis/rapport-de-colle';
import { composer } from '@/lib/sis/typst';
import type { RapportDeDirection } from '@/lib/sis/rapports-direction';

/**
 * **L'impression des rapports de colle** (chantier 0.22.2, lot 7) — un seul
 * PDF, un rapport par page au moins, **toujours complet** : énoncé, notes,
 * observations (Sadik, 3 oct.). Le centre archive sur papier.
 *
 * Un énoncé déposé se relit avec les droits de qui imprime ; s'il ne lui est
 * pas lisible, le rapport s'imprime sans lui.
 */
async function enoncesDe(acteur: Acteur | null, r: RapportDeDirection, rang: number, fichiers: Record<string, Buffer>): Promise<EnoncesDePlanche | null> {
  const e = r.enonce;
  if (!e) return null;
  // Le texte (riche puis Markdown), puis le fichier déposé (0.22.8).
  const f = acteur && e.fichier ? await fichierDeLaPlanche(acteur, e.fichier).catch(() => null) : null;
  const lu = composerLesEnonces(texteDeLaPlanche(e), f ? await enoncesDuDepot(f.octets, f.type) : null);
  if (!lu || 'refus' in lu) return null;
  // Chaque dépôt prend un nom à lui : les rapports partagent un seul dossier.
  return renommerLeDepot(lu, (ancien) => `depot-${rang}.${ancien.split('.').pop()}`, fichiers);
}

export async function imprimerLesRapports(acteur: Acteur | null, rapports: RapportDeDirection[]): Promise<Buffer> {
  const fichiers: Record<string, Buffer> = {};
  const pages = [];
  for (const [i, r] of rapports.entries()) {
    pages.push({
      entete: { eleve: r.eleve, matiere: r.matiere, colleur: r.colleur ?? '—', classe: r.classe, creneau: creneauAffiche(r.debut, r.fin), salle: r.salle, groupe: r.groupe, programme: null, annee: r.annee },
      evaluation: { absent: false, note: r.note, bareme: r.bareme, rubriques: r.rubriques.map((x) => ({ libelle: x.libelle, note: x.note, maximum: x.maximum })), observations: r.observations },
      enonces: await enoncesDe(acteur, r, i, fichiers)
    });
  }
  return composer(sourceDesRapports(pages), 'pdf', fichiers);
}
