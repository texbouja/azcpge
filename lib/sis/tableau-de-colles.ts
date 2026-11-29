/**
 * **Le tableau des colles d'une classe dans une matière** (0.22.1, sorti de
 * l'écran en 0.04.11) — une ligne par élève, une colonne par semaine de colle,
 * la moyenne de la période. L'écran *Relevés de colles* et son export le
 * lisent ici : un seul calcul. Pur.
 *
 * **La moyenne posée** (Sadik, 29 nov. 2026) : sur un trimestre, l'élève
 * sans moyenne — aucune colle notée, ou dispensé de la matière — prend
 * celle que la direction a posée sur la colonne « Colle » ; la ligne dit
 * laquelle, pour que l'écran la laisse modifier.
 */
import { lundiDe } from '@/lib/sis/colles-dates';
import { collesEntre, moyenneDeColles, type ColleDeSuivi, type MatiereDeColles } from '@/lib/sis/colles-moyenne';

export interface ClasseDeColles {
  id: string;
  nom: string;
  matieres: Array<{ id: string; nom: string }>;
  /** Les lundis des semaines de colle de la classe, dans l'ordre. */
  semaines: string[];
  eleves: Array<{ personneId: string; eleve: string; matieres: MatiereDeColles[]; dispensees?: string[] }>;
  /** La colonne « Colle » de chaque matière et trimestre, et les moyennes que la direction y a posées. */
  colonnes?: Array<{ matiereId: string; trimestre: number; devoirId: string; posees: Record<string, number> }>;
}

export interface TableauDeColles {
  /** Les semaines montrées ; `rang`, leur numéro dans le cycle (`null` : hors cycle, un rattrapage). */
  semaines: Array<{ lundi: string; rang: number | null }>;
  lignes: Array<{
    personneId: string;
    eleve: string;
    parSemaine: Map<string, ColleDeSuivi[]>;
    moyenne: number | null;
    /** Vrai quand la moyenne est celle que la direction a posée. */
    posee: boolean;
    /** La colonne « Colle » où se pose sa moyenne, quand elle n'a pas de calcul ; `null` sinon. */
    aPoser: string | null;
    dispense: boolean;
  }>;
}

export function tableauDeColles(
  classe: ClasseDeColles,
  matiereId: string,
  bornes: { debut: string; fin: string; rang?: number } | null,
  aujourdhui: string
): TableauDeColles {
  const colonne = bornes?.rang === undefined ? null : (classe.colonnes ?? []).find((c) => c.matiereId === matiereId && c.trimestre === bornes.rang) ?? null;
  const lignes = classe.eleves.map((e) => {
    const toutes = e.matieres.find((m) => m.matiereId === matiereId)?.colles ?? [];
    const lues = bornes ? collesEntre(toutes, bornes.debut, bornes.fin) : toutes;
    const parSemaine = new Map<string, ColleDeSuivi[]>();
    for (const c of lues) {
      const lundi = lundiDe(c.jour);
      parSemaine.set(lundi, [...(parSemaine.get(lundi) ?? []), c]);
    }
    // Un dispensé n'a de moyenne que posée, comme sur la colonne « Colle » (devoir-colles.ts).
    const dispense = e.dispensees?.includes(matiereId) ?? false;
    const calculee = dispense ? null : moyenneDeColles(lues);
    const posee = calculee === null ? (colonne?.posees[e.personneId] ?? null) : null;
    return {
      personneId: e.personneId,
      eleve: e.eleve,
      parSemaine,
      moyenne: calculee ?? posee,
      posee: posee !== null,
      aPoser: calculee === null ? (colonne?.devoirId ?? null) : null,
      dispense
    };
  });
  // Les semaines passées de la classe, et celles où une colle a eu lieu hors du cycle (un rattrapage).
  const debut = bornes ? lundiDe(bornes.debut) : '';
  const fin = bornes ? bornes.fin : aujourdhui;
  const lundis = new Set(classe.semaines.filter((l) => l >= debut && l <= fin && l <= aujourdhui));
  for (const l of lignes) for (const lundi of l.parSemaine.keys()) lundis.add(lundi);
  const rang = new Map(classe.semaines.map((l, i) => [l, i + 1]));
  return { semaines: [...lundis].sort().map((lundi) => ({ lundi, rang: rang.get(lundi) ?? null })), lignes };
}
