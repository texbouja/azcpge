import { describe, expect, it } from 'vitest';
import { ErreurDeContenu, formatsDe, lireLaPublication, lireLeSite, rangerLesPublications } from '../contenu';

const PDF = new Set(['livret_phone.pdf', 'livret_tablet.pdf', 'livret_print.pdf', 'sujets/suites_print.pdf', 'sujets/suites_phone.pdf', 'annexe.pdf']);

describe('les formats d’un document', () => {
  it('un par fichier trouvé, dans l’ordre téléphone, tablette, impression', () => {
    expect(formatsDe('livret', PDF).map((f) => f.format)).toEqual(['phone', 'tablet', 'print']);
    expect(formatsDe('sujets/suites', PDF)).toEqual([
      { format: 'phone', chemin: 'sujets/suites_phone.pdf' },
      { format: 'print', chemin: 'sujets/suites_print.pdf' }
    ]);
  });
  it('un PDF sans suffixe est un format unique', () => {
    expect(formatsDe('annexe', PDF)).toEqual([{ format: 'unique', chemin: 'annexe.pdf' }]);
  });
});

describe('une publication', () => {
  const source = [
    '---',
    'titre: Stage intensif',
    'surtitre: Décembre 2026',
    'rang: 2',
    'documents:',
    '  - titre: Le livret',
    '    fichier: livret',
    '  - section: Groupe 1',
    '    description: Suites',
    '    documents:',
    '      - titre: Suites numériques',
    '        fichier: sujets/suites',
    '---',
    '',
    'Le texte **Sur site**.',
    ''
  ].join('\n');

  it('la fiche, le texte Sur site, puis les documents hors section d’abord', () => {
    const p = lireLaPublication('stage', source, PDF);
    expect(p).toMatchObject({ id: 'stage', titre: 'Stage intensif', surtitre: 'Décembre 2026', rang: 2 });
    expect(p.texte?.trim()).toBe('Le texte **Sur site**.');
    expect(p.sections.map((s) => s.titre)).toEqual(['', 'Groupe 1']);
    expect(p.sections[1]).toMatchObject({ description: 'Suites', documents: [{ titre: 'Suites numériques', fichier: 'sujets/suites' }] });
  });

  it('sans corps, pas de texte Sur site', () => {
    expect(lireLaPublication('stage', '---\ntitre: T\n---\n\n', PDF).texte).toBeNull();
  });

  it('refuse un document sans PDF, un chemin qui sort du dossier, un nom de dossier hors règle', () => {
    expect(() => lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: X\n    fichier: absent\n---\n', PDF)).toThrow(ErreurDeContenu);
    expect(() => lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: X\n    fichier: ../livret\n---\n', PDF)).toThrow(/sort du dossier/);
    expect(() => lireLaPublication('Stage 1', source, PDF)).toThrow(ErreurDeContenu);
    expect(() => lireLaPublication('stage', 'pas de fiche', PDF)).toThrow(ErreurDeContenu);
  });
});

it('les publications, par rang puis par titre', () => {
  const p = (id: string, titre: string, rang: number) => ({ id, titre, rang, surtitre: null, description: null, texte: null, sections: [] });
  expect(rangerLesPublications([p('b', 'B', 1), p('c', 'A', 1), p('a', 'Z', 0)]).map((x) => x.id)).toEqual(['a', 'c', 'b']);
});

it('le site veut un nom', () => {
  expect(lireLeSite({ nom: 'Centre' })).toEqual({ nom: 'Centre', accueil: '/', langue: 'fr', couleur: null, icone: null });
  expect(() => lireLeSite({})).toThrow(ErreurDeContenu);
});
