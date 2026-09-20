import { describe, it, expect } from 'vitest';
import { faceMetierLisible } from '@/lib/sis/devoir-corps';

// Un devoir naît avec sa face métier. Une entrée sans barème serait une entrée
// qu'il faudrait aller compléter ailleurs, et rien ne garantirait qu'on y aille.

const corps = (p: Record<string, unknown> = {}) => ({ matiereId: 'maths', bareme: '20', ...p });

describe('ce qu’un devoir doit dire de lui-même', () => {
  it('une matière, un barème, et le coefficient vaut un par défaut', () => {
    const r = faceMetierLisible(corps());
    expect(r).toEqual({ ok: true, face: { matiereId: 'maths', bareme: '20', coefficient: '1' } });
  });

  it('sans matière, refus nommé', () => {
    expect(faceMetierLisible({ bareme: '20' })).toMatchObject({ ok: false, erreur: 'matiere_manquante' });
  });

  // « Sur combien » ne se devine pas : supposer 20 rangerait un jour une copie
  // sur 40 à moitié de ce qu'elle vaut.
  it('sans barème, refus nommé — et surtout pas un défaut', () => {
    expect(faceMetierLisible({ matiereId: 'maths' })).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
  });

  it('un barème nul ou négatif ne divise rien', () => {
    expect(faceMetierLisible(corps({ bareme: '0' }))).toMatchObject({ ok: false });
    expect(faceMetierLisible(corps({ bareme: '-5' }))).toMatchObject({ ok: false });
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

  it('ce qui n’est pas un nombre se refuse', () => {
    expect(faceMetierLisible(corps({ bareme: 'vingt' }))).toMatchObject({ ok: false, erreur: 'bareme_invalide' });
    expect(faceMetierLisible(corps({ coefficient: 'lourd' }))).toMatchObject({
      ok: false,
      erreur: 'coefficient_invalide'
    });
  });

  it('un coefficient vide retombe sur un, il ne se refuse pas', () => {
    expect(faceMetierLisible(corps({ coefficient: '' }))).toMatchObject({ ok: true, face: { coefficient: '1' } });
  });
});
