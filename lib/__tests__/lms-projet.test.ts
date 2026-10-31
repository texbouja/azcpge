import { describe, expect, it } from 'vitest';
import { arbreDuProjet, cibleDansLeProjet, liensDePageEnTexte, estUneRacine, lireLeSommaire, normaliser, premierTitre, remonterALaRacine, type LecteurDeProjet } from '@/lib/lms/projet';

// Le projet en plusieurs pages (0.32.15, lot 1) : la syntaxe d'azprose,
// lue sans rien deviner, et qui ne lève jamais.

const lecteur = (fichiers: Record<string, string>): LecteurDeProjet => ({
  lire: async (c) => fichiers[`${c}.md`] ?? null,
  documents: async () => Object.keys(fichiers)
});

const racine = `---
type: cours
sommaire:
  - definitions
  - fichier: convergence
    titre: La convergence
  - annexes/rappels
  - absente
---
# Les suites réelles
`;

describe('le projet en plusieurs pages', () => {
  it('lit le sommaire : chaînes, objets, synonyme toc, imbrication', () => {
    expect(lireLeSommaire({ toc: ['a', { fichier: 'b', titre: 'B', sommaire: ['c'] }, 3, { titre: 'sans fichier' }] })).toEqual([
      { fichier: 'a', titre: null, enfants: [] },
      { fichier: 'b', titre: 'B', enfants: [{ fichier: 'c', titre: null, enfants: [] }] }
    ]);
    expect(lireLeSommaire({ type: 'cours' })).toEqual([]);
    expect(estUneRacine(racine)).toBe(true);
    expect(estUneRacine('# Sans en-tête')).toBe(false);
  });

  it('normalise les chemins, sans jamais sortir du dossier de la racine', () => {
    expect(normaliser('./annexes/rappels.md')).toBe('annexes/rappels');
    expect(normaliser('../voisin', 'annexes')).toBe('voisin');
    expect(normaliser('../../dehors', 'annexes')).toBeNull();
    expect(normaliser('  ')).toBeNull();
  });

  it('le titre : déclaré, sinon le premier # hors code, sinon le nom', async () => {
    expect(premierTitre('---\na: 1\n---\n```\n# pas un titre\n```\n## Deux\n# Un')).toBe('Un');
    const p = await arbreDuProjet(
      racine,
      lecteur({ 'index.md': racine, 'definitions.md': '# Définitions', 'convergence.md': '# Convergence', 'annexes/rappels.md': 'sans titre' })
    );
    expect(p.racine.titre).toBe('Les suites réelles');
    expect(p.racine.enfants.map((e) => [e.chemin, e.titre, e.trouvee])).toEqual([
      ['definitions', 'Définitions', true],
      ['convergence', 'La convergence', true],
      ['annexes/rappels', 'rappels', true],
      ['absente', 'absente', false]
    ]);
    // L'ordre de lecture : la racine, puis le sommaire ; l'introuvable n'y entre pas.
    expect(p.ordre.map((x) => x.chemin)).toEqual(['', 'definitions', 'convergence', 'annexes/rappels']);
  });

  it('une page porte son propre sommaire, relatif à son dossier ; un cycle ne boucle pas', async () => {
    const p = await arbreDuProjet(
      '---\nsommaire: [annexes/a]\n---\n# R',
      lecteur({ 'annexes/a.md': '---\nsommaire: [b, ../annexes/a]\n---\n# A', 'annexes/b.md': '---\nsommaire: [a]\n---\n# B' })
    );
    expect(p.ordre.map((x) => x.chemin)).toEqual(['', 'annexes/a', 'annexes/b']);
    expect(p.racine.enfants[0].enfants.map((e) => e.chemin)).toEqual(['annexes/b']);
  });

  it('un nom seul se résout s’il est unique dans le projet, jamais s’il est ambigu', async () => {
    const unique = await arbreDuProjet('---\nsommaire: [rappels]\n---\n', lecteur({ 'annexes/rappels.md': '# R' }));
    expect(unique.racine.enfants[0]).toMatchObject({ chemin: 'annexes/rappels', trouvee: true });
    const ambigu = await arbreDuProjet('---\nsommaire: [rappels]\n---\n', lecteur({ 'a/rappels.md': '', 'b/rappels.md': '' }));
    expect(ambigu.racine.enfants[0].trouvee).toBe(false);
  });

  it('la profondeur est bornée', async () => {
    const fichiers: Record<string, string> = {};
    for (let i = 1; i <= 12; i++) fichiers[`p${i}.md`] = `---\nsommaire: [p${i + 1}]\n---\n# ${i}`;
    const p = await arbreDuProjet('---\nsommaire: [p1]\n---\n', lecteur(fichiers), 3);
    expect(p.ordre.map((x) => x.chemin)).toEqual(['', 'p1', 'p2', 'p3']);
  });

  it('remonte à la racine par parent:, sans boucler', async () => {
    const fichiers: Record<string, string> = { 'index.md': racine, 'annexes/haut.md': '---\nparent: ../index\n---\n' };
    const lire = async (c: string) => fichiers[`${c}.md`] ?? null;
    expect(await remonterALaRacine('---\nparent: haut\n---\n', async (c) => lire(`annexes/${c}`).then((x) => x ?? lire(c)))).toBe('haut');
    expect(await remonterALaRacine('# Seule', lire)).toBeNull();
    expect(await remonterALaRacine('---\nparent: moi\n---\n', async () => '---\nparent: moi\n---\n')).toBe('moi');
  });

  it('un [[lien]] mène à sa page : chemin relatif, depuis la racine, ou nom unique', async () => {
    const p = await arbreDuProjet(racine, lecteur({ 'definitions.md': '', 'convergence.md': '', 'annexes/rappels.md': '' }));
    expect(cibleDansLeProjet(p, 'convergence', 'annexes/rappels')).toBe('convergence');
    expect(cibleDansLeProjet(p, 'rappels.md', '')).toBe('annexes/rappels');
    expect(cibleDansLeProjet(p, 'ailleurs', '')).toBeNull();
  });

  it('en texte, un lien de page se lit comme son libellé ou le titre de sa page ; une inclusion reste', () => {
    const titres: Record<string, string> = { convergence: 'La convergence' };
    expect(liensDePageEnTexte('[[convergence]], [[a|les annexes]], [[inconnue#Titre]], ![[figure.png]]', (c) => titres[c] ?? null)).toBe(
      'La convergence, les annexes, inconnue, ![[figure.png]]'
    );
  });
});
