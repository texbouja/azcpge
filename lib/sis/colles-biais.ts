/**
 * **Le biais des colleurs** (chantier 0.22.20 ; Sadik, 29 nov. 2026 : « les
 * colleurs d'une même matière ne suivent pas la même échelle de notation »).
 *
 * Une note de colle se lit comme le niveau de l'élève dans la matière, plus
 * le biais de son colleur. Les deux s'estiment ensemble, par moindres carrés,
 * sur toutes les notes d'une matière, d'un niveau et d'un trimestre : un
 * colleur se compare à ses collègues **sur les mêmes élèves**, que la
 * rotation des groupes lui fait partager. Un colleur qui n'a eu que de bons
 * élèves n'est donc pas pris pour généreux — l'échelle min–max d'un colleur,
 * écartée, l'aurait été (journal du 29 nov.).
 *
 * - Les biais sont **centrés** (pondérés par le nombre de notes) : la
 *   moyenne de la matière ne bouge pas.
 * - Un biais se **réduit** pour qui a peu de notes : × n / (n + 10).
 * - Un colleur qui ne partage aucun élève avec un collègue n'est **pas
 *   mesurable** : son biais vaut zéro (garde-fou, 29 nov.).
 *
 * La note ajustée est la note sur 20 moins le biais ; la colle garde sa note,
 * seule la moyenne prend l'ajustée. Pur.
 */

/** La réduction : un biais mesuré sur n notes compte pour n / (n + REDUCTION). */
export const REDUCTION = 10;
const ITERATIONS = 100;

export interface NoteObservee {
  eleve: string;
  colleur: string;
  sur20: number;
}

export interface BiaisDuColleur {
  colleur: string;
  /** Ce qui s'ôte de ses notes : le biais mesuré, réduit. */
  biais: number;
  /** Le biais mesuré, avant réduction. */
  mesure: number;
  notes: number;
  /** Faux quand il ne partage aucun élève avec un collègue : rien ne se mesure. */
  mesurable: boolean;
}

const auCentieme = (n: number) => Math.round(n * 100) / 100;

/** Les groupes de colleurs reliés par des élèves communs. Pur. */
export function colleursRelies(notes: NoteObservee[]): string[][] {
  const parent = new Map<string, string>();
  const racine = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (const n of notes) {
    const a = racine(`c:${n.colleur}`);
    const b = racine(`e:${n.eleve}`);
    if (a !== b) parent.set(a, b);
  }
  const groupes = new Map<string, Set<string>>();
  for (const n of notes) {
    const r = racine(`c:${n.colleur}`);
    groupes.set(r, (groupes.get(r) ?? new Set()).add(n.colleur));
  }
  return [...groupes.values()].map((g) => [...g].sort());
}

/** Les biais des colleurs d'une matière, d'un niveau, d'un trimestre. Pur. */
export function biaisDesColleurs(notes: NoteObservee[]): Map<string, BiaisDuColleur> {
  const r = new Map<string, BiaisDuColleur>();
  const compte = new Map<string, number>();
  for (const n of notes) compte.set(n.colleur, (compte.get(n.colleur) ?? 0) + 1);

  for (const groupe of colleursRelies(notes)) {
    const dans = new Set(groupe);
    const obs = notes.filter((n) => dans.has(n.colleur));
    if (groupe.length < 2) {
      for (const c of groupe) r.set(c, { colleur: c, biais: 0, mesure: 0, notes: compte.get(c) ?? 0, mesurable: false });
      continue;
    }
    const biais = new Map<string, number>();
    for (let i = 0; i < ITERATIONS; i++) {
      const parEleve = new Map<string, [number, number]>();
      for (const o of obs) {
        const s = parEleve.get(o.eleve) ?? [0, 0];
        parEleve.set(o.eleve, [s[0] + o.sur20 - (biais.get(o.colleur) ?? 0), s[1] + 1]);
      }
      const parColleur = new Map<string, [number, number]>();
      for (const o of obs) {
        const [s, k] = parEleve.get(o.eleve)!;
        const t = parColleur.get(o.colleur) ?? [0, 0];
        parColleur.set(o.colleur, [t[0] + o.sur20 - s / k, t[1] + 1]);
      }
      const total = [...parColleur.values()].reduce((x, [, k]) => x + k, 0);
      const centre = [...parColleur.values()].reduce((x, [s]) => x + s, 0) / total;
      for (const [c, [s, k]] of parColleur) biais.set(c, s / k - centre);
    }
    for (const c of groupe) {
      const n = compte.get(c) ?? 0;
      const mesure = biais.get(c) ?? 0;
      r.set(c, { colleur: c, biais: auCentieme((mesure * n) / (n + REDUCTION)), mesure: auCentieme(mesure), notes: n, mesurable: true });
    }
  }
  return r;
}

/** La note sur 20 ajustée : le biais ôté, dans [0, 20]. Pur. */
export function noteAjustee(sur20: number, biais: number): number {
  return auCentieme(Math.min(20, Math.max(0, sur20 - biais)));
}
