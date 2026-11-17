/**
 * **L'épreuve de `write-excel-file`** (chantier 0.04.11, lot 1) — avant de
 * s'en servir pour l'export des relevés, ce qu'il doit savoir faire, prouvé
 * sur un relevé de la forme de celui de la scolarité : plusieurs feuilles,
 * un en-tête fusionné (« Maths (DS 1) » au-dessus de *Note /20* et *Rang*),
 * les volets figés, le format `0.00`, une feuille de droite à gauche — relu
 * par `read-excel-file`, déjà adopté (0.13), et vérifié dans le XML même.
 */
import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import writeExcelFile from 'write-excel-file/node';
import readExcelFile from 'read-excel-file/node';

const gras = { fontWeight: 'bold' as const };

async function releveDEssai(): Promise<Buffer> {
  const entete1 = [{ value: 'Élève', ...gras, rowSpan: 2 }, { value: 'Maths (DS 1)', ...gras, align: 'center' as const, columnSpan: 2 }, null, { value: 'Moyenne', ...gras, rowSpan: 2 }];
  const entete2 = [null, { value: 'Note /20', ...gras }, { value: 'Rang', ...gras }, null];
  const lignes = Array.from({ length: 90 }, (_, i) => [
    { value: `ÉLÈVE ${i} Prénom` },
    { value: 10 + (i % 10) / 3, type: Number, format: '0.00' },
    { value: i + 1, type: Number },
    { value: 12.345, type: Number, format: '0.00' }
  ]);
  return writeExcelFile([
    { sheet: 'MPetoile — Maths', data: [entete1, entete2, ...lignes], columns: [{ width: 28 }, { width: 10 }, { width: 6 }, { width: 10 }], stickyRowsCount: 2, stickyColumnsCount: 1 },
    { sheet: 'الترجمة', data: [[{ value: 'ترجمة', ...gras }], [{ value: 14.5, type: Number, format: '0.00' }]], rightToLeft: true }
  ] as never).toBuffer();
}

const xmlDe = (octets: Buffer, chemin: string) => strFromU8(unzipSync(new Uint8Array(octets), { filter: (f) => f.name === chemin })[chemin]);

describe('write-excel-file, avant l’export des relevés', () => {
  it('écrit un relevé que read-excel-file relit, valeurs et feuilles comprises', async () => {
    const octets = await releveDEssai();
    const relu = await readExcelFile(octets);
    expect(relu.map((f) => f.sheet)).toEqual(['MPetoile — Maths', 'الترجمة']);
    expect(relu[0].data[0]).toEqual(['Élève', 'Maths (DS 1)', null, 'Moyenne']);
    expect(relu[0].data[2]).toEqual(['ÉLÈVE 0 Prénom', 10, 1, 12.345]);
    expect(relu[0].data).toHaveLength(92);
    expect(relu[1].data[0]).toEqual(['ترجمة']);
  });

  it('fusionne l’en-tête, fige les volets, formate en 0.00', async () => {
    const octets = await releveDEssai();
    const feuille = xmlDe(octets, 'xl/worksheets/sheet1.xml');
    expect(feuille).toMatch(/<mergeCell ref="B1:C1"\s*\/>/);
    expect(feuille).toMatch(/<mergeCell ref="A1:A2"\s*\/>/);
    const volet = feuille.match(/<pane\b[^>]*>/)?.[0] ?? '';
    expect(volet, feuille.slice(0, 600)).toMatch(/xSplit="1"/);
    expect(volet).toMatch(/ySplit="2"/);
    expect(volet).toMatch(/state="frozen"/);
    expect(xmlDe(octets, 'xl/styles.xml')).toContain('formatCode="0.00"');
  });

  it('refuse « * » dans le nom d’une feuille : MP* ne peut pas nommer la sienne', async () => {
    // Une règle d'Excel ([]/\:*?) — l'export nommera la feuille de MP* autrement.
    await expect(async () => writeExcelFile([{ sheet: 'MP*', data: [[{ value: 1, type: Number }]] }] as never).toBuffer()).rejects.toThrow(/illegal characters/);
  });

  it('écrit l’arabe de droite à gauche', async () => {
    const feuille = xmlDe(await releveDEssai(), 'xl/worksheets/sheet2.xml');
    expect(feuille).toMatch(/rightToLeft="1"/);
  });
});
