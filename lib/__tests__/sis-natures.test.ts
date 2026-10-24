import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import {
  cleDeLaNature,
  descendEnSeances,
  estUneNature,
  estUneNatureDePeriode,
  estUneNatureDeRegle,
  MOT_DE_LA_NATURE,
  NATURES_DE_PERIODE,
  NATURES_DE_REGLE,
  NATURES_DE_SEANCE
} from '@/lib/sis/natures';

// Les vocabulaires du temps vivaient à plusieurs endroits — la base, les
// routes, les formulaires. Le TD est entré dans trois d'entre eux, et la
// route qui pose une règle l'a refusé pendant que le formulaire le proposait.
//
// Cette épreuve tient les listes et les `CHECK` de la base côte à côte. Elle
// relit **toutes** les migrations dans l'ordre et retient la dernière
// contrainte posée sur chaque table : c'est celle qui vaut, et une épreuve
// clouée à un numéro de migration mentirait dès la suivante.

const RACINE = join(process.cwd(), 'db/migrations');

/** La dernière liste qu'un `CHECK (type IN (…))` pose sur cette table. */
function vocabulaireEnBase(table: string): string[] | null {
  let dernier: string[] | null = null;

  for (const fichier of readdirSync(RACINE).sort()) {
    const sql = readFileSync(join(RACINE, fichier), 'utf8');
    const morceaux = sql.split(/ALTER TABLE\s+/i).slice(1);

    for (const morceau of morceaux) {
      if (!morceau.startsWith(table)) continue;
      const trouve = morceau.match(/CHECK \(\s*type IN \(([^)]*)\)\s*\)/i);
      if (trouve) dernier = trouve[1].split(',').map((v) => v.trim().replace(/^'|'$/g, ''));
    }
  }

  return dernier;
}

describe('les vocabulaires du temps', () => {
  it('une séance peut être tout ce que la base accepte, ni plus ni moins', () => {
    expect(vocabulaireEnBase('seances')?.sort()).toEqual([...NATURES_DE_SEANCE].sort());
  });

  it('une règle reste ce qui se répète : son vocabulaire ne s’élargit pas', () => {
    expect(vocabulaireEnBase('regles_seance')?.sort()).toEqual([...NATURES_DE_REGLE].sort());
  });

  it('une période garde les natures de l’agenda, et elles seules', () => {
    expect(vocabulaireEnBase('periodes')?.sort()).toEqual([...NATURES_DE_PERIODE].sort());
  });
});

describe('une séance accueille ce qui descend d’une période', () => {
  it('un devoir surveillé est une nature de séance', () => {
    // Jusqu'au 20 sept., l'intégration l'écrivait `preparation` : la nature
    // se perdait en descendant, et la grille n'avait plus rien à afficher.
    expect(estUneNature('devoir')).toBe(true);
    expect(estUneNature('concours')).toBe(true);
    expect(estUneNature('vacance')).toBe(true);
  });

  it('le trimestre n’en est pas une — il encadre l’année, il n’y pose rien', () => {
    expect(estUneNatureDePeriode('trimestre')).toBe(true);
    expect(estUneNature('trimestre')).toBe(false);
  });

  it('la fenêtre du colloscope non plus — les colles se calculent (0.22)', () => {
    expect(estUneNatureDePeriode('colloscope')).toBe(true);
    expect(estUneNature('colloscope')).toBe(false);
    expect(descendEnSeances('colloscope')).toBe(false);
    expect(descendEnSeances('trimestre')).toBe(false);
    // Les périodes spéciales n'occupent aucun créneau (Sadik, 25 oct.).
    for (const n of ['vacance', 'concentration', 'concours']) expect(descendEnSeances(n)).toBe(false);
    expect(descendEnSeances('devoir')).toBe(true);
  });

  it('la colle est une séance, qui descend du colloscope et non de l’Agenda (0.22)', () => {
    // Le rattrapage se pose dans l'Agenda (Sadik, 26 sept.) et n'y descend
    // pas ; la colle est une séance (Sadik, 27 sept.), que le colloscope
    // intègre lui-même.
    expect(estUneNatureDePeriode('colle')).toBe(true);
    expect(estUneNature('colle')).toBe(true);
    expect(estUneNatureDeRegle('colle')).toBe(false);
    expect(descendEnSeances('colle')).toBe(false);
  });

  it('une règle ne peut pas être des vacances', () => {
    expect(estUneNatureDeRegle('vacance')).toBe(false);
    expect(estUneNatureDeRegle('td')).toBe(true);
  });

  it('une nature inventée se refuse partout', () => {
    expect(estUneNature('kholle')).toBe(false);
    expect(estUneNatureDeRegle('kholle')).toBe(false);
    expect(estUneNatureDePeriode('kholle')).toBe(false);
  });
});

describe('chaque nature sait se dire', () => {
  it('à l’écran, dans le vocabulaire où elle est née', () => {
    expect(cleDeLaNature('td')).toBe('type_td');
    expect(cleDeLaNature('devoir')).toBe('periode_devoir');
  });

  it('et hors de l’application, en toutes lettres', () => {
    // Le titre d'un événement part dans l'agenda d'un téléphone, qui ne porte
    // aucune de nos traductions.
    expect(Object.keys(MOT_DE_LA_NATURE).sort()).toEqual([...NATURES_DE_SEANCE].sort());
    for (const mot of Object.values(MOT_DE_LA_NATURE)) expect(mot.trim()).not.toBe('');
  });
});
