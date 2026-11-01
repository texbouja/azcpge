import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { COMPORTEMENTS_PAR_DEFAUT, descendEnSeances, MOT_DE_LA_NATURE, NATURES_DE_PERIODE, NATURES_DE_REGLE, NATURES_DE_SEANCE, NATURES_HORS_DE_L_AGENDA } from '@/lib/sis/natures';

// Depuis 0.03.10, la liste vit dans `natures_du_temps`, posée par la
// migration 0164 ; le code garde les valeurs d'origine, dont le calcul se
// sert quand la base ne dit rien. Cette épreuve tient les deux côte à côte :
// une nature d'origine oubliée par la migration ferait refuser par la clé
// étrangère ce que le socle pose.

const SQL = readFileSync(join(process.cwd(), 'db/migrations/0164-les-types-et-les-natures.sql'), 'utf8');

/** Les natures que la migration pose : `(id, libelle, …, comportement, …)`. */
const posees = [...SQL.matchAll(/^\s*\('([a-z]+)',\s*'([^']+)',\s*(?:NULL|'[^']*'),\s*\w+,\s*\w+,\s*'(\w+)'/gm)].map((m) => ({ id: m[1], libelle: m[2], comportement: m[3] }));
const cochees = (colonne: string) => {
  const m = new RegExp(`SET ${colonne} = true WHERE id IN \\(([^)]*)\\)`).exec(SQL);
  return (m?.[1] ?? '').split(',').map((v) => v.trim().replace(/^'|'$/g, '')).sort();
};

describe('la migration 0164 pose les natures d’origine', () => {
  it('toutes celles que le socle connaît, ni plus ni moins', () => {
    const connues = new Set<string>([...NATURES_DE_REGLE, ...NATURES_DE_PERIODE, ...NATURES_DE_SEANCE]);
    expect(posees.map((p) => p.id).sort()).toEqual([...connues].sort());
  });

  it('les Types de l’emploi du temps sont les natures de règle — l’Atelier reste à l’Agenda (Sadik, 1er nov.)', () => {
    expect(cochees('regle')).toEqual([...NATURES_DE_REGLE].sort());
  });

  it('les Natures de l’Agenda sont celles qu’il proposait, le conseil de classe excepté (24 oct.)', () => {
    expect(cochees('periode')).toEqual(NATURES_DE_PERIODE.filter((n) => !(NATURES_HORS_DE_L_AGENDA as readonly string[]).includes(n)).sort());
  });

  it('les comportements posés sont ceux d’origine — ce qui posait en remplaçant remplace depuis 0166', () => {
    const SQL_0166 = readFileSync(join(process.cwd(), 'db/migrations/0166-ce-qui-pose-et-ce-qui-remplace.sql'), 'utf8');
    const passees = (/WHERE id IN \(([^)]*)\)/.exec(SQL_0166)?.[1] ?? '').split(',').map((v) => v.trim().replace(/^'|'$/g, ''));
    for (const p of posees) {
      const comportement = p.comportement === 'pose' && passees.includes(p.id) ? 'remplace' : p.comportement;
      expect(comportement === 'interrompt').toBe(COMPORTEMENTS_PAR_DEFAUT.interrompent.has(p.id));
      expect(comportement === 'remplace').toBe(COMPORTEMENTS_PAR_DEFAUT.remplacent.has(p.id));
      expect(comportement === 'pose').toBe(COMPORTEMENTS_PAR_DEFAUT.posent.has(p.id));
    }
  });

  it('les libellés sont les mots d’origine', () => {
    for (const p of posees) if (p.id in MOT_DE_LA_NATURE) expect(p.libelle).toBe(MOT_DE_LA_NATURE[p.id as keyof typeof MOT_DE_LA_NATURE]);
  });
});

describe('ce qu’une période fait, à l’origine', () => {
  it('le trimestre, la fenêtre du colloscope, le rattrapage et l’échéance TIPE ne posent rien', () => {
    for (const n of ['trimestre', 'colloscope', 'colle', 'tipe']) expect(descendEnSeances(n)).toBe(false);
  });

  it('les périodes spéciales n’occupent aucun créneau (Sadik, 25 oct.) ; un devoir pose ses séances', () => {
    for (const n of ['vacance', 'concentration', 'concours']) expect(descendEnSeances(n)).toBe(false);
    expect(descendEnSeances('devoir')).toBe(true);
  });
});
