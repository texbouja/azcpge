import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

/** **Sur site** (0.32.13) : un document lié se lit sur le site ; son auteur seul l'édite. */
vi.mock('katex/dist/katex.min.css', () => ({}));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));
vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));
const reponse = vi.hoisted(() => ({ detail: null as unknown }));
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async () => ({ ok: true, json: async () => reponse.detail })),
}));

import { LmsPublication } from '../lms-publication';

const detail = (auteurEstMoi: boolean) => ({
  publication: {
    id: 'p1',
    titre: 'DS 2 — Maths',
    description: null,
    categorieId: 'c',
    matiereId: 'mathematiques',
    espace: null,
    auteur: 'auteur@mpstar.ma',
    publieeLe: null,
    publieeLeMurale: null,
    programmeePour: null,
    retireeLe: null,
    modifieeLe: null,
    prevenir: false,
    echec: null,
    classeIds: [],
    droits: [],
    modifiable: auteurEstMoi,
    auteurEstMoi,
  },
  lmsId: null,
  // La route ne donne le document source qu'à l'auteur.
  documents: [{ id: 'l1', nom: 'Énoncé.md', ...(auteurEstMoi ? { document: 'doc-42' } : {}) }],
  pieces: [],
});

const monter = () => render(<LmsPublication id="p1" hrefRetour="/lms/cours/mp" portee={{ genre: 'cours', classeId: 'mp', matiereId: 'mathematiques' } as never} categories={[]} cibles={[]} onChange={() => undefined} />);

describe('un document lié, sur site', () => {
  it('se lit sur le site, et son auteur l’édite dans l’éditeur', async () => {
    reponse.detail = detail(true);
    monter();

    expect((await screen.findByText('sur_site')).closest('a')).toHaveAttribute('href', '/lms/cours/mp/p/p1/d/l1');
    expect(screen.getByText('editer').closest('a')).toHaveAttribute('href', '/lms/editeurs/markdown?doc=doc-42');
    // Le document est le bouton Sur site, sans ligne de nom à côté, comme un sujet (26 oct.).
    expect(screen.queryByText('Énoncé')).not.toBeInTheDocument();
  });

  it('un .md joint en pièce se lit aussi Sur site, sans ligne de nom', async () => {
    reponse.detail = {
      ...detail(false),
      documents: [],
      pieces: [{ id: 'm1', nom: 'Corrigé.md', type: 'text/markdown', taille: 10, blobId: 'b1', programmeePour: null, enAttente: false, rattacheeA: null }],
    };
    monter();

    expect((await screen.findByText('sur_site')).closest('button')).toBeInTheDocument();
    expect(screen.queryByText('Corrigé.md')).not.toBeInTheDocument();
  });

  it('ne s’édite pas pour un lecteur', async () => {
    reponse.detail = detail(false);
    monter();

    expect(await screen.findByText('sur_site')).toBeInTheDocument();
    expect(screen.queryByText('editer')).not.toBeInTheDocument();
  });
});
