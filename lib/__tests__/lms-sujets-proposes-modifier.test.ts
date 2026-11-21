import { describe, expect, it, vi, beforeEach } from 'vitest';

// Modifier sa proposition (0.64.2) : l'auteur seul, tant qu'elle attend ou
// après un renvoi — corrigée, elle retourne à la validation ; publiée, sa
// page seule se corrige, aussitôt en ligne, ses fichiers restant ceux que la
// validation a publiés (0.64.4) ; ses fichiers doivent être les siens.

const etat = {
  ligne: null as Record<string, unknown> | null,
  ecrit: null as Record<string, unknown> | null,
  sesFichiers: true,
  publieeEntreTemps: false
};

vi.mock('@/lib/lms/contenu', () => ({
  lesFiles: async () => ({ noeuds: [{ id: 'pdf1', blobId: 'b', name: 'sujet.pdf' }] }),
  documentsDe: () => (etat.sesFichiers ? [{ id: 'md1' }] : []),
  lireLeTexte: async () => 'le texte'
}));

const files = {
  noeuds: [] as Array<{ id: string; name: string; parentId: string | null; blobId?: string }>,
  renommes: null as Record<string, { name: string }> | null,
  poses: [] as Array<{ dossiers: string[]; nom: string; corps: string }>,
  ecrivain: null as string | null
};
vi.mock('@/lib/lms/documents-publies', () => ({
  auNomDe: async (a: { adresse: string }, qui: string) => ((files.ecrivain = qui), { ...a, adresse: qui, creds: { username: qui } })
}));
vi.mock('@/lib/files/montres', () => ({ reel: () => ({ compte: 'prof' }) }));
vi.mock('@/lib/wopi/files', () => ({
  downloadFileBlob: async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(1), text: async () => '---\nconcours: "X-ENS"\n---\n\nLe texte mis en conformité.\n' })
}));
vi.mock('@/lib/lms/arborescence', () => ({ trouverLeCompteLms: async () => 'lms' }));
vi.mock('@/lib/lms/publications', () => ({ dossierRacine: async () => 'R' }));
vi.mock('@/lib/mur/copie-de-files', () => ({ oublierLesSujets: () => {} }));
vi.mock('@/lib/lms/fichiers', () => ({
  nomPourLeDrive: (n: string) => n,
  tousLesNoeuds: async () => files.noeuds,
  modifier: async (_c: unknown, _l: string, u: Record<string, { name: string }>) => void (files.renommes = u)
}));
vi.mock('@/lib/taches/poser-dans-files', () => ({
  poserUnFichier: async (q: { dossiers: string[]; nom: string; corps: ArrayBuffer }) => (
    files.poses.push({ dossiers: q.dossiers, nom: q.nom, corps: Buffer.from(q.corps).toString('utf8') }), true
  )
}));

const base = {
  select: () => ({ from: () => ({ where: () => ({ limit: async () => (etat.ligne ? [etat.ligne] : []) }) }) }),
  update: () => ({
    set: (v: Record<string, unknown>) => ({
      where: () => ({
        then: (ok: (x: unknown) => void) => ok(((etat.ecrit = v), undefined)),
        returning: async () => (etat.publieeEntreTemps ? [] : ((etat.ecrit = v), [{ id: 'p1' }]))
      })
    })
  })
};
const acteur = { base, adresse: 'prof@mpstar.ma', domaine: 'mpstar.ma' } as never;

const { modifier } = await import('@/lib/lms/sujets-proposes-en-base');

const fiche = { matiere: 'Autre', concours: 'X-ENS', filiere: 'MP', session: 2026, epreuve: 'Maths A', titre: null, resume: 'r', chapitres: [], document: 'md1', pdfs: [{ noeud: 'pdf1', nom: 'sujet.pdf' }] };

describe('modifier sa proposition', () => {
  beforeEach(() => {
    etat.ligne = { id: 'p1', auteur: 'prof@mpstar.ma', matiere: 'Mathématiques', etat: 'en_attente' };
    etat.ecrit = null;
    etat.sesFichiers = true;
    etat.publieeEntreTemps = false;
    files.noeuds = [];
    files.renommes = null;
    files.poses = [];
    files.ecrivain = null;
  });

  it('en attente : la fiche se réécrit, la matière reste la sienne', async () => {
    expect(await modifier(acteur, 'p1', fiche)).toEqual({ resoumise: false, corrigee: false });
    expect(etat.ecrit).toMatchObject({ concours: 'X-ENS', matiere: 'Mathématiques', etat: 'en_attente' });
    expect(etat.ecrit).not.toHaveProperty('proposeLe');
  });

  it('renvoyée : corrigée, elle retourne à la validation, son motif levé, en fin de file', async () => {
    etat.ligne = { ...etat.ligne, etat: 'renvoyee', motif: 'le résumé manque' };
    expect(await modifier(acteur, 'p1', fiche)).toEqual({ resoumise: true, corrigee: false });
    expect(etat.ecrit).toMatchObject({ etat: 'en_attente', motif: null, decideLe: null, decidePar: null });
    expect(etat.ecrit?.proposeLe).toBeInstanceOf(Date);
  });

  it('d’un autre : introuvable ; retirée : refusée ; un fichier qui n’est pas le sien : refusé', async () => {
    etat.ligne = { ...etat.ligne, auteur: 'autre@mpstar.ma' };
    await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'introuvable' });
    etat.ligne = { ...etat.ligne, auteur: 'prof@mpstar.ma', etat: 'retiree' };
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

  describe('publiée : la page se corrige, aussitôt en ligne (0.64.4)', () => {
    const publiee = {
      id: 'p1', auteur: 'prof@mpstar.ma', matiere: 'Mathématiques', etat: 'publiee', decidePar: 'sisadmin@mpstar.ma',
      concours: 'X-ENS', filiere: 'MP', session: 2025, epreuve: 'Maths A', titre: null, resume: 'r', chapitres: [], document: 'md1',
      pdfs: [{ noeud: 'pdf1', nom: 'sujet.pdf' }]
    };
    const arbre = () => [
      { id: 'M', name: 'Mathématiques', parentId: 'R' },
      { id: 'D', name: 'X-ENS 2025 — Maths A', parentId: 'M' },
      { id: 'S', name: 'Sujet.md', parentId: 'D', blobId: 'bs' },
      { id: 'f1', name: 'sujet.pdf', parentId: 'D', blobId: 'b1' }
    ];

    it('au nom de qui l’a publiée : le dossier renommé, l’en-tête réécrit, le texte publié gardé, les fichiers intouchés', async () => {
      etat.ligne = publiee;
      files.noeuds = arbre();
      const autre = { ...fiche, resume: 'corrigé', document: 'autre', pdfs: [] };
      expect(await modifier(acteur, 'p1', autre)).toEqual({ resoumise: false, corrigee: true });
      expect(files.ecrivain).toBe('sisadmin@mpstar.ma');
      expect(files.renommes).toEqual({ D: { name: 'X-ENS 2026 — Maths A' } });
      expect(files.poses.map((x) => [x.nom, x.dossiers])).toEqual([['Sujet.md', ['Mathématiques', 'X-ENS 2026 — Maths A']]]);
      expect(files.poses[0].corps).toContain('resume: "corrigé"');
      expect(files.poses[0].corps).toContain('Le texte mis en conformité.');
      expect(etat.ecrit).toMatchObject({ session: 2026, resume: 'corrigé' });
      for (const cle of ['etat', 'matiere', 'document', 'pdfs']) expect(etat.ecrit).not.toHaveProperty(cle);
    });

    it('vers le dossier d’un autre sujet : refusée, rien n’est écrit', async () => {
      etat.ligne = publiee;
      files.noeuds = [...arbre(), { id: 'E', name: 'X-ENS 2026 — Maths A', parentId: 'M' }];
      await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'dossier_pris' });
      expect(files.poses).toEqual([]);
      expect(etat.ecrit).toBeNull();
    });

    it('retirée du site entre-temps : introuvable', async () => {
      etat.ligne = publiee;
      files.noeuds = arbre().filter((n) => n.id !== 'S');
      await expect(modifier(acteur, 'p1', fiche)).rejects.toMatchObject({ code: 'introuvable' });
    });
  });
});
