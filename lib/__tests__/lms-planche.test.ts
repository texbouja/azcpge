import { describe, expect, it } from 'vitest';
import { lireLaPlanche } from '@/lib/lms/planche';

const base = { creneauId: 'c1', semaine: '2026-09-28', programme: '  Séries entières  ' };

describe('la planche de colle, telle qu’elle se lit', () => {
  it('le Markdown se garde tel qu’écrit, le programme élagué', () => {
    const r = lireLaPlanche({ ...base, mode: 'markdown', source: '## Exercice 1\n$\\sum u_n$' });
    expect(r).toEqual({ ok: true, planche: { creneauId: 'c1', semaine: '2026-09-28', mode: 'markdown', source: '## Exercice 1\n$\\sum u_n$', programme: 'Séries entières', fichier: null } });
  });

  it('le texte riche doit être le JSON de l’éditeur', () => {
    expect(lireLaPlanche({ ...base, mode: 'riche', source: '{"type":"doc","content":[]}' }).ok).toBe(true);
    expect(lireLaPlanche({ ...base, mode: 'riche', source: '<p>html</p>' })).toMatchObject({ ok: false, error: 'planche_illisible' });
  });

  it('la semaine est un lundi', () => {
    expect(lireLaPlanche({ ...base, semaine: '2026-09-29', mode: 'markdown' })).toMatchObject({ ok: false, error: 'semaine_invalide' });
  });

  it('un fichier : PDF ou image seulement ; sans fichier neuf, l’ancien se garde', () => {
    expect(lireLaPlanche({ ...base, mode: 'fichier', fichier: { blobId: 'b', nom: 'planche.pdf', type: 'application/pdf' } }).ok).toBe(true);
    expect(lireLaPlanche({ ...base, mode: 'fichier', fichier: { blobId: 'b', nom: 'x.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } })).toMatchObject({ ok: false, error: 'fichier_non_pris' });
    expect(lireLaPlanche({ ...base, mode: 'fichier' })).toMatchObject({ ok: true, planche: { fichier: null } });
  });

  it('un nom de fichier ne porte pas de chemin', () => {
    const r = lireLaPlanche({ ...base, mode: 'fichier', fichier: { blobId: 'b', nom: '../../x.pdf', type: 'application/pdf' } });
    expect(r.ok && r.planche.fichier?.nom).toBe('..-..-x.pdf');
  });

  it('un mode inconnu se refuse', () => {
    expect(lireLaPlanche({ ...base, mode: 'latex' })).toMatchObject({ ok: false, error: 'mode_inconnu' });
  });
});
