import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn(), sisConfiguree: () => false }));
vi.mock('@/lib/identite/jeton', () => ({ jetonAuNomDe: vi.fn() }));
vi.mock('@/lib/auth/session-secret', () => ({ getSessionSecret: () => 'x'.repeat(32), hasSessionSecret: () => true }));

import { aConvertir, lireLaSource, signerLaSource } from '@/lib/lms/conversion-bureautique';

// 0.50.2 : les documents bureautiques publiés, convertis en PDF par OnlyOffice.
const source = { compte: 'lo', blob: 'b1', nom: 'DS 4.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

describe('l’adresse signée de l’original', () => {
  it('se lit pendant dix minutes, plus après', () => {
    const t0 = 1_000_000;
    const jeton = signerLaSource(source, t0);
    expect(lireLaSource(jeton, t0 + 60_000)).toMatchObject(source);
    expect(lireLaSource(jeton, t0 + 11 * 60_000)).toBeNull();
  });
  it('un jeton retouché ne désigne rien', () => {
    const jeton = signerLaSource(source);
    const [corps, sig] = jeton.split('.');
    const autre = Buffer.from(JSON.stringify({ ...source, blob: 'autre', jusqua: Date.now() + 60_000 })).toString('base64url');
    expect(lireLaSource(`${autre}.${sig}`)).toBeNull();
    // Un caractère vraiment changé : remplacer par « x » un « x » ne retouchait rien (une fois sur 64).
    expect(lireLaSource(`${corps}.${sig[0] === 'x' ? 'y' : 'x'}${sig.slice(1)}`)).toBeNull();
    expect(lireLaSource('n-importe-quoi')).toBeNull();
  });
});

describe('ce qui se convertit', () => {
  const piece = { id: 'p1' } as never;
  const noeud = (name: string, blobId: string | null = 'b1') => ({ id: 'n', name, blobId, parentId: 'd', type: null, size: 1 });
  const conv = (o: Partial<{ sourceBlob: string; convertieLe: Date | null; essais: number }>) => ({ pieceId: 'p1', sourceBlob: 'b1', pdfPiece: null, essais: 0, echec: null, convertieLe: new Date(), tenteeLe: new Date(), ...o });
  const un = (name: string, c: ReturnType<typeof conv> | null, blob = 'b1') => aConvertir([{ piece, auteur: 'a', noeud: noeud(name, blob), conversion: c }]).length;

  it('un document bureautique sans PDF, oui ; un PDF ou une image, non', () => {
    expect(un('DS 4.docx', null)).toBe(1);
    expect(un('cours.pptx', null)).toBe(1);
    expect(un('notes.ODS', null)).toBe(1);
    expect(un('DS 4.pdf', null)).toBe(0);
    expect(un('figure.png', null)).toBe(0);
  });
  it('déjà converti, non — sauf si l’original a changé', () => {
    expect(un('DS 4.docx', conv({}))).toBe(0);
    expect(un('DS 4.docx', conv({}), 'b2')).toBe(1);
  });
  it('un échec se retente trois fois', () => {
    expect(un('DS 4.docx', conv({ convertieLe: null, essais: 2 }))).toBe(1);
    expect(un('DS 4.docx', conv({ convertieLe: null, essais: 3 }))).toBe(0);
  });
});
