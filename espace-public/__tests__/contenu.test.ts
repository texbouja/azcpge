import { describe, expect, it } from 'vitest';
import { ErreurDeContenu, formatsDe, lireLaPublication, lireLeSite, rangerLesPublications } from '../contenu';

const PDF = new Set(['presentation.md', 'cours.md', 'cours_print.pdf', 'livret_phone.pdf', 'livret_tablet.pdf', 'livret_print.pdf', 'sujets/suites_print.pdf', 'sujets/suites_phone.pdf', 'annexe.pdf']);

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
    '  - titre: Présentation',
    '    fichier: presentation.md',
    '  - titre: Le livret',
    '    fichier: livret',
    '  - section: Groupe 1',
    '    description: Suites',
    '    documents:',
    '      - titre: Suites numériques',
    '        fichier: sujets/suites',
    '---',
    ''
  ].join('\n');

  it('la fiche, puis les documents hors section d’abord', () => {
    const p = lireLaPublication('stage', source, PDF);
    expect(p).toMatchObject({ id: 'stage', titre: 'Stage intensif', surtitre: 'Décembre 2026', rang: 2 });
    expect(p.sections.map((s) => s.titre)).toEqual(['', 'Groupe 1']);
    expect(p.sections[0].documents.map((d) => [d.titre, d.texte, d.formats.length])).toEqual([
      ['Présentation', 'presentation.md', 0],
      ['Le livret', null, 3]
    ]);
    expect(p.sections[1]).toMatchObject({ description: 'Suites', documents: [{ titre: 'Suites numériques', fichier: 'sujets/suites' }] });
  });

  it('un texte Sur site garde ses PDF du même nom', () => {
    const p = lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: Cours\n    fichier: cours.md\n---\n', PDF);
    expect(p.sections[0].documents[0]).toMatchObject({ fichier: 'cours', texte: 'cours.md', formats: [{ format: 'print', chemin: 'cours_print.pdf' }] });
  });

  it('un accueil : son texte, ses téléchargements, le titre de la page des documents', () => {
    const p = lireLaPublication('stage', '---\ntitre: T\naccueil: presentation.md\npage_des_documents: Le programme\ntelechargements:\n  - titre: Le livret\n    fichier: livret\n---\n', PDF);
    expect(p).toMatchObject({ accueil: 'presentation.md', pageDesDocuments: 'Le programme', telechargements: [{ titre: 'Le livret', fichier: 'livret' }] });
    expect(p.telechargements[0].formats).toHaveLength(3);
    expect(lireLaPublication('stage', '---\ntitre: T\n---\n', PDF)).toMatchObject({ accueil: null, telechargements: [], pageDesDocuments: 'Documents' });
  });

  it('refuse un accueil absent, un téléchargement sans PDF, des téléchargements sans accueil', () => {
    expect(() => lireLaPublication('stage', '---\ntitre: T\naccueil: absent.md\n---\n', PDF)).toThrow(/accueil/);
    expect(() => lireLaPublication('stage', '---\ntitre: T\naccueil: presentation.md\ntelechargements:\n  - titre: X\n    fichier: presentation.md\n---\n', PDF)).toThrow(/PDF/);
    expect(() => lireLaPublication('stage', '---\ntitre: T\ntelechargements:\n  - titre: X\n    fichier: livret\n---\n', PDF)).toThrow(/accueil/);
  });

  it('la fiche n’a pas de corps : le texte va dans un document', () => {
    expect(() => lireLaPublication('stage', '---\ntitre: T\n---\n\nUn texte.\n', PDF)).toThrow(/document/);
  });

  it('refuse un document sans PDF, un chemin qui sort du dossier, un nom de dossier hors règle', () => {
    expect(() => lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: X\n    fichier: absent\n---\n', PDF)).toThrow(ErreurDeContenu);
    expect(() => lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: X\n    fichier: ../livret\n---\n', PDF)).toThrow(/sort du dossier/);
    expect(() => lireLaPublication('stage', '---\ntitre: T\ndocuments:\n  - titre: X\n    fichier: absent.md\n---\n', PDF)).toThrow(/n'existe pas/);
    expect(() => lireLaPublication('Stage 1', source, PDF)).toThrow(ErreurDeContenu);
    expect(() => lireLaPublication('stage', 'pas de fiche', PDF)).toThrow(ErreurDeContenu);
  });
});

it('les publications, par rang puis par titre', () => {
  const p = (id: string, titre: string, rang: number) => ({ id, titre, rang, surtitre: null, description: null, accueil: null, telechargements: [], pageDesDocuments: 'Documents', sections: [] });
  expect(rangerLesPublications([p('b', 'B', 1), p('c', 'A', 1), p('a', 'Z', 0)]).map((x) => x.id)).toEqual(['a', 'c', 'b']);
});

it('le site veut un nom', () => {
  expect(lireLeSite({ nom: 'Centre' })).toEqual({ nom: 'Centre', accueil: '/', langue: 'fr', couleur: null, icone: null });
  expect(() => lireLeSite({})).toThrow(ErreurDeContenu);
});
