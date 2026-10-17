import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { comparerLesPlanches, lireAvantPropos, lesAnnees, lesFichiersDuRecueil, lesMatieres, leRecueil, leRecueilDeLaMatiere, lirePlanche, notesDesTemoignages } from '@/lib/lms/temoignages';

/** **Les témoignages des oraux** (0.39) : le recueil de chaque session, lu dans `data/temoignages/`. */
const CHAPITRES = new Set(
  ['data/programmes/math-mpsi-mp2i.md', 'data/programmes/math-mp-mpi.md'].flatMap((f) =>
    readFileSync(f, 'utf8').split('\n').filter((l) => l.startsWith('## ') && !l.includes('Comment lire')).map((l) => l.slice(3).trim())
  )
);

describe('le recueil', () => {
  it('connaît 2026 et 2025, la plus récente en tête', () => {
    expect(lesAnnees()).toEqual(['2026', '2025']);
  });

  it("2025 : l'avant-propos, sans adresse, et les quarante-cinq planches de maths", () => {
    const r = leRecueil('2025')!;
    expect(r.avantPropos?.titre).toBe('Retour sur les oraux X–ENS 2025 — Filière MP');
    expect(r.avantPropos?.contributeurs).toHaveLength(23);
    expect(r.avantPropos?.auteurs).toEqual(['Adam Bennaceur et Yassine Kamal (mathématiques)']);
    expect(r.avantPropos?.texte).not.toMatch(/@/);
    expect(r.planches).toHaveLength(45);
    expect(r.planches.flatMap((p) => p.fiche.notes)).toHaveLength(44);
    // Énoncés et témoignages seuls : aucun corrigé, aucune commande LaTeX restée en texte.
    expect(r.planches.every((p) => !/\\(solution|begin\{x|item|textbf|og|fg)\b/.test(p.texte))).toBe(true);
  });

  it("2026 : l'avant-propos, ses contributeurs, et les quarante planches de maths", () => {
    const r = leRecueil('2026')!;
    expect(r.avantPropos?.contributeurs).toHaveLength(10);
    expect(r.avantPropos?.texte).not.toMatch(/@/);
    expect(r.planches).toHaveLength(40);
    expect(r.planches[0].fiche.concours).toBe('X');
  });

  it("auteur : un nom, ou une liste de noms", () => {
    expect(lireAvantPropos('---\nauteur:\n  - A\n  - B\n---\nTexte', '2025').auteurs).toEqual(['A', 'B']);
    expect(lireAvantPropos('---\nauteur: A\n---\nTexte', '2025').auteurs).toEqual(['A']);
    expect(lireAvantPropos('Texte', '2025').auteurs).toEqual([]);
  });

  it('chaque chapitre est un titre des programmes officiels, mot pour mot', () => {
    for (const p of lesAnnees().flatMap((a) => leRecueil(a)!.planches)) for (const c of p.fiche.chapitres) expect(CHAPITRES.has(c), `${p.fiche.id} : ${c}`).toBe(true);
  });

  it('une année qui n’existe pas, ou mal écrite, n’a pas de recueil', () => {
    expect(leRecueil('1999')).toBeNull();
    expect(leRecueil('../etc')).toBeNull();
  });
});

describe('par matière (0.60)', () => {
  it('les mathématiques, seule matière pour l’instant', () => {
    expect(lesMatieres()).toEqual([{ id: 'mathematiques', nom: 'Mathématiques' }]);
  });

  it('une section par année, et les planches de toutes les années, chacune avec la sienne', () => {
    const r = leRecueilDeLaMatiere('mathematiques')!;
    expect(r.annees.map((a) => a.annee)).toEqual(lesAnnees());
    expect(r.annees[0].avantPropos?.contributeurs).toHaveLength(10);
    expect(r.planches).toHaveLength(85);
    expect(r.planches.slice(0, 40).every((p) => p.fiche.annee === '2026')).toBe(true);
    expect(r.planches.slice(40).every((p) => p.fiche.annee === '2025')).toBe(true);
    expect(r.planches.every((p) => p.fiche.matiere === 'mathematiques')).toBe(true);
  });

  it('une matière sans planche n’a pas de recueil', () => {
    expect(leRecueilDeLaMatiere('physique')).toBeNull();
  });
});

describe('une planche', () => {
  it('ses témoignages se comptent par leur encadré, et leur titre est la note', () => {
    expect(notesDesTemoignages('Énoncé.\n\n> [!temoignage]- 14/20\n> Bien.\n\n> [!temoignage]- 13,6/20\n')).toEqual(['14/20', '13,6/20']);
  });

  it('sans concours ni épreuve, elle n’est pas une planche', () => {
    expect(lirePlanche('x', '---\nnumero: 1\n---\nÉnoncé', '2026')).toBeNull();
  });

  it("l'X d'abord, puis les ENS ; l'épreuve, puis le numéro", () => {
    const f = (concours: string, epreuve: string, numero: number) => ({ id: '', annee: '2026', matiere: 'mathematiques', session: 2026, concours, epreuve, precision: null, numero, chapitres: [], notes: [] });
    const triees = [f('ENS', 'Maths L', 2), f('X', 'Maths X', 10), f('ENS', 'Maths L', 1), f('X', 'Maths X', 2)].sort(comparerLesPlanches);
    expect(triees.map((p) => `${p.epreuve} ${p.numero}`)).toEqual(['Maths X 2', 'Maths X 10', 'Maths L 1', 'Maths L 2']);
  });
});

describe('la copie dans Files', () => {
  it("l'avant-propos et chaque planche, sous un nom unique, le fichier du dépôt tel quel", () => {
    const f = lesFichiersDuRecueil('2026');
    expect(f).toHaveLength(41);
    expect(f[0].nom).toBe('Avant-propos.md');
    expect(new Set(f.map((x) => x.nom)).size).toBe(41);
    expect(f.find((x) => x.cle === '2026/maths-x-04')?.nom).toBe('Maths X — 04.md');
    expect(f.every((x) => x.brut.startsWith('---\n'))).toBe(true);
  });
});

describe('la copie de Files, source (0.61)', () => {
  it('un texte corrigé dans Files remplace celui du dépôt, sa fiche relue', async () => {
    const { avecLaCopie } = await import('@/lib/lms/temoignages');
    const r = leRecueilDeLaMatiere('mathematiques')!;
    const p = r.planches.find((x) => x.fiche.annee === '2025' && x.fiche.id === 'maths-x-04')!;
    const corrige = `---\nsession: 2025\nconcours: X\nepreuve: Maths X\nnumero: 4\nchapitres:\n  - Polynômes et fractions rationnelles\n---\n\nÉnoncé corrigé.`;
    const lu = avecLaCopie(r, new Map([['2025/maths-x-04', corrige]]));
    const q = lu.planches.find((x) => x.fiche.annee === '2025' && x.fiche.id === 'maths-x-04')!;
    expect(q.texte).toBe('Énoncé corrigé.');
    expect(q.fiche.chapitres).toEqual(['Polynômes et fractions rationnelles']);
    expect(q.fiche.matiere).toBe('mathematiques');
    expect(lu.planches).toHaveLength(r.planches.length);
    expect(p.texte).not.toBe('Énoncé corrigé.');
  });

  it('un texte illisible comme planche garde celui du dépôt ; sans copie, rien ne change', async () => {
    const { avecLaCopie } = await import('@/lib/lms/temoignages');
    const r = leRecueilDeLaMatiere('mathematiques')!;
    expect(avecLaCopie(r, new Map())).toBe(r);
    const lu = avecLaCopie(r, new Map([['2026/maths-x-01', 'pas d’en-tête']]));
    expect(lu.planches.find((x) => x.fiche.annee === '2026' && x.fiche.id === 'maths-x-01')!.texte).toBe(r.planches.find((x) => x.fiche.annee === '2026' && x.fiche.id === 'maths-x-01')!.texte);
  });
});
