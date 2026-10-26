import { describe, expect, it } from 'vitest';
import { idDeLaMatiere, lesSujets, lireLaFiche, type NoeudLu } from '@/lib/lms/sujets';

/** **Les sujets de concours** (0.64) : un dossier par sujet, sa fiche dans `Sujet.md`, ses PDF. */
const FICHE = '---\nconcours: X-ENS\nfiliere: MP\nsession: 2026\nepreuve: Maths A\ntitre: Hausdorffien\nredacteur: Boujaida.Sadik@mpstar.ma\nchapitres:\n  - Réduction\n---\n';

describe('la fiche', () => {
  it('se lit dans l’en-tête ; le rédacteur est une adresse, en minuscules', () => {
    const lu = lireLaFiche('d1', 'mathematiques', `${FICHE}\n## Partie A\n`)!;
    expect(lu.fiche).toMatchObject({ concours: 'X-ENS', filiere: 'MP', session: 2026, epreuve: 'Maths A', redacteur: 'boujaida.sadik@mpstar.ma', chapitres: ['Réduction'] });
    expect(lu.corps).toBe('## Partie A');
  });

  it('le résumé se lit, sur plusieurs lignes ; absent, il est nul (0.64.1)', () => {
    const avec = FICHE.replace('titre: Hausdorffien\n', 'titre: Hausdorffien\nresume: >\n  Le hausdorffien\n  d’une matrice complexe.\n');
    expect(lireLaFiche('d', 'm', avec)!.fiche.resume).toBe('Le hausdorffien d’une matrice complexe.');
    expect(lireLaFiche('d', 'm', FICHE)!.fiche.resume).toBeNull();
  });

  it('sans concours, épreuve ou session, ce n’est pas un sujet', () => {
    expect(lireLaFiche('d', 'm', '---\nconcours: X\nepreuve: A\n---\n')).toBeNull();
    expect(lireLaFiche('d', 'm', '---\nconcours: X\nsession: 2026\n---\n')).toBeNull();
    expect(lireLaFiche('d', 'm', 'Sans en-tête')).toBeNull();
  });

  it('un rédacteur qui n’est pas une adresse ne se garde pas', () => {
    expect(lireLaFiche('d', 'm', '---\nconcours: X\nsession: 2026\nepreuve: A\nredacteur: Sadik\n---\n')!.fiche.redacteur).toBeNull();
  });
});

describe("l'arbre de Files", () => {
  const n = (id: string, name: string, parentId: string, blob = false): NoeudLu => ({ id, name, parentId, blobId: blob ? `b-${id}` : null, type: name.endsWith('.pdf') ? 'application/pdf' : null });
  const noeuds = [
    n('m', 'Mathématiques', 'r'),
    n('p', 'Physique', 'r'),
    n('s1', 'X-ENS 2026 — Maths A', 'm'),
    n('s1md', 'Sujet.md', 's1', true),
    n('s1c', 'Corrigé.pdf', 's1', true),
    n('s1e', 'Énoncé.pdf', 's1', true),
    n('s1i', 'figure.png', 's1', true),
    n('s2', 'CCMP 2025 — Maths 1', 'm'),
    n('s2md', 'Sujet.md', 's2', true),
    n('s2e', 'Énoncé.pdf', 's2', true),
    n('s3', 'Brouillon', 'm'),
    n('s3e', 'Énoncé.pdf', 's3', true),
  ];
  const textes: Record<string, string> = {
    s1md: `${FICHE}\n**1.** Question.\n`,
    s2md: '---\nconcours: CCMP\nsession: 2025\nepreuve: Maths 1\n---\n',
  };

  it('une matière par dossier qui porte un sujet ; un sujet par dossier qui porte une fiche', async () => {
    const m = await lesSujets('r', noeuds, async (x) => textes[x.id] ?? null);
    expect(m.map((x) => [x.id, x.nom])).toEqual([['mathematiques', 'Mathématiques']]);
    expect(m[0].sujets.map((s) => s.fiche.id)).toEqual(['s1', 's2']);
  });

  it('Sur site si la fiche a un corps ; les PDF, dans l’ordre de leurs noms', async () => {
    const [s1, s2] = (await lesSujets('r', noeuds, async (x) => textes[x.id] ?? null))[0].sujets;
    expect(s1.surSite).toBe('s1md');
    expect(s1.fichiers.map((f) => f.nom)).toEqual(['Corrigé.pdf', 'Énoncé.pdf']);
    expect(s2.surSite).toBeNull();
    expect(s2.fichiers.map((f) => f.nom)).toEqual(['Énoncé.pdf']);
  });

  it("l'identifiant d'une matière : sans accents ni espaces", () => {
    expect(idDeLaMatiere('Mathématiques')).toBe('mathematiques');
    expect(idDeLaMatiere('Sciences de l’ingénieur')).toBe('sciences_de_l_ingenieur');
  });
});
