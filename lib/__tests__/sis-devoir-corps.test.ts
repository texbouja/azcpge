import { describe, it, expect } from 'vitest';
import { faceMetierLisible } from '@/lib/sis/devoir-corps';

// Ce qu'un devoir dit de lui-même **au moment où on le programme** — et ce
// qu'il ne peut pas encore dire. Le barème se décide avec le sujet, pas avec
// la date ; l'exiger ici forçait à inventer un 20 qu'on aurait oublié.

const corps = (p: Record<string, unknown> = {}) => ({ matiereId: 'mathematiques', ...p });

describe('à la programmation, seule la matière est exigée', () => {
  it('une matière suffit ; le poids vaut un, le barème reste inconnu', () => {
    expect(faceMetierLisible(corps())).toEqual({
      ok: true,
      face: { matiereId: 'mathematiques', bareme: null, coefficient: '1' }
    });
  });

  // C'est elle qui range le devoir dans une colonne du bulletin ; sans elle il
  // n'irait nulle part.
  it('sans matière, refus nommé', () => {
    expect(faceMetierLisible({})).toMatchObject({ ok: false, erreur: 'matiere_manquante' });
  });

  // `null` dit « pas encore su ». Un 20 posé d'office dirait « su, et c'est 20 ».
  it('un barème vide n’est pas une faute — il est simplement pas encore su', () => {
    for (const vide of [undefined, null, '']) {
      expect(faceMetierLisible(corps({ bareme: vide }))).toMatchObject({ ok: true, face: { bareme: null } });
    }
  });
});

describe('ce qui est donné doit être un nombre', () => {
  it('un barème donné se garde', () => {
    expect(faceMetierLisible(corps({ bareme: '40' }))).toMatchObject({ ok: true, face: { bareme: '40' } });
  });

  it('un barème nul ou négatif se refuse', () => {
    expect(faceMetierLisible(corps({ bareme: '0' }))).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
    expect(faceMetierLisible(corps({ bareme: '-5' }))).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
  });

  it('ce qui n’est pas un nombre se refuse', () => {
    expect(faceMetierLisible(corps({ bareme: 'vingt' }))).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
    expect(faceMetierLisible(corps({ coefficient: 'lourd' }))).toMatchObject({
      ok: false,
      erreur: 'coefficient_invalide'
    });
  });

  // Un francophone tape la virgule ; la refuser ferait perdre une saisie juste.
  it('la virgule s’accepte comme le point', () => {
    expect(faceMetierLisible(corps({ bareme: '20,5' }))).toMatchObject({ ok: true, face: { bareme: '20.5' } });
  });

  it('un nombre passe aussi bien qu’une chaîne', () => {
    expect(faceMetierLisible(corps({ bareme: 40, coefficient: 3 }))).toMatchObject({
      ok: true,
      face: { bareme: '40', coefficient: '3' }
    });
  });

  it('un coefficient vide retombe sur un, il ne se refuse pas', () => {
    expect(faceMetierLisible(corps({ coefficient: '' }))).toMatchObject({ ok: true, face: { coefficient: '1' } });
  });
});
