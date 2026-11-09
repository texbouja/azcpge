import { describe, expect, it } from 'vitest';
import katex from 'katex';
import { enMacros, enNewcommand, lesCommandes, nombreDArguments, PREAMBULE_PAR_DEFAUT, refusDuPreambule } from '@/lib/lms/preambule';

/** **Le préambule KaTeX** (0.32.11). */
describe('le préambule', () => {
  it('par défaut : les huit ensembles de nombres', () => {
    expect(PREAMBULE_PAR_DEFAUT.map((c) => c.nom).join('')).toBe('\\N\\Z\\Q\\R\\C\\K\\F\\L');
    expect(refusDuPreambule(PREAMBULE_PAR_DEFAUT)).toBeNull();
    const html = katex.renderToString('x\\in\\R,\\ \\L', { macros: enMacros(PREAMBULE_PAR_DEFAUT) });
    expect(html).toContain('mathbb');
  });

  it('les arguments se comptent comme KaTeX les compte', () => {
    expect(nombreDArguments('\\mathbb{R}')).toBe(0);
    expect(nombreDArguments('\\left|#1\\right|_{#2}')).toBe(2);
    expect(refusDuPreambule([{ nom: '\\abs', corps: '\\left|#1\\right|' }])).toBeNull();
  });

  it('pour mitex : des \\newcommand', () => {
    expect(enNewcommand([{ nom: '\\R', corps: '\\mathbb{R}' }, { nom: '\\abs', corps: '\\left|#1\\right|' }])).toBe(
      '\\newcommand{\\R}{\\mathbb{R}}\\newcommand{\\abs}[1]{\\left|#1\\right|}'
    );
  });

  it('ce qui se refuse', () => {
    const refus = (nom: string, corps: string) => refusDuPreambule([{ nom, corps }]);
    expect(refus('R', '\\mathbb{R}')).toMatch(/antislash/);
    expect(refus('\\R1', '\\mathbb{R}')).toMatch(/antislash/);
    expect(refus('\\R', '')).toMatch(/vide/);
    expect(refus('\\R', '\\mathbb{R')).toMatch(/accolades/);
    expect(refus('\\f', 'f(#2)')).toMatch(/sans trou/);
    expect(refus('\\f', '#x')).toMatch(/sans trou/);
    expect(refus('\\left', '(')).toMatch(/réservée/);
    expect(refus('\\x', '\\gdef\\y{1}')).toMatch(/dans une définition/);
    // `\\frac{1}` attend son second argument : un raccourci, accepté (8 nov.). Une formule fausse, non.
    expect(refus('\\x', 'x^1^2')).not.toBeNull();
    expect(refusDuPreambule([{ nom: '\\R', corps: '1' }, { nom: '\\R', corps: '2' }])).toMatch(/double/);
    expect(refusDuPreambule([{ nom: '\\a', corps: '\\b' }, { nom: '\\b', corps: '\\a' }])).toMatch(/elle-même/);
    expect(refus('\\a', '\\a+1')).toMatch(/elle-même/);
  });

  it('la base se relit sans confiance', () => {
    expect(lesCommandes(null)).toBeNull();
    expect(lesCommandes([{ nom: ' \\R ', corps: '\\mathbb{R}' }, 3])).toEqual([{ nom: '\\R', corps: '\\mathbb{R}' }]);
  });
});

describe('essayer une commande (8 nov.)', () => {
  it('un raccourci vers une commande à argument se rend, avec l’argument ajouté', async () => {
    const { essayer, enMacros, refusDuPreambule } = await import('@/lib/lms/preambule');
    const c = [{ nom: '\\opn', corps: '\\operatorname' }];
    const r = essayer(c[0], enMacros(c));
    expect('html' in r && r.appel).toBe('\\opn{x}');
    expect(refusDuPreambule(c)).toBeNull();
    expect(refusDuPreambule([{ nom: '\\bb', corps: '\\mathbb' }])).toBeNull();
  });
  it('une vraie erreur reste une erreur', async () => {
    const { essayer, enMacros } = await import('@/lib/lms/preambule');
    const c = [{ nom: '\\x', corps: '\\inconnue' }];
    expect('erreur' in essayer(c[0], enMacros(c))).toBe(true);
  });
});
