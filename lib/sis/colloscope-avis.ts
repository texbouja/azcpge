/**
 * **L'avis d'un colloscope publié** (chantier 0.22, lot 3.1) — ce que
 * reçoivent colleurs et élèves de la classe. Des données, pas de prose : une
 * ligne par ligne du colloscope, un créneau par ligne en dessous.
 *
 * Pur : rien ici ne touche la base.
 */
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
