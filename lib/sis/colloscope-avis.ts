/**
 * **L'avis d'un colloscope publié** (chantier 0.22, lot 3.1 ; 0.22.11) — un
 * lien, rien d'autre : le plan se lit à l'écran, dans la vue de qui le
 * reçoit.
 *
 * Pur : rien ici ne touche la base.
 */
import { rangDuJour } from '@/lib/sis/recurrence';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export function avisDeColloscope(c: { classe: string; nature?: string }, lien: string): { sujet: string; corps: string } {
  return {
    sujet: `${c.nature === 'simulation' ? 'Simulation de l’oral' : 'Colloscope'} — ${c.classe}`,
    corps: lien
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
 * **L'avis d'une colle reprogrammée** (0.03.3, lot C3 ; période 0.03.9) — à
 * son colleur et à son groupe, eux seuls. Avant, après, pour chaque semaine
 * changée ; `apres` nul : pas de colle cette semaine-là. Plusieurs semaines
 * font un seul avis.
 */
export function avisDeReprogrammation(c: {
  classe: string;
  matiere: string;
  groupe: string;
  semaines: Array<{ avant: ColleDeLaSemaine; apres: ColleDeLaSemaine | null }>;
}): { sujet: string; corps: string } {
  const aDef = 'à définir';
  const date = (j: string) => `${JOURS[rangDuJour(j)]} ${j.slice(8, 10)}/${j.slice(5, 7)}`;
  const ligne = (x: ColleDeLaSemaine) => `${date(x.jour)} ${x.debut} · ${x.salle ?? aDef} · ${x.colleur ?? aDef}`;
  const supprimees = c.semaines.every((s) => !s.apres);
  const deplacees = c.semaines.every((s) => s.apres);
  const quoi = supprimees ? 'supprimée' : deplacees ? 'déplacée' : 'reprogrammée';
  const pluriel = c.semaines.length > 1 ? 's' : '';
  return {
    sujet: `Colle${pluriel} ${quoi}${pluriel} — ${c.classe} · ${c.matiere} · ${c.groupe}`,
    corps: [
      `Classe : ${c.classe}`,
      `Matière : ${c.matiere}`,
      `Groupe : ${c.groupe}`,
      ...c.semaines.flatMap((s) => ['', `Prévue : ${ligne(s.avant)}`, s.apres ? `Nouvelle : ${ligne(s.apres)}` : 'Pas de colle cette semaine'])
    ].join('\n')
  };
}
