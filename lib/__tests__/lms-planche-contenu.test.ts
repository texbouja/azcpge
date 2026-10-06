import { describe, expect, it, vi } from 'vitest';

// 0.22.8 : les trois contenus d'une planche — lus, cumulés, composés.

vi.mock('@/lib/lms/acces', () => ({}));
vi.mock('@/lib/lms/planche', () => ({ lesPlanches: vi.fn() }));
vi.mock('@/lib/lms/fichiers', () => ({ lireNoeuds: vi.fn() }));
vi.mock('@/lib/wopi/files', () => ({ downloadFileBlob: vi.fn() }));

const { contenuDeLaPlanche, texteDeLaPlanche } = await import('@/lib/lms/planche-contenu');
const { composerLesEnonces, renommerLeDepot } = await import('@/lib/lms/enonces');
const { enoncesEnTypst, texteDesEnonces } = await import('@/lib/sis/planche');

const riche = (texte: string) => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: texte }] }] });

describe('les contenus d’une planche', () => {
  it('une ligne d’avant 0113 se lit par son mode', () => {
    expect(contenuDeLaPlanche({ mode: 'markdown', source: '## A', fichier: null, fichierNom: null })).toMatchObject({ riche: null, markdown: '## A' });
    expect(contenuDeLaPlanche({ mode: 'riche', source: '{"type":"doc"}', fichier: null, fichierNom: null })).toMatchObject({ riche: '{"type":"doc"}', markdown: null });
  });

  it('les colonnes l’emportent sur le repli', () => {
    expect(contenuDeLaPlanche({ mode: 'fichier', source: null, riche: '{"type":"doc"}', markdown: '## B', fichier: 'n1', fichierNom: 'f.pdf' })).toEqual({
      riche: '{"type":"doc"}',
      markdown: '## B',
      fichier: 'n1',
      fichierNom: 'f.pdf'
    });
  });

  it('le texte : le riche d’abord, puis le Markdown ; un onglet vide ne laisse pas de trou', () => {
    expect(texteDeLaPlanche({ riche: riche('Introduction.'), markdown: '## Exercice' })).toBe('Introduction.\n\n## Exercice');
    expect(texteDeLaPlanche({ riche: '{"type":"doc","content":[]}', markdown: '## Seul' })).toBe('## Seul');
    expect(texteDeLaPlanche({ riche: riche('Seul.'), markdown: '  ' })).toBe('Seul.');
    expect(texteDeLaPlanche({ riche: null, markdown: null })).toBe('');
  });
});

describe('le texte et le fichier, ensemble', () => {
  const depot = { enonces: { chemin: '/depot.png', pages: null }, fichiers: { 'depot.png': Buffer.from('x') } };

  it('l’un, l’autre, les deux, ou rien', () => {
    expect(composerLesEnonces('', null)).toBeNull();
    expect(composerLesEnonces('## A', null)).toEqual({ enonces: '## A' });
    expect(composerLesEnonces('', depot)).toBe(depot);
    expect(composerLesEnonces('## A', depot)).toEqual({ enonces: { texte: '## A', depot: { chemin: '/depot.png', pages: null } }, fichiers: depot.fichiers });
  });

  it('un dépôt refusé l’est pour la planche', () => {
    expect(composerLesEnonces('## A', { refus: 'fichier_non_pris' })).toEqual({ refus: 'fichier_non_pris' });
  });

  it('renommé, le dépôt suit son nouveau nom, texte compris', () => {
    const fichiers: Record<string, Buffer> = {};
    const lus = composerLesEnonces('## A', depot)!;
    expect(renommerLeDepot(lus as never, () => 'depot-3.png', fichiers)).toEqual({ texte: '## A', depot: { chemin: '/depot-3.png', pages: null } });
    expect(Object.keys(fichiers)).toEqual(['depot-3.png']);
  });

  it('Typst compose le texte, puis le fichier', () => {
    const e = { texte: '## A', depot: { chemin: '/depot.png', pages: null } };
    expect(texteDesEnonces(e)).toBe('## A');
    const source = enoncesEnTypst(e, true);
    expect(source.indexOf('cmarker.render')).toBeLessThan(source.indexOf('image("/depot.png"'));
  });
});
