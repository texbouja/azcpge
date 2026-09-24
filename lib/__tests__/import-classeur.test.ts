import { describe, expect, it } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { feuillesActives } from '@/lib/import/classeur';

// Un classeur factice : le colloscope du centre porte des noms d'élèves, il
// n'entre pas dans le dépôt. Seul `xl/workbook.xml` compte ici.
const classeur = (feuilles: string) =>
  zipSync({
    'xl/workbook.xml': strToU8(
      `<?xml version="1.0"?><workbook xmlns:r="r"><sheets>${feuilles}</sheets></workbook>`
    )
  });

describe('import — les feuilles actives d’un classeur', () => {
  it('ne présente que les feuilles visibles', () => {
    const octets = classeur(
      '<sheet name="MPETOILE1" sheetId="1" state="hidden" r:id="rId1"/>' +
        '<sheet name="MPs-1" sheetId="6" state="visible" r:id="rId6"/>' +
        '<sheet name="Cache" sheetId="7" state="veryHidden" r:id="rId7"/>' +
        '<sheet name="Eleves &amp; profs" sheetId="12" r:id="rId12"/>'
    );
    expect(feuillesActives(octets)).toEqual(['MPs-1', 'Eleves & profs']);
  });

  it('rend une liste vide pour ce qui n’est pas un classeur', () => {
    expect(feuillesActives(zipSync({ 'autre.txt': strToU8('x') }))).toEqual([]);
  });
});
