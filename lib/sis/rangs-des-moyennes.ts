/**
 * **Le rang d'une moyenne, dans la classe et dans le niveau** (Sadik, 16 nov.
 * 2026) — deux colonnes de *Moyennes*.
 *
 * Le niveau réunit les classes d'un même niveau (MP*, MP1, MP2 → MP) dans
 * la même matière. Il ne se calcule qu'au serveur : un élève ne lit que sa
 * ligne, un professeur que ses classes, et ni l'un ni l'autre ne pourrait
 * se classer dans ce qu'il ne voit pas. Seul le rang en sort.
 *
 * Le calcul est celui de la colonne *Moyenne* : mêmes pesées, coefficients
 * en base (ceux qu'*Appliquer* vient d'écrire), sur l'année ou sur un
 * trimestre. Ex æquo : même rang (`rangs`). Pur.
 */
import { rangs } from '@/lib/sis/calcul';
import { moyenneIndicative, moyennesDeLaGrille, type Grille } from '@/lib/sis/moyennes';
import { lesReprises, type Dispenses } from '@/lib/sis/dispenses';

/** Un rang : sa place, et sur combien d'élèves classés. */
export type Rang = [place: number, sur: number];

export interface RangsDeLEleve {
  classe: Rang;
  niveau: Rang;
}

/** La clé d'une période : `''` pour l'année, `'1'`, `'2'`… pour un trimestre. */
export type CleDePeriode = string;

/** Par période, par élève. */
export type RangsDeLaGrille = Record<CleDePeriode, Record<string, RangsDeLEleve>>;

const cleDeLaGrille = (g: Pick<Grille, 'classeId' | 'matiereId'>) => `${g.classeId}\u0000${g.matiereId}`;

/**
 * Les rangs de chaque grille, calculés sur `toutes` (les grilles du niveau
 * entier). `niveauDe` : classe → niveau. Rend, par grille, ses rangs par
 * période et par élève ; un élève sans moyenne n'est pas classé.
 */
export function rangsDesMoyennes(toutes: Grille[], niveauDe: Map<string, string>): Map<string, RangsDeLaGrille> {
  const periodes: Array<number | null> = [null, ...new Set(toutes.flatMap((g) => g.devoirs.map((d) => d.trimestre)).filter((r): r is number => r !== null))];
  const resultat = new Map<string, RangsDeLaGrille>();

  for (const trimestre of periodes) {
    const cle: CleDePeriode = trimestre === null ? '' : String(trimestre);
    // Les moyennes de chaque grille, sur cette période.
    const moyennes = toutes.map((g) => ({
      g,
      parEleve: [...moyennesDeLaGrille(g, (d) => Number(d.coefficient), trimestre)].flatMap(([personneId, m]) => (m ? [{ personneId, valeur: m.valeur, absent: false }] : []))
    }));

    // Le niveau : les grilles d'un même niveau et d'une même matière.
    const parNiveau = new Map<string, Array<{ personneId: string; valeur: number; absent: boolean }>>();
    for (const { g, parEleve } of moyennes) {
      const n = `${niveauDe.get(g.classeId) ?? g.classeId}\u0000${g.matiereId}`;
      parNiveau.set(n, [...(parNiveau.get(n) ?? []), ...parEleve]);
    }
    const rangsDuNiveau = new Map([...parNiveau].map(([n, copies]) => [n, { places: rangs(copies), sur: copies.length }]));

    for (const { g, parEleve } of moyennes) {
      const dansLaClasse = rangs(parEleve);
      const niveau = rangsDuNiveau.get(`${niveauDe.get(g.classeId) ?? g.classeId}\u0000${g.matiereId}`)!;
      const siens: Record<string, RangsDeLEleve> = {};
      for (const { personneId } of parEleve) {
        siens[personneId] = { classe: [dansLaClasse.get(personneId)!, parEleve.length], niveau: [niveau.places.get(personneId)!, niveau.sur] };
      }
      const k = cleDeLaGrille(g);
      resultat.set(k, { ...(resultat.get(k) ?? {}), [cle]: siens });
    }
  }
  return resultat;
}

export { cleDeLaGrille };

/**
 * **Le rang de la moyenne de toutes les matières** (*Mes classes*, Sadik,
 * 16 nov. 2026 : « en prépa, le rang compte plus que la note »). La moyenne
 * est celle de la carte (`moyenneIndicative`) : les moyennes de matière de
 * l'année, pondérées par une grille de coefficients de la filière, ou
 * simples (`null`). Un rang par grille offerte, l'écran lit celle qu'on a
 * choisie. Rend : élève → grille (`''` sans coefficients) → rangs.
 */
export function rangsDesMoyennesGlobales(
  toutes: Grille[],
  niveauDe: Map<string, string>,
  ponderations: Array<{ id: string; coefficients: Readonly<Record<string, number>> | null }>,
  /** Ce que reprennent les dispenses (0.04.15) : la moyenne de la matière dispensée est celle d'une autre. */
  reprises: { dispenses: Dispenses; reprises: Readonly<Record<string, string>> } = { dispenses: new Set(), reprises: {} }
): Map<string, Record<string, RangsDeLEleve>> {
  // Les moyennes de matière de l'année, par élève, et sa classe.
  const parEleve = new Map<string, { classeId: string; matieres: Array<{ matiereId: string; moyenne: number | null }> }>();
  for (const g of toutes) {
    for (const [personneId, m] of moyennesDeLaGrille(g, (d) => Number(d.coefficient))) {
      const e = parEleve.get(personneId) ?? { classeId: g.classeId, matieres: [] };
      e.matieres.push({ matiereId: g.matiereId, moyenne: m?.valeur ?? null });
      parEleve.set(personneId, e);
    }
  }
  for (const [personneId, e] of parEleve) {
    const moyenneDe = (m: string) => e.matieres.find((x) => x.matiereId === m)?.moyenne;
    for (const [dispensee, r] of lesReprises(reprises.dispenses, personneId, reprises.reprises, moyenneDe)) {
      const m = e.matieres.find((x) => x.matiereId === dispensee);
      if (!m) e.matieres.push({ matiereId: dispensee, moyenne: r.moyenne });
      else if (m.moyenne === null) m.moyenne = r.moyenne;
    }
  }

  const resultat = new Map<string, Record<string, RangsDeLEleve>>();
  for (const { id, coefficients } of ponderations) {
    const globales = [...parEleve].flatMap(([personneId, e]) => {
      const valeur = moyenneIndicative(e.matieres, coefficients);
      return valeur === null ? [] : [{ personneId, valeur, absent: false, classeId: e.classeId }];
    });
    const groupe = (cle: (c: (typeof globales)[number]) => string) => {
      const groupes = new Map<string, typeof globales>();
      for (const c of globales) groupes.set(cle(c), [...(groupes.get(cle(c)) ?? []), c]);
      return new Map([...groupes].flatMap(([, copies]) => {
        const places = rangs(copies);
        return copies.map((c) => [c.personneId, [places.get(c.personneId)!, copies.length] as Rang] as const);
      }));
    };
    const dansLaClasse = groupe((c) => c.classeId);
    const dansLeNiveau = groupe((c) => niveauDe.get(c.classeId) ?? c.classeId);
    for (const c of globales) {
      resultat.set(c.personneId, { ...(resultat.get(c.personneId) ?? {}), [id]: { classe: dansLaClasse.get(c.personneId)!, niveau: dansLeNiveau.get(c.personneId)! } });
    }
  }
  return resultat;
}
