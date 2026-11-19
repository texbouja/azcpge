/**
 * **L'export au format** (0.68.4) : ce qu'on exporte se réimporte à
 * l'identique, et ce que le format ne porte pas se dit.
 */
import { describe, expect, it } from 'vitest';
import { GUIDE_D_IMPORT } from '@/lib/formulaires/guide-import';
import { ecrireUnFormulaire, lireLeFichier, lireUnFormulaire, nomDuFichierExporte, type AExporter } from '@/lib/formulaires/import';

const exemples = [...GUIDE_D_IMPORT.matchAll(/~~~json\n([\s\S]*?)\n~~~/g)].map((m) => m[1]);

/** Lire un formulaire brut, l'exporter, le relire : les deux lectures coïncident. */
function allerRetour(brut: unknown, enveloppe = false) {
  const premiere = lireUnFormulaire(brut, enveloppe);
  if (!premiere.ok) throw new Error(premiere.erreurs.join('\n'));
  const { objet, ecartes } = ecrireUnFormulaire({ ...premiere.formulaire.corps, nature: premiere.formulaire.nature });
  const seconde = lireUnFormulaire(JSON.parse(JSON.stringify(objet)));
  if (!seconde.ok) throw new Error(seconde.erreurs.join('\n'));
  return { premiere: premiere.formulaire, seconde: seconde.formulaire, objet, ecartes };
}

describe('exporter un formulaire', () => {
  it.each(exemples.map((e, i) => [i, e] as const))('l’exemple %i du guide fait l’aller-retour', (_i, exemple) => {
    const fichier = lireLeFichier(exemple);
    if (!fichier.ok) throw new Error(fichier.erreur);
    for (const f of fichier.formulaires) {
      const { premiere, seconde, ecartes } = allerRetour(f.brut, f.enveloppe);
      expect(seconde).toEqual(premiere);
      expect(ecartes).toEqual([]);
    }
  });

  it('tous les types, les réglages, les points et les tolérances', () => {
    const { premiere, seconde, objet } = allerRetour({
      format: 'azcpge.formulaire', version: 1, nature: 'quiz', titre: 'Tout', description: 'D', prerequis: '- P', correction: 'aussitot', modifiable: true,
      ouvre_le: '2026-12-01T08:00', ferme_le: '2026-12-02T18:00',
      questions: [
        { type: 'choix_unique', enonce: '$|z|$ ?', choix: ['$|z|$', '$\\|x\\|$'], reponse: '$|z|$', points: 2.5 },
        { type: 'choix_multiple', enonce: 'B', choix: ['a', 'b', 'c'], reponse: ['a', 'c'] },
        { type: 'vrai_faux', enonce: 'C', reponse: false },
        { type: 'nombre', enonce: 'D', reponse: 1.414, tolerance: 0.01 },
        { type: 'texte_court', nom: 'mot', enonce: 'E', reponse: 'norme' },
        { type: 'texte_long', enonce: 'F', obligatoire: false },
        { type: 'echelle', enonce: 'G', min: 0, max: 10 },
        { type: 'classement', enonce: 'H', choix: ['x', 'y'] },
      ],
    });
    expect(seconde).toEqual(premiere);
    // Les noms des questions sont gardés : les copies s'y rattachent.
    expect((objet.questions as Array<{ nom: string }>).map((q) => q.nom)).toEqual(['q1', 'q2', 'q3', 'q4', 'mot', 'q5', 'q6', 'q7']);
  });

  it('un sondage anonyme, sans clé par défaut', () => {
    const { premiere, seconde, objet } = allerRetour({ format: 'azcpge.formulaire', version: 1, nature: 'sondage', titre: 'Avis', anonyme: true, questions: [{ type: 'echelle', enonce: 'Note' }] });
    expect(seconde).toEqual(premiere);
    expect(objet).toEqual({ format: 'azcpge.formulaire', version: 1, nature: 'sondage', titre: 'Avis', anonyme: true, questions: [{ type: 'echelle', nom: 'q1', enonce: 'Note' }] });
  });

  it('une question de l’éditeur : noms aléatoires, réponse numérique en texte, sans libellés Vrai/Faux', () => {
    const f: AExporter = {
      nature: 'quiz', titre: 'Éditeur', description: null, prerequis: null, anonyme: false, modifiable: false, correction: 'a_la_fermeture', ouvreLe: null, fermeLe: null,
      definition: { elements: [
        { type: 'text', inputType: 'number', name: 'qk3x9a1', title: 'Combien ?', correctAnswer: '6', isRequired: true },
        { type: 'boolean', name: 'qz0b2c4', title: 'Vrai ?', correctAnswer: true, isRequired: true, points: 3 },
      ] },
    };
    const { objet, ecartes } = ecrireUnFormulaire(f);
    expect(ecartes).toEqual([]);
    expect(objet.questions).toEqual([
      { type: 'nombre', nom: 'qk3x9a1', enonce: 'Combien ?', reponse: 6 },
      { type: 'vrai_faux', nom: 'qz0b2c4', enonce: 'Vrai ?', reponse: true, points: 3 },
    ]);
    expect(lireUnFormulaire(objet).ok).toBe(true);
  });

  it('garde un choix tel qu’écrit, espace finale comprise : les copies rendues s’y rattachent', () => {
    const { premiere, seconde } = allerRetour({ format: 'azcpge.formulaire', version: 1, nature: 'quiz', titre: 'E', questions: [{ type: 'choix_multiple', enonce: 'A', choix: ['a', 'b '], reponse: ['b'] }] });
    expect(seconde).toEqual(premiere);
    expect(premiere.corps.definition.elements![0]).toMatchObject({ choices: ['a', 'b '], correctAnswer: ['b '] });
  });

  it('dit ce que le format ne porte pas', () => {
    const { ecartes } = ecrireUnFormulaire({
      nature: 'sondage', titre: 'S', description: null, prerequis: null, anonyme: false, modifiable: true, correction: 'a_la_fermeture', ouvreLe: null, fermeLe: null,
      definition: { elements: [{ type: 'radiogroup', name: 'a', title: 'A', choices: [{ value: 'x', text: 'Ex' }, 'y'], visibleIf: '{b} = 1' }] },
    });
    expect(ecartes).toEqual(['questions[0].choix[0] : texte affiché', 'questions[0].visibleIf']);
  });

  it('nomme le fichier par son titre', () => {
    expect(nomDuFichierExporte('EVN : normes / distances', 'quiz')).toBe('EVN normes distances.quiz.json');
    expect(nomDuFichierExporte('  ', 'sondage')).toBe('formulaire.sondage.json');
  });
});
