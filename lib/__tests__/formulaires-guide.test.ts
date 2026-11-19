/**
 * **Le guide d'import tient parole** (0.68.3) : chacun de ses exemples JSON
 * passe l'importeur, et sa table des types est celle de la règle.
 */
import { describe, expect, it } from 'vitest';
import { GUIDE_D_IMPORT } from '@/lib/formulaires/guide-import';
import { lireLeFichier, lireUnFormulaire, TYPES_IMPORT } from '@/lib/formulaires/import';
import { corriger, verifierLaDefinition } from '@/lib/formulaires/definition';

const exemples = [...GUIDE_D_IMPORT.matchAll(/~~~json\n([\s\S]*?)\n~~~/g)].map((m) => m[1]);

describe('le guide d’import', () => {
  it('a ses exemples', () => {
    expect(exemples.length).toBeGreaterThanOrEqual(3);
  });

  it.each(exemples.map((e, i) => [i, e] as const))('l’exemple %i passe l’importeur', (_i, exemple) => {
    const fichier = lireLeFichier(exemple);
    expect(fichier).toMatchObject({ ok: true });
    if (!fichier.ok) return;
    for (const f of fichier.formulaires) {
      const l = lireUnFormulaire(f.brut, f.enveloppe);
      expect(l.ok ? [] : l.erreurs).toEqual([]);
      if (l.ok) expect(verifierLaDefinition(l.formulaire.corps.definition)).toEqual({ ok: true });
    }
  });

  it('le quiz d’exemple se corrige, et ses formules gardent leurs barres obliques', () => {
    const quiz = exemples.map((e) => lireLeFichier(e)).find((f) => f.ok && (f.formulaires[0].brut as { nature?: string }).nature === 'quiz' && (f.formulaires[0].brut as { titre?: string }).titre === 'Normes et distances');
    expect(quiz?.ok).toBe(true);
    if (!quiz?.ok) return;
    const l = lireUnFormulaire(quiz.formulaires[0].brut);
    if (!l.ok) throw new Error(l.erreurs.join('\n'));
    const [q1, q2, , q4, q5] = l.formulaire.corps.definition.elements!;
    expect(q2.choices).toContain('$\\{A \\mid \\det A = 1\\}$');
    expect(String(q4.title)).toContain('\\\\ 3 & 4');
    const juste = corriger(l.formulaire.corps.definition, { [q1.name]: 'La séparation', [q2.name]: q2.correctAnswer, q3: false, [q4.name]: 6, [q5.name]: '1,41' });
    expect(juste).toMatchObject({ note: 20, bareme: 6.5 });
  });

  it('nomme tous les types de la règle', () => {
    for (const t of TYPES_IMPORT) expect(GUIDE_D_IMPORT).toContain(`"${t}"`);
  });
});
