import { describe, expect, it } from 'vitest';
import { separerEntete, sansEntete, typeDuDocument } from '@/lib/lms/entete';

describe('l’en-tête YAML (0.32.7)', () => {
  it('se sépare du corps ; il se relit tel qu’écrit', () => {
    const texte = '---\ntype: cours\ntitre: Suites\n---\n# Les suites\n\nTexte.';
    const { entete, corps } = separerEntete(texte);
    expect(entete?.donnees).toEqual({ type: 'cours', titre: 'Suites' });
    expect(corps).toBe('# Les suites\n\nTexte.');
    expect(entete!.brut + corps).toBe(texte);
  });

  it('se ferme aussi par « ... » ; sans fermeture, pas d’en-tête', () => {
    expect(separerEntete('---\ntype: ds\n...\nCorps').entete?.donnees).toEqual({ type: 'ds' });
    expect(separerEntete('---\n\nUn filet, puis du texte.').entete).toBeNull();
    expect(separerEntete('Texte\n---\ntype: ds\n---').entete).toBeNull();
  });

  it('un YAML fautif reste un en-tête, avec son erreur et sa ligne', () => {
    const { entete, corps } = separerEntete('---\ntype: [cours\n---\nCorps');
    expect(entete?.donnees).toBeNull();
    expect(entete?.erreur?.message).toBeTruthy();
    expect(corps).toBe('Corps');
    expect(separerEntete('---\n- a\n- b\n---\n').entete?.erreur?.message).toMatch(/table/);
  });

  it('le type connu se lit ; un autre, non', () => {
    expect(typeDuDocument('---\ntype: banque\n---\n')).toBe('banque');
    expect(typeDuDocument('---\ntype: roman\n---\n')).toBeNull();
    expect(typeDuDocument('# Sans en-tête')).toBeNull();
    expect(sansEntete('---\ntype: dl\n---\nA')).toBe('A');
  });
});

describe('une indentation à la tabulation (0.62)', () => {
  it('se lit comme deux espaces, une liste par sa propre marge', () => {
    const { entete } = separerEntete('---\nauteur:\n   - A\n   - B\ncontributeurs:\n\t- C\n\t- D\n---\nTexte');
    expect(entete?.erreur).toBeNull();
    expect(entete?.donnees).toEqual({ auteur: ['A', 'B'], contributeurs: ['C', 'D'] });
  });
});
