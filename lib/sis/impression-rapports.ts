import type { Acteur } from '@/lib/lms/acces';
import { piecesDuTexte, texteDeLaPlanche } from '@/lib/lms/enonces';
import { depotsDeLaSeance, type Depose } from '@/lib/lms/depot';
import { creneauAffiche, type EnoncesDePlanche } from '@/lib/sis/planche';
import { sourceDesRapports } from '@/lib/sis/rapport-de-colle';
import { composer } from '@/lib/sis/typst';
import { lePreambuleDuCentre } from '@/lib/lms/preambule-en-base';
import type { RapportDeDirection } from '@/lib/sis/rapports-direction';

/**
 * **L'impression des rapports de colle** (chantier 0.22.2, lot 7) — un seul
 * PDF, un rapport par page au moins, **toujours complet** : énoncé, notes,
 * observations (Sadik, 3 oct.). Le centre archive sur papier.
 *
 * Un énoncé déposé se relit avec les droits de qui imprime ; s'il ne lui est
 * pas lisible, le rapport s'imprime sans lui.
 */
/**
 * L'énoncé d'un rapport : le texte de la planche et les fichiers du dépôt de
 * sa séance qu'il inclut (0.22.9), relus avec les droits de qui imprime. Sans
 * eux, une inclusion se dit introuvable à sa place ; le rapport s'imprime.
 */
async function enoncesDe(acteur: Acteur | null, r: RapportDeDirection, fichiers: Record<string, Buffer>, depots: Map<string, Depose[]>): Promise<EnoncesDePlanche | null> {
  const e = r.enonce;
  if (!e) return null;
  const texte = texteDeLaPlanche(e);
  if (!acteur) return texte.trim() ? texte : null;
  const cle = `${r.creneauId}|${r.semaine}`;
  if (!depots.has(cle)) depots.set(cle, await depotsDeLaSeance(acteur.base, r.creneauId, r.semaine));
  return (await piecesDuTexte(acteur, depots.get(cle)!, texte, fichiers))?.pieces ?? null;
}

export async function imprimerLesRapports(acteur: Acteur | null, rapports: RapportDeDirection[]): Promise<Buffer> {
  const fichiers: Record<string, Buffer> = {};
  const depots = new Map<string, Depose[]>();
  const pages = [];
  for (const r of rapports) {
    pages.push({
      entete: { eleve: r.eleve, matiere: r.matiere, colleur: r.colleur ?? '—', classe: r.classe, creneau: creneauAffiche(r.debut, r.fin), salle: r.salle, groupe: r.groupe, programme: null, annee: r.annee },
      evaluation: { absent: false, note: r.note, bareme: r.bareme, rubriques: r.rubriques.map((x) => ({ libelle: x.libelle, note: x.note, maximum: x.maximum })), observations: r.observations },
      enonces: await enoncesDe(acteur, r, fichiers, depots)
    });
  }
  return composer(sourceDesRapports(pages, await lePreambuleDuCentre()), 'pdf', fichiers);
}
