import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ baseSis: vi.fn() }));

import { gestesSurLAnnonce, type Lecteur } from '@/lib/lms/annonces';
import type { OrigineDAnnonce } from '@/db/schema';

const lecteur = (plus: Partial<Lecteur> = {}): Lecteur => ({ adresse: 'eleve@mpstar.ma', tout: false, classes: new Set(['mp1']), cohortes: new Set(), personneId: 'e1', ...plus });
const annonce = (origine: OrigineDAnnonce = 'libre', plus = {}) => ({ auteur: 'prof@mpstar.ma', retireeLe: null, classes: ['mp1'], cohortes: [], personnes: [], origine, ...plus });
const RIEN = { modifier: false, retirer: false, epingler: false };

describe('le menu d’une annonce (0.34.3)', () => {
  it('l’auteur modifie la sienne, ne la retire pas, n’épingle pas (0.34.6)', () => {
    const prof = lecteur({ adresse: 'prof@mpstar.ma' });
    expect(gestesSurLAnnonce(prof, annonce())).toEqual({ modifier: true, retirer: false, epingler: false });
    expect(gestesSurLAnnonce(prof, annonce('cours')).retirer).toBe(false);
    expect(gestesSurLAnnonce(prof, annonce('publication')).retirer).toBe(true);
  });
  it('l’annonce d’un cours se modifie ; celle d’une publication ou d’une activité, non', () => {
    const prof = lecteur({ adresse: 'prof@mpstar.ma' });
    expect(gestesSurLAnnonce(prof, annonce('cours')).modifier).toBe(true);
    expect(gestesSurLAnnonce(prof, annonce('publication')).modifier).toBe(false);
    expect(gestesSurLAnnonce(prof, annonce('activite'))).toEqual({ modifier: false, retirer: true, epingler: false });
  });
  it('le superStaff épingle et retire toute annonce, ne la modifie pas', () =>
    expect(gestesSurLAnnonce(lecteur({ adresse: 'dir@mpstar.ma', tout: true, tenir: true }), annonce())).toEqual({ modifier: false, retirer: true, epingler: true }));
  it('qui ne fait que lire n’a pas de menu', () => expect(gestesSurLAnnonce(lecteur(), annonce())).toEqual(RIEN));
  it('qui ne lit pas n’a rien, droit de tenir le mur ou non', () =>
    expect(gestesSurLAnnonce(lecteur({ classes: new Set(), tenir: true }), annonce())).toEqual(RIEN));
  it('une annonce retirée n’offre plus rien', () =>
    expect(gestesSurLAnnonce(lecteur({ adresse: 'prof@mpstar.ma' }), annonce('libre', { retireeLe: new Date() }))).toEqual(RIEN));
});
