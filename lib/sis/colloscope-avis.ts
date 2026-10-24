/**
 * **L'avis d'un colloscope publié** (chantier 0.22, lot 3.1) — ce que
 * reçoivent colleurs et élèves de la classe. Des données, pas de prose : une
 * ligne par ligne du colloscope, un créneau par ligne en dessous.
 *
 * Pur : rien ici ne touche la base.
 */
import { rangDuJour } from '@/lib/sis/recurrence';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export interface ColloscopeAAnnoncer {
  classe: string;
  /** `simulation` : la simulation de l'oral ; la colle, à défaut. */
  nature?: string;
  lignes: Array<{
    rang: number;
    rotation: string[];
    creneaux: Array<{ matiere: string; colleur: string | null; jour: number | null; debut: string | null; salle: string | null }>;
  }>;
}

export function avisDeColloscope(c: ColloscopeAAnnoncer): { sujet: string; corps: string } {
  const aDef = 'à définir';
  return {
    sujet: `${c.nature === 'simulation' ? 'Simulation de l’oral' : 'Colloscope'} — ${c.classe}`,
    corps: [
      `Classe : ${c.classe}`,
      ...c.lignes.flatMap((l) => [
        '',
        `Ligne ${l.rang} : ${l.rotation.join(' ')}`,
        ...l.creneaux.map(
          (x) =>
            `  ${x.matiere} · ${x.colleur ?? aDef} · ${x.jour ? JOURS[x.jour - 1] : aDef}${x.debut ? ` ${x.debut}` : ''} · ${x.salle ?? aDef}`
        )
      ])
    ].join('\n')
  };
}

/** Une colle, telle qu'une semaine la porte. */
export interface ColleDeLaSemaine {
  jour: string;
  debut: string;
  salle: string | null;
  colleur: string | null;
}

/**
 * **L'avis d'une colle reprogrammée pour une semaine** (0.03.3, lot C3) — à
 * son colleur et à son groupe, eux seuls. Avant, après ; `apres` nul : pas
 * de colle cette semaine.
 */
export function avisDeReprogrammation(c: {
  classe: string;
  matiere: string;
  groupe: string;
  avant: ColleDeLaSemaine;
  apres: ColleDeLaSemaine | null;
}): { sujet: string; corps: string } {
  const aDef = 'à définir';
  const date = (j: string) => `${JOURS[rangDuJour(j)]} ${j.slice(8, 10)}/${j.slice(5, 7)}`;
  const ligne = (x: ColleDeLaSemaine) => `${date(x.jour)} ${x.debut} · ${x.salle ?? aDef} · ${x.colleur ?? aDef}`;
  return {
    sujet: `${c.apres ? 'Colle déplacée' : 'Colle supprimée'} — ${c.classe} · ${c.matiere} · ${c.groupe}`,
    corps: [`Classe : ${c.classe}`, `Matière : ${c.matiere}`, `Groupe : ${c.groupe}`, '', `Prévue : ${ligne(c.avant)}`, c.apres ? `Nouvelle : ${ligne(c.apres)}` : 'Pas de colle cette semaine'].join('\n')
  };
}
