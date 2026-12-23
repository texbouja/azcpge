import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';

/** **Importer des copies** (0.99, lot 6) : rien ne part avant Importer ; chaque fichier, son nom, son avancement. */
vi.mock('next-intl', () => ({
  useLocale: () => 'fr',
  useTranslations: () => Object.assign((k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k), { has: (k: string) => k === 'copies_erreur_pdf_illisible' || k === 'copies_erreur_pdf_invalide' })
}));
vi.mock('@/lib/auth/active-account-slot', () => ({ getActiveAccountSlotHeaders: () => ({}) }));
vi.mock('@/lib/browser-navigation', () => ({ getPathPrefix: () => '' }));

const envois: Array<{ nom: string; xhr: FauxXhr }> = [];
class FauxXhr {
  status = 0;
  responseText = '';
  entetes: Record<string, string> = {};
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void; onload?: () => void } = {};
  onload?: () => void;
  onerror?: () => void;
  open() {}
  setRequestHeader(k: string, v: string) {
    this.entetes[k] = v;
  }
  send() {
    envois.push({ nom: decodeURIComponent(this.entetes['X-Nom-Fichier']), xhr: this });
  }
  repondre(status: number, corps: unknown) {
    this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
    this.upload.onload?.();
    this.status = status;
    this.responseText = JSON.stringify(corps);
    this.onload?.();
  }
}
vi.stubGlobal('XMLHttpRequest', FauxXhr);

import { ImportDeCopies } from '../import-de-copies';

const pdf = (nom: string) => new File(['%PDF-1.4'], nom, { type: 'application/pdf' });
const choisir = (fichiers: File[]) => fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: fichiers } });

describe('importer des copies', () => {
  it('s’ajoute en plusieurs fois, garde ou change le nom, et ne part qu’à la validation', async () => {
    const onFermer = vi.fn();
    render(<ImportDeCopies adresse="/api/x" onFermer={onFermer} />);
    choisir([pdf('Scan.pdf')]);
    choisir([pdf('elazhari.pdf'), new File(['x'], 'photo.jpg', { type: 'image/jpeg' })]);
    const noms = screen.getAllByLabelText('copies_nom') as HTMLInputElement[];
    expect(noms.map((n) => n.value)).toEqual(['Scan', 'elazhari', 'photo.jpg']);
    expect(screen.getByText('copies_erreur_pdf_invalide')).not.toBeNull();
    expect(envois).toHaveLength(0);

    fireEvent.change(noms[0], { target: { value: 'telhawi' } });
    expect(screen.getByText(/copies_importer_n/).textContent).toContain('{"n":2}');
    fireEvent.click(screen.getByText(/copies_importer_n/));
    expect(envois.map((e) => e.nom)).toEqual(['telhawi.pdf']);
    await act(async () => envois[0].xhr.repondre(200, { depot: { id: 'a', nom: 'telhawi.pdf', octetsRecus: 30, octets: 10 } }));
    expect(envois.map((e) => e.nom)).toEqual(['telhawi.pdf', 'elazhari.pdf']);
    await act(async () => envois[1].xhr.repondre(400, { error: 'pdf_illisible' }));
    expect(screen.getByText('copies_erreur_pdf_illisible')).not.toBeNull();
    expect(screen.getByLabelText('copies_importee')).not.toBeNull();

    fireEvent.click(screen.getByText('annuler'));
    expect(onFermer).toHaveBeenCalledWith(1);
  });
});
