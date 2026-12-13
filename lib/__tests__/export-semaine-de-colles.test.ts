/**
 * **Le planning de la semaine** (chantier 0.22.22) : le modèle de la
 * direction, colonne pour colonne, rangé par enseignant, et une mise en
 * forme qui tient sur les lignes qu'elle ajoute.
 */
import { describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import writeExcelFile from 'write-excel-file/node';
import readExcelFile from 'read-excel-file/node';
import { ENTETES_DU_PLANNING, feuilleDuPlanning, nomDuPlanning, nomsDesEnseignants, type ColleDuPlanning } from '@/lib/sis/export-semaine-de-colles';

const colle = (c: Partial<ColleDuPlanning>): ColleDuPlanning => ({
  jour: '2026-12-14',
  debut: '12:00',
  fin: '13:00',
  matiere: 'Mathématiques',
  enseignant: 'BASSO',
  classe: 'MPSI 1',
  groupe: 'G1',
  salle: 'Salle 4',
  ...c
});

const ecrire = (feuille: ReturnType<typeof feuilleDuPlanning>) => writeExcelFile([feuille] as never, { fontSize: 10 } as never).toBuffer();
const xmlDe = (octets: Buffer, chemin: string) => strFromU8(unzipSync(new Uint8Array(octets), { filter: (f) => f.name === chemin })[chemin]);

describe('le planning des colles de la semaine', () => {
  it('suit le modèle de la direction, rangé par enseignant, puis par jour et par heure', async () => {
    const feuille = feuilleDuPlanning('2026-12-14', [
      colle({ enseignant: 'TAIBI', jour: '2026-12-15', debut: '13:00', fin: '14:00', classe: 'MP1', groupe: 'G08', salle: 'Salle 6' }),
      colle({ enseignant: null, matiere: 'Physique' }),
      colle({ enseignant: 'BASSO', jour: '2026-12-17', classe: 'MPSI 2' }),
      colle({ enseignant: 'BASSO', jour: '2026-12-15', debut: '13:00', fin: '14:00', groupe: 'G5', salle: 'Salle 15' })
    ]);
    const [relue] = await readExcelFile(await ecrire(feuille));
    expect(relue.sheet).toBe('Semaine 14-12');
    expect(relue.data[0]).toEqual([...ENTETES_DU_PLANNING]);
    expect(relue.data.slice(1).map((l) => l.slice(0, 11))).toEqual([
      ['14/12', 'Mathématiques', 'BASSO', 'MPSI 1', 'G5', 'Colle', '15/12/2026', 'Mardi', '13h00', '14h00', 'Salle 15'],
      ['14/12', 'Mathématiques', 'BASSO', 'MPSI 2', 'G1', 'Colle', '17/12/2026', 'Jeudi', '12h00', '13h00', 'Salle 4'],
      ['14/12', 'Mathématiques', 'TAIBI', 'MP1', 'G08', 'Colle', '15/12/2026', 'Mardi', '13h00', '14h00', 'Salle 6'],
      ['14/12', 'Physique', 'À définir', 'MPSI 1', 'G1', 'Colle', '14/12/2026', 'Lundi', '12h00', '13h00', 'Salle 4']
    ]);
  });

  it('met en rouge « Simulation » et alterne les lignes, y compris celles qu’on ajoute', async () => {
    const xml = xmlDe(await ecrire(feuilleDuPlanning('2026-12-14', [colle({})])), 'xl/worksheets/sheet1.xml');
    expect(xml).toContain('sqref="F2:F400"');
    expect(xml).toContain('$F2="Simulation"');
    expect(xml).toContain('sqref="A2:M400"');
    expect(xml).toContain('MOD(ROW(),2)=0');
    expect(xml).toMatch(/<pane[^>]*ySplit="1"/);
  });

  it('nomme l’enseignant en capitales, avec son prénom quand deux noms se rencontrent', () => {
    const noms = nomsDesEnseignants([
      { id: 'a', nom: 'Hamani', prenom: 'Karim' },
      { id: 'b', nom: 'HAMANI', prenom: 'Sara' },
      { id: 'c', nom: 'Taibi', prenom: 'Omar' }
    ]);
    expect([...noms.values()]).toEqual(['HAMANI Karim', 'HAMANI Sara', 'TAIBI']);
  });

  it('porte la semaine dans le nom du fichier', () => {
    expect(nomDuPlanning('2026-12-14')).toBe('planning_colles_semaine_14122026.xlsx');
  });
});
