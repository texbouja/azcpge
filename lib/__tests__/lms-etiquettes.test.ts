import { describe, expect, it } from 'vitest';
import { cleDEtiquette, etiquettesDuTexte, tempsDeLecture } from '@/lib/lms/etiquettes';

const libelles = (t: string) => etiquettesDuTexte(t).map((e) => e.libelle);

describe('les étiquettes d’un article (0.36)', () => {
  it('celles du texte, chacune une fois', () => expect(libelles('Révisions #suites et #oral.\n#suites encore')).toEqual(['suites', 'oral']));
  it('un titre Markdown n’en est pas une', () => expect(libelles('# Titre\n## Sous-titre\n#vrai')).toEqual(['vrai']));
  it('ni le code, ni les formules, ni l’adresse d’un lien, ni un mot collé', () =>
    expect(libelles('`#code` $a\\#b$ [lien](https://x.ma/#ancre) mot#colle\n```\n#bloc\n```\n(#entre)')).toEqual(['entre']));
  it('l’en-tête : une liste ou une chaîne, avant le texte', () => {
    expect(libelles('---\ntags: [Séries, oral]\n---\n#suites')).toEqual(['Séries', 'oral', 'suites']);
    expect(libelles('---\ntags: concours, X-ENS\n---\ntexte')).toEqual(['concours', 'X-ENS']);
  });
  it('sans casse ni accents : la même étiquette', () => {
    expect(cleDEtiquette('#Séries')).toBe('series');
    expect(etiquettesDuTexte('#Séries puis #series')).toEqual([{ cle: 'series', libelle: 'Séries' }]);
  });
  it('les chiffres, le tiret, la barre ; pas de tiret final', () => expect(libelles('#oral/X-ENS #mp2 #fin- ')).toEqual(['oral/X-ENS', 'mp2', 'fin']));
  it('une étiquette commence par une lettre', () => expect(libelles('#1 #_x #42abc')).toEqual([]));
  it('un en-tête illisible ne casse rien', () => expect(libelles('---\ntags: [a\n---\n#b')).toEqual(['b']));
});

describe('le temps de lecture (0.36)', () => {
  it('une minute au moins', () => expect(tempsDeLecture('Bonjour.')).toBe(1));
  it('deux cents mots à la minute, l’en-tête et les formules hors compte', () =>
    expect(tempsDeLecture(`---\ntags: [a]\n---\n${'mot '.repeat(600)}$$${'x '.repeat(500)}$$`)).toBe(3));
});
