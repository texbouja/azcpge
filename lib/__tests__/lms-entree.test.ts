import { describe, expect, it } from 'vitest';
import { lireChamps, lireDroits, lirePieces } from '@/lib/lms/entree';
import { pieceEnAttente } from '@/lib/lms/publications';

const maintenant = '2026-09-24T10:00';

describe('LMS — ce que le navigateur envoie', () => {
  it('exige une catégorie et un titre, garde la description telle qu’écrite', () => {
    expect(lireChamps({ titre: 'DS 1' }, maintenant)).toMatchObject({ ok: false, champ: 'categorieId' });
    expect(lireChamps({ categorieId: 'ds', titre: '  ' }, maintenant)).toMatchObject({ ok: false, champ: 'titre' });
    const r = lireChamps({ categorieId: 'ds', titre: 'DS 1', description: ' Durée : 4 h ' }, maintenant);
    expect(r).toMatchObject({ ok: true, valeur: { description: 'Durée : 4 h', programmeePour: null, prevenir: false } });
  });

  it('refuse une heure passée ou mal formée', () => {
    expect(lireChamps({ categorieId: 'ds', titre: 'x', programmeePour: '2026-09-24T09:59' }, maintenant)).toMatchObject({ ok: false });
    expect(lireChamps({ categorieId: 'ds', titre: 'x', programmeePour: '2026-09-24 12:00' }, maintenant)).toMatchObject({ ok: false });
    expect(lireChamps({ categorieId: 'ds', titre: 'x', programmeePour: '2026-09-24T12:00' }, maintenant)).toMatchObject({ ok: true });
  });

  it('borne les droits au domaine du centre', () => {
    expect(lireDroits([{ adresse: 'x@gmail.com', acces: 'lecture' }], 'mpstar.ma')).toMatchObject({ ok: false });
    expect(lireDroits([{ adresse: 'A.B@mpstar.ma', acces: 'ecriture' }], 'mpstar.ma')).toEqual({
      ok: true,
      valeur: [{ adresse: 'a.b@mpstar.ma', acces: 'ecriture' }]
    });
  });

  it('lit les pièces et leur heure', () => {
    expect(lirePieces([{ blobId: 'b', nom: 'enonce.pdf', type: 'application/pdf' }], maintenant)).toMatchObject({ ok: true });
    expect(lirePieces([{ blobId: 'b' }], maintenant)).toMatchObject({ ok: false });
  });
});

describe('LMS — une pièce attend-elle ?', () => {
  it('seulement si son heure tombe après celle de la publication', () => {
    expect(pieceEnAttente({ programmeePour: null }, '2026-09-24T08:00')).toBe(false);
    expect(pieceEnAttente({ programmeePour: '2026-09-24T08:00' }, '2026-09-24T08:00')).toBe(false);
    expect(pieceEnAttente({ programmeePour: '2026-09-24T12:00' }, '2026-09-24T08:00')).toBe(true);
  });
});

describe('les compagnons d’un document (0.32.4)', () => {
  it('se lisent avec leur pièce ; une pièce sans compagnons reste ordinaire', () => {
    const l = lirePieces(
      [
        { blobId: 'b1', nom: 'Cours.md', type: 'text/markdown', compagnons: [{ blobId: 'b2', nom: 'Cours.pdf', type: 'application/pdf' }, { blobId: 'b3', nom: 'fig.png' }] },
        { blobId: 'b4', nom: 'TD.pdf' }
      ],
      '2026-10-10T12:00'
    );
    expect(l.ok && l.valeur[0].compagnons).toEqual([
      { blobId: 'b2', nom: 'Cours.pdf', type: 'application/pdf' },
      { blobId: 'b3', nom: 'fig.png', type: 'application/octet-stream' }
    ]);
    expect(l.ok && 'compagnons' in l.valeur[1]).toBe(false);
  });

  it('un compagnon sans fichier, ou trop de compagnons, refusent la pièce', () => {
    expect(lirePieces([{ blobId: 'b1', nom: 'a.md', compagnons: [{ nom: 'x.png' }] }], '2026-10-10T12:00').ok).toBe(false);
    const trop = Array.from({ length: 41 }, (_, i) => ({ blobId: `c${i}`, nom: `${i}.png` }));
    expect(lirePieces([{ blobId: 'b1', nom: 'a.md', compagnons: trop }], '2026-10-10T12:00').ok).toBe(false);
  });
});
