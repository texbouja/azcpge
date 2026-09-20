import { describe, it, expect } from 'vitest';
import { faceJugeeLisible } from '@/lib/sis/devoir-corps';

// Ce que l'écran des devoirs décide, et rien d'autre : le poids, et le barème
// une fois su. La matière n'est pas ici — elle vit sur l'événement d'agenda,
// connue dès la programmation.

describe('le poids a un défaut, le barème attend', () => {
  it('rien de dit : le devoir pèse une fois, et rien d’autre n’est encore su', () => {
    expect(faceJugeeLisible({})).toEqual({
      ok: true,
      face: { bareme: null, coefficient: '1', noteMin20: null, noteMax20: null }
    });
  });

  // `null` dit « pas encore su ». Un 20 posé d'office dirait « su, et c'est 20 ».
  it('un barème vide n’est pas une faute', () => {
    for (const vide of [undefined, null, '']) {
      expect(faceJugeeLisible({ bareme: vide })).toMatchObject({ ok: true, face: { bareme: null } });
    }
  });

  it('un coefficient vide retombe sur un, il ne se refuse pas', () => {
    expect(faceJugeeLisible({ coefficient: '' })).toMatchObject({ ok: true, face: { coefficient: '1' } });
  });
});

describe('ce qui est donné doit être un nombre positif', () => {
  it('un barème donné se garde', () => {
    expect(faceJugeeLisible({ bareme: '40' })).toMatchObject({ ok: true, face: { bareme: '40' } });
  });

  it('nul ou négatif se refuse', () => {
    expect(faceJugeeLisible({ bareme: '0' })).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
    expect(faceJugeeLisible({ coefficient: '-2' })).toMatchObject({ ok: false, erreur: 'coefficient_invalide' });
  });

  it('ce qui n’est pas un nombre se refuse', () => {
    expect(faceJugeeLisible({ bareme: 'vingt' })).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
    expect(faceJugeeLisible({ coefficient: 'lourd' })).toMatchObject({
      ok: false,
      erreur: 'coefficient_invalide'
    });
  });

  // Un francophone tape la virgule ; la refuser ferait perdre une saisie juste.
  it('la virgule s’accepte comme le point', () => {
    expect(faceJugeeLisible({ bareme: '20,5' })).toMatchObject({ ok: true, face: { bareme: '20.5' } });
  });

  it('un nombre passe aussi bien qu’une chaîne', () => {
    expect(faceJugeeLisible({ bareme: 40, coefficient: 3 })).toMatchObject({
      ok: true,
      face: { bareme: '40', coefficient: '3' }
    });
  });
});

describe('la fourchette d’arrivée de l’harmonisation', () => {
  it('les deux bornes se gardent telles quelles', () => {
    expect(faceJugeeLisible({ noteMin20: '4', noteMax20: '18' })).toMatchObject({
      ok: true,
      face: { noteMin20: '4', noteMax20: '18' }
    });
  });

  // Une fourchette à moitié posée ne définit pas d'échelle, et l'accepter
  // laisserait l'harmonisation échouer sans qu'on sache pourquoi.
  it('une seule borne se refuse', () => {
    expect(faceJugeeLisible({ noteMin20: '4' })).toMatchObject({
      ok: false,
      erreur: 'fourchette_incomplete'
    });
    expect(faceJugeeLisible({ noteMax20: '18' })).toMatchObject({
      ok: false,
      erreur: 'fourchette_incomplete'
    });
  });

  it('une borne hors de 0–20 se refuse', () => {
    expect(faceJugeeLisible({ noteMin20: '4', noteMax20: '25' })).toMatchObject({
      ok: false,
      erreur: 'fourchette_invalide'
    });
  });

  // Inversée ou plate, elle renverrait tout le monde à la même note.
  it('inversée ou plate, elle se refuse', () => {
    expect(faceJugeeLisible({ noteMin20: '18', noteMax20: '4' })).toMatchObject({
      ok: false,
      erreur: 'fourchette_inversee'
    });
    expect(faceJugeeLisible({ noteMin20: '10', noteMax20: '10' })).toMatchObject({
      ok: false,
      erreur: 'fourchette_inversee'
    });
  });

  it('la virgule s’y accepte aussi', () => {
    expect(faceJugeeLisible({ noteMin20: '3,5', noteMax20: '17,5' })).toMatchObject({
      ok: true,
      face: { noteMin20: '3.5', noteMax20: '17.5' }
    });
  });

  // Les deux vides sont un état, pas une faute : le centre n'a pas décidé.
  it('les deux vides passent, et disent « pas encore décidé »', () => {
    expect(faceJugeeLisible({ noteMin20: '', noteMax20: '' })).toMatchObject({
      ok: true,
      face: { noteMin20: null, noteMax20: null }
    });
  });
});
