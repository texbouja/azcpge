import { describe, it, expect } from 'vitest';
import { STATUTS, seSaisit, statutAffiche, statutAStocker, statutParDefaut } from '@/lib/sis/cursus';

/**
 * Le statut dit où en est un élève dans sa prépa. Il **se stocke** depuis le
 * 23 sept. 2026 : c'est un champ éditable à valeur par défaut, non plus une
 * déduction tirée de la classe.
 */
describe('le statut se stocke, il ne se déduit plus', () => {
  it('ce qui est en base s’affiche tel quel', () => {
    expect(statutAffiche(1, '1/2')).toBe('1/2');
    expect(statutAffiche(2, '5/2')).toBe('5/2');
    expect(statutAffiche(2, '7/2')).toBe('7/2');
  });

  // Le renversement du 19 sept. : on ne devinait rien, donc `statutAffiche(2, null)`
  // rendait `null` et l'écran restait muet. La valeur est désormais posée en
  // base à l'inscription — mais si elle manque, l'écran reste muet quand même.
  it('un champ vide reste vide — l’écran l’ignore en silence', () => {
    expect(statutAffiche(2, null)).toBeNull();
    expect(statutAffiche(1, null)).toBeNull();
  });

  it('un candidat n’a pas de statut, il en attend un', () => {
    expect(statutAffiche(null, '3/2')).toBeNull();
    expect(statutAffiche(undefined, '3/2')).toBeNull();
  });
});

describe('la valeur par défaut, que le staff corrige', () => {
  // On ne double pas la première année en CPGE : aucune autre valeur n'est
  // possible, ce n'est donc pas une présomption.
  it('la première année n’a qu’un statut', () => {
    expect(statutParDefaut(1)).toBe('1/2');
  });

  // Le cas le plus fréquent, et le seul qui soit vraiment un défaut : un
  // élève peut intégrer directement en 5/2 ou 7/2, et la scolarité corrige.
  it('la deuxième prend 3/2, à corriger', () => {
    expect(statutParDefaut(2)).toBe('3/2');
  });

  it('sans année de cycle, aucun défaut', () => {
    expect(statutParDefaut(null)).toBeNull();
    expect(statutParDefaut(undefined)).toBeNull();
  });
});

describe('ce qui s’écrit en base', () => {
  it('les quatre statuts sont du vocabulaire, 1/2 compris', () => {
    expect([...STATUTS]).toEqual(['1/2', '3/2', '5/2', '7/2']);
    expect(statutAStocker(1, '1/2')).toBe('1/2');
    expect(statutAStocker(2, '7/2')).toBe('7/2');
  });

  it('rien de proposé retombe sur le défaut de l’année', () => {
    expect(statutAStocker(1, null)).toBe('1/2');
    expect(statutAStocker(2, '')).toBe('3/2');
  });

  it('une valeur hors du vocabulaire ne s’écrit pas', () => {
    expect(statutAStocker(2, '9/2')).toBeNull();
  });

  it('sans inscription, rien à écrire ni à saisir', () => {
    expect(statutAStocker(null, '3/2')).toBeNull();
    expect(seSaisit(null)).toBe(false);
  });

  // La première année se saisit désormais comme les autres : une inscription
  // en cours de parcours peut n'être ni 1/2 ni 3/2.
  it('le statut se saisit dès qu’il y a une inscription', () => {
    expect(seSaisit(1)).toBe(true);
    expect(seSaisit(2)).toBe(true);
  });
});
