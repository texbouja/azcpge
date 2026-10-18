import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { FileBrowser } from '../file-browser';
import { useFileStore, type FileResource } from '@/stores/file-store';
import type { IJMAPClient } from '@/lib/jmap/client-interface';
import type { FileNode } from '@/lib/jmap/types';

/** **Un PDF s'ouvre dans la liseuse** (azcpge 0.64) : OnlyOffice reste au menu, l'aperçu n'y est plus. */
vi.mock('@/lib/debug', () => ({ debug: { log: () => {}, warn: () => {}, error: () => {} } }));
vi.mock('@/components/settings/share-collection-dialog', () => ({ ShareCollectionDialog: () => null }));

function node(id: string, name: string, parentId: string | null, extra: Partial<FileNode> = {}): FileNode {
  return {
    id,
    name,
    parentId,
    type: 'd',
    blobId: null,
    size: 0,
    created: '2026-10-01T00:00:00Z',
    modified: '2026-10-01T00:00:00Z',
    ...extra,
  };
}

function resource(n: FileNode): FileResource {
  return {
    id: n.id,
    name: n.name,
    serverName: n.name,
    isDirectory: n.blobId == null,
    contentType: n.blobId == null ? '' : n.type,
    contentLength: n.size,
    lastModified: n.modified ?? '',
    blobId: n.blobId,
    parentId: n.parentId,
    shareWith: n.shareWith,
    isShared: n.isShared,
    ownerName: n.accountName,
  } as FileResource;
}

const OWN: FileNode[] = [
  node('f-docs', 'Documents', null),
  node('f-pdf', 'Sujet.pdf', null, { blobId: 'b-pdf', type: 'application/pdf', size: 10 }),
];

type Overrides = Partial<React.ComponentProps<typeof FileBrowser>>;

function renderBrowser(opts: { resources?: FileResource[]; allFolders?: FileResource[]; props?: Overrides; hasListed?: boolean } = {}) {
  const client = {
    listAllFileNodesAcrossAccounts: vi.fn(async () => OWN),
  } as unknown as IJMAPClient;
  act(() => {
    useFileStore.setState({
      client,
      sharedRoots: [],
      allFolders: opts.allFolders ?? OWN.filter((n) => n.blobId == null).map(resource),
      currentParentId: null,
      pathStack: [{ id: null, name: '' }],
      hasListed: opts.hasListed ?? true,
    });
  });
  const handlers = {
    onNavigate: vi.fn(),
    onSetSelection: vi.fn(),
    onToggleSelect: vi.fn(),
    onPreviewFile: vi.fn(),
    onDownload: vi.fn(async () => {}),
    onRenameNode: vi.fn(async () => {}),
    onDeleteNode: vi.fn(async () => {}),
    onDownloadNode: vi.fn(async () => {}),
    onRevealNode: vi.fn(async () => {}),
    onRemoveRecent: vi.fn(),
  };
  const noop = vi.fn(async () => {});
  render(
    <FileBrowser
      currentPath="/"
      resources={opts.resources ?? OWN.map(resource)}
      isLoading={false}
      error={null}
      selectedResources={new Set()}
      uploadProgress={null}
      clipboard={null}
      onCreateFolder={noop}
      onUploadFiles={noop}
      onUploadFolder={noop}
      onCancelUpload={vi.fn()}
      onDelete={noop}
      onBatchDelete={noop}
      onRename={noop}
      onBatchDownload={noop}
      onRefresh={noop}
      onClearSelection={vi.fn()}
      onCut={vi.fn()}
      onCopy={vi.fn()}
      onPaste={noop}
      onMoveTo={noop}
      onPreviewImage={vi.fn()}
      onCreateTextFile={noop}
      onDuplicate={noop}
      getImageUrl={async () => ''}
      favorites={[]}
      recentFiles={[]}
      onToggleFavorite={vi.fn()}
      onOpenRecent={vi.fn()}
      client={client}
      ownAccountId="a"
      sharingEnabled
      onShare={noop}
      {...handlers}
      {...opts.props}
    />,
  );
  return handlers;
}

const list = () => screen.getByRole('grid', { name: 'file_list' });

describe('un PDF dans Fichiers', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    act(() => { useFileStore.setState({ client: null, sharedRoots: [], allFolders: [] }); });
  });
  const props = () => ({ onOpenPdf: vi.fn(), onEditFile: vi.fn(), isOfficeEditable: () => true });

  it("s'ouvre dans la liseuse, pas dans OnlyOffice", () => {
    const p = props();
    const { onPreviewFile } = renderBrowser({ props: p });
    fireEvent.click(within(list()).getByText('Sujet.pdf'));
    expect(p.onOpenPdf).toHaveBeenCalledWith('Sujet.pdf');
    expect(p.onEditFile).not.toHaveBeenCalled();
    expect(onPreviewFile).not.toHaveBeenCalled();
  });

  it('son menu : ouvrir, OnlyOffice — plus d’aperçu', () => {
    const p = props();
    renderBrowser({ props: p });
    fireEvent.contextMenu(within(list()).getByText('Sujet.pdf'));
    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('open')).toBeTruthy();
    expect(within(menu).getByText('office_edit')).toBeTruthy();
    expect(within(menu).queryByText('preview')).toBeNull();
    fireEvent.click(within(menu).getByText('open'));
    expect(p.onOpenPdf).toHaveBeenCalledWith('Sujet.pdf');
  });
});
