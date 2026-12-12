import { describe, expect, it } from 'vitest';
import { estUnDocx, modeleQuiConvient } from '@/lib/sis/recommandations-modeles';

const m = (id: string, enseignantId: string | null, organismeId: string | null, nom = id) => ({ id, nom, enseignantId, organismeId });

describe('modeleQuiConvient', () => {
  const modeles = [m('general', null, null), m('ens', null, 'ens'), m('boujaida', 'b', null), m('boujaida-ens', 'b', 'ens'), m('hritine-ens', 'h', 'ens')];

  it('prend le plus précis : l’enseignant pour l’organisme, puis l’enseignant, puis l’organisme, puis le général', () => {
    expect(modeleQuiConvient(modeles, 'b', 'ens')?.id).toBe('boujaida-ens');
    expect(modeleQuiConvient(modeles, 'b', 'x')?.id).toBe('boujaida');
    expect(modeleQuiConvient(modeles, 'z', 'ens')?.id).toBe('ens');
    expect(modeleQuiConvient(modeles, 'z', 'x')?.id).toBe('general');
  });

  it('ne prend jamais le modèle d’un autre enseignant ; sans modèle, rien', () => {
    expect(modeleQuiConvient([m('hritine-ens', 'h', 'ens')], 'b', 'ens')).toBeNull();
  });

  it('au même rang, le premier par nom', () => {
    expect(modeleQuiConvient([m('2', 'b', 'ens', 'Modèle 2'), m('1', 'b', 'ens', 'Modèle 1')], 'b', 'ens')?.id).toBe('1');
  });
});

describe('estUnDocx', () => {
  it('veut l’extension et la signature d’un zip', () => {
    expect(estUnDocx('lettre.docx', new Uint8Array([0x50, 0x4b, 3, 4]))).toBe(true);
    expect(estUnDocx('lettre.doc', new Uint8Array([0x50, 0x4b, 3, 4]))).toBe(false);
    expect(estUnDocx('lettre.docx', new Uint8Array([0xd0, 0xcf]))).toBe(false);
  });
});
