import { describe, expect, it } from 'vitest';
import { enoncesDuDepot } from '@/lib/lms/enonces';
import { TYPES_PRIS } from '@/lib/lms/depot';
import { TYPES_D_IMAGE } from '@/lib/lms/banque';

// 0.32.14 : le SVG entre dans les éditeurs, et Typst le compose tel quel.
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><circle cx="5" cy="5" r="4"/></svg>');

describe('le SVG dans les éditeurs', () => {
  it('se dépose dans une planche et dans la banque', () => {
    expect(TYPES_PRIS.test('image/svg+xml')).toBe(true);
    expect(TYPES_D_IMAGE.test('image/svg+xml')).toBe(true);
  });

  it('devient une image du PDF, sous son extension', async () => {
    const lu = await enoncesDuDepot(SVG, 'image/svg+xml');
    expect(lu).toEqual({ enonces: { chemin: '/depot.svg', pages: null }, fichiers: { 'depot.svg': SVG } });
  });
});
