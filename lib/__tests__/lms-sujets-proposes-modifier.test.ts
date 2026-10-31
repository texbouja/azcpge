import { describe, expect, it, vi, beforeEach } from 'vitest';

// Modifier sa proposition (0.64.2) : l'auteur seul, tant qu'elle attend ou
// après un renvoi — corrigée, elle retourne à la validation ; décidée
// (publiée), elle ne se modifie plus ; ses fichiers doivent être les siens.

const etat = {
  ligne: null as Record<string, unknown> | null,
  ecrit: null as Record<string, unknown> | null,
  sesFichiers: true,
  publieeEntreTemps: false
};

vi.mock('@/lib/lms/contenu', () => ({
  lesFiles: async () => ({ noeuds: [{ id: 'pdf1', blobId: 'b', name: 'sujet.pdf' }] }),
  documentsDe: () => (etat.sesFichiers ? [{ id: 'md1' }] : []),
  lireLeTexte: async () => ''
}));

const base = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => (etat.ligne ? [etat.ligne] : []) }) }) }),
  update: () => ({
    set: (v: Record<string, unknown>) => ({
      where: () => ({ returning: async () => (etat.publieeEntreTemps ? [] : ((etat.ecrit = v), [{ id: 'p1' }])) })
    })
  })
};
const acteur = { base, adresse: 'prof@mpstar.ma' } as never;

const { modifier } = await import('@/lib/lms/sujets-proposes-en-base');

const fiche = { matiere: 'Autre', concours: 'X-ENS', filiere: 'MP', session: 2026, epreuve: 'Maths A', titre: null, resume: 'r', chapitres: [], document: 'md1', pdfs: [{ noeud: 'pdf1', nom: 'sujet.pdf' }] };

describe('modifier sa proposition', () => {
  beforeEach(() => {
    etat.ligne = { id: 'p1', auteur: 'prof@mpstar.ma', matiere: 'Mathématiques', etat: 'en_attente' };
    etat.ecrit = null;
    etat.sesFichiers = true;
    etat.publieeEntreTemps = false;
  });

  it('en attente : la fiche se réécrit, la matière reste la sienne', async () => {
    expect(await modifier(acteur, 'p1', fiche)).toEqual({ resoumise: false });
    expect(etat.ecrit).toMatchObject({ concours: 'X-ENS', matiere: 'Mathématiques', etat: 'en_attente' });
    expect(etat.ecrit).not.toHaveProperty('proposeLe');
  });

  it('renvoyée : corrigée, elle retourne à la validation, son motif levé, en fin de file', async () => {
    etat.ligne = { ...etat.ligne, etat: 'renvoyee', motif: 'le résumé manque' };
    expect(await modifier(acteur, 'p1', fiche)).toEqual({ resoumise: true });
    expect(etat.ecrit).toMatchObject({ etat: 'en_attente', motif: null, decideLe: null, decidePar: null });
    expect(etat.ecrit?.proposeLe).toBeInstanceOf(Date);
  });

  it('d’un autre : introuvable ; publiée : refusée ; un fichier qui n’est pas le sien : refusé', async () => {
    etat.ligne = { ...etat.ligne, auteur: 'autre@mpstar.ma' };
    await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'introuvable' });
    etat.ligne = { ...etat.ligne, auteur: 'prof@mpstar.ma', etat: 'publiee' };
    await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'deja_decidee' });
    etat.ligne = { ...etat.ligne, etat: 'en_attente' };
    etat.sesFichiers = false;
    await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'fichier_hors_portee' });
    expect(etat.ecrit).toBeNull();
  });

  it('publiée entre la lecture et l’écriture : la décision l’emporte', async () => {
    etat.publieeEntreTemps = true;
    await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'deja_decidee' });
  });
});
