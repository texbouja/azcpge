import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { caseDuFormat, FORMAT_PAR_DEFAUT, formatDeLAdresse } from '@/lib/sis/format-des-planches';
import { creneauAffiche, sourceDeLaPlanche, sourceDesPlanchesDuGroupe, sourceDuDocument } from '@/lib/sis/planche';
import { composer } from '@/lib/sis/typst';
import { pagesDuPdf } from '@/lib/sis/pages-pdf';
import { imposer } from '@/lib/sis/imposition';
import { sourceDesRapports, sourceDuRapport } from '@/lib/sis/rapport-de-colle';

const entete = {
  matiere: 'Maths', colleur: 'Sadik BOUJAIDA', classe: 'MP2', creneau: 'lundi 28/09 · 12:00–13:00',
  salle: 'Salle MP 2', groupe: 'G6', eleve: 'Mohamed Barae LAASRI', programme: 'Séries entières', annee: '2026-2027'
};

describe('la source d’une planche', () => {
  it('passe les énoncés en chaîne, jamais en code', () => {
    const s = sourceDeLaPlanche(entete, '# Titre"\n#panic("non")');
    expect(s).toContain('raw-typst: false');
    expect(s).toContain('"# Titre\\"\\n#panic(\\"non\\")"');
    expect(s).not.toMatch(/^#panic/m);
  });
});

it('le format : la case est la feuille coupée sur sa longueur, ou en quatre ; l’adresse ne sort pas des listes', () => {
  expect(caseDuFormat({ papier: 'A4', paysage: true, par: 2 })).toEqual({ feuille: [297, 210], colonnes: 2, lignes: 1, case: [148.5, 210] });
  expect(caseDuFormat({ papier: 'A4', paysage: false, par: 2 })).toEqual({ feuille: [210, 297], colonnes: 1, lignes: 2, case: [210, 148.5] });
  expect(caseDuFormat({ papier: 'A3', paysage: false, par: 4 }).case).toEqual([148.5, 210]);
  expect(formatDeLAdresse(new URLSearchParams('papier=A3&orientation=portrait&par=1'))).toEqual({ papier: 'A3', paysage: false, par: 1 });
  expect(formatDeLAdresse(new URLSearchParams('papier=toString&orientation=x&par=3'))).toEqual({ papier: 'A4', paysage: true, par: 2 });
});

it('le créneau se lit comme écrit, sans fuseau', () => {
  expect(creneauAffiche('2026-09-28T12:00:00', '2026-09-28T13:00:00')).toBe('lundi 28/09 · 12:00–13:00');
  expect(creneauAffiche('2026-10-04T08:30', '2026-10-04T09:30')).toBe('dimanche 04/10 · 08:30–09:30');
});

// **Avec le vrai binaire** quand il est là (la machine, l'image) : les paquets
// du dépôt, pas de réseau — comme l'image les déclare.
const BINAIRE = process.env.TYPST_BIN ?? '/usr/local/bin/typst';
const RACINE = join(__dirname, '..', '..');
describe.skipIf(!existsSync(BINAIRE))('la planche, composée par Typst', () => {
  process.env.TYPST_PACKAGE_PATH = join(RACINE, 'typst', 'paquets');
  process.env.TYPST_PACKAGE_CACHE_PATH = '/nonexistent';
  process.env.TYPST_FONT_PATHS = join(RACINE, 'typst', 'polices');

  it('un PDF : titre, formules en ligne et en bloc, liste, tableau', async () => {
    const pdf = await composer(sourceDeLaPlanche(entete, '## Exercice 1\n\nSoit $f(x) = \\sum_{n\\ge 0} a_n x^n$.\n\n$$\\int_0^1 x^2\\,dx$$\n\n1. Montrer\n2. En déduire\n\n| x | f(x) |\n| --- | --- |\n| 0 | 1 |\n'));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  it('un énoncé en pièces : texte, une page de PDF du dépôt, un nom introuvable (0.22.9)', async () => {
    const depot = await composer('= Figure\n#pagebreak()\n= Page 2');
    const pieces = [
      { texte: '## Introduction\n\nSoit $f$ continue.' },
      { depot: { chemin: '/d-1.pdf', pages: 2, page: 2 } },
      { introuvable: 'absente.png' },
      { texte: '1. Montrer que $f$ est bornée.' }
    ];
    const pdf = await composer(sourceDeLaPlanche(entete, pieces), 'pdf', { 'd-1.pdf': depot });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  it('une image du dépôt garde sa taille, ramenée à la largeur au besoin (0.22.9)', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const pieces = [{ texte: 'Soit la figure :' }, { depot: { chemin: '/d-2.png', pages: null } }];
    const sortie = await composer(sourceDeLaPlanche(entete, pieces), 'pdf', { 'd-2.png': png });
    expect(sortie.length).toBeGreaterThan(100);
  }, 30_000);

  it('un nom introuvable passe en donnée, jamais en code', () => {
    const s = sourceDeLaPlanche(entete, [{ introuvable: '#panic("non")' }]);
    expect(s).not.toMatch(/^#panic/m);
    expect(s).toContain('\\"non\\"');
  });

  it('les planches d’un groupe : A4 paysage, deux élèves par page', async () => {
    const depot = await composer('= Exercice importé');
    const { eleve: _eleve, ...commun } = entete;
    const pdf = await composer(
      sourceDesPlanchesDuGroupe(commun, [
        { eleve: 'Adam KHERBACH', enonces: '## Exercice\n\nSoit $E$ un espace vectoriel.' },
        { eleve: 'Hatim LAZAAR', enonces: { chemin: '/depot-1.pdf', pages: 1 } },
        { eleve: 'Mohamed Riad RAMI', enonces: null }
      ]),
      'pdf',
      { 'depot-1.pdf': depot }
    );
    expect(await pagesDuPdf(pdf)).toEqual({ pages: 3 });
    expect(await pagesDuPdf(await imposer(pdf, FORMAT_PAR_DEFAUT))).toEqual({ pages: 2 });
  }, 30_000);

  it('le format choisi : une planche longue coule sur la case suivante, puis les cases se posent sur la feuille', async () => {
    const { eleve: _eleve, ...commun } = entete;
    const longue = Array.from({ length: 40 }, (_, i) => `${i + 1}. Soit $f_${i}$ une fonction continue sur $[0,1]$.`).join('\n\n');
    const planches = [
      { eleve: 'Adam KHERBACH', enonces: longue },
      { eleve: 'Hatim LAZAAR', enonces: 'Court.' },
      { eleve: 'Mohamed Riad RAMI', enonces: null }
    ];
    const a5 = await composer(sourceDesPlanchesDuGroupe(commun, planches, undefined, { papier: 'A4', paysage: false, par: 2 }));
    const cases = (await pagesDuPdf(a5)) as { pages: number };
    expect(cases.pages).toBeGreaterThan(3);
    expect(await pagesDuPdf(await imposer(a5, { papier: 'A4', paysage: false, par: 2 }))).toEqual({ pages: Math.ceil(cases.pages / 2) });
    const a4 = await composer(sourceDesPlanchesDuGroupe(commun, planches, undefined, { papier: 'A4', paysage: false, par: 1 }));
    expect(await pagesDuPdf(await imposer(a4, { papier: 'A4', paysage: false, par: 1 }))).toEqual({ pages: 3 });
    const quart = await composer(sourceDesPlanchesDuGroupe(commun, planches, undefined, { papier: 'A3', paysage: true, par: 4 }));
    expect(await pagesDuPdf(await imposer(quart, { papier: 'A3', paysage: true, par: 4 }))).toEqual({ pages: 1 });
  }, 60_000);

  it('un commentaire raw-typst n’est pas exécuté', async () => {
    const pdf = await composer(sourceDeLaPlanche(entete, 'Texte\n\n<!--raw-typst #panic("exécuté") -->\n'));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  it('un PDF déposé : une page de planche par page, sous le bandeau', async () => {
    const depot = await composer('= Exercice 1\n#pagebreak()\n= Exercice 2\n#pagebreak()\n= Exercice 3');
    expect(await pagesDuPdf(depot)).toEqual({ pages: 3 });
    const planche = await composer(sourceDeLaPlanche(entete, { chemin: '/depot.pdf', pages: 3 }), 'pdf', { 'depot.pdf': depot });
    expect(await pagesDuPdf(planche)).toEqual({ pages: 3 });
  }, 30_000);

  it('une image déposée ; un nom de fichier qui sortirait du dossier se refuse', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const pdf = await composer(sourceDeLaPlanche(entete, { chemin: '/depot.png', pages: null }), 'pdf', { 'depot.png': png });
    expect(await pagesDuPdf(pdf)).toEqual({ pages: 1 });
    await expect(composer('x', 'pdf', { '../x.png': png })).rejects.toThrow('nom de fichier refusé');
  }, 30_000);

  it('un PDF illisible n’a pas de pages', async () => {
    expect(await pagesDuPdf(Buffer.from('pas un pdf'))).toHaveProperty('raison');
  });

  it('le préambule du centre : ses commandes, arguments compris (0.32.11)', async () => {
    const preambule = [{ nom: '\\R', corps: '\\mathbb{R}' }, { nom: '\\abs', corps: '\\left|#1\\right|' }];
    const source = sourceDeLaPlanche(entete, 'Soit $\\abs{x}\\in\\R$.\n\n$$\\sum \\abs{u_n}$$', preambule);
    expect(source).toContain('math: maths');
    expect(source).toContain('\\\\newcommand{\\\\abs}[1]{\\\\left|#1\\\\right|}');
    const pdf = await composer(source);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  it('un SVG joint à un article du Mur se compose (0.66)', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="black"/></svg>');
    const pdf = await composer(sourceDuDocument('Essai', [{ texte: 'Avant.' }, { depot: { chemin: '/f-0.svg', pages: null } }, { texte: 'Après.' }]), 'pdf', { 'f-0.svg': svg });
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  // Une formule à moitié tapée ne casse pas l'aperçu : il se recompose à la frappe.
  it('une formule inachevée compose quand même', async () => {
    const pdf = await composer(sourceDeLaPlanche(entete, 'Soit $\\frac{1}{'));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);
});


describe.skipIf(!existsSync(BINAIRE))('le rapport de colle, composé par Typst', () => {
  const ev = {
    absent: false, note: 14.5, bareme: 20, observations: 'Bonne maîtrise.\nCalculs à soigner.',
    rubriques: [{ libelle: 'Maîtrise du cours', note: 4.5, maximum: 5 }, { libelle: 'Calculer', note: 2, maximum: 3 }]
  };
  it('noté, avec sa planche tapée : l’élève, les informations, l’énoncé, l’évaluation, sur une page', async () => {
    const pdf = await composer(sourceDuRapport(entete, ev, '## Exercice\n\n$\\int_0^1 x\\,dx$'));
    expect(await pagesDuPdf(pdf)).toEqual({ pages: 1 });
  }, 30_000);
  it('absent, sans planche : une page', async () => {
    const pdf = await composer(sourceDuRapport(entete, { ...ev, absent: true, note: null, observations: null }, null));
    expect(await pagesDuPdf(pdf)).toEqual({ pages: 1 });
  }, 30_000);
  it('avec un PDF déposé de deux pages : ses pages dans le fil, l’évaluation après', async () => {
    const depot = await composer('= A\n#pagebreak()\n= B');
    const pdf = await composer(sourceDuRapport(entete, ev, { chemin: '/depot.pdf', pages: 2 }), 'pdf', { 'depot.pdf': depot });
    // Chaque page de PDF tient sous l'intitulé de sa zone : la première avec
    // l'élève et les informations, la seconde avec l'évaluation.
    expect(await pagesDuPdf(pdf)).toEqual({ pages: 2 });
  }, 30_000);
  it('plusieurs rapports, un seul document : chacun commence sa page, aucun ne déborde sur l’autre (0.22.2)', async () => {
    const depot = await composer('= A');
    const rapports = [
      { entete, evaluation: ev, enonces: '## Exercice 1' as string | { chemin: string; pages: number } | null },
      { entete: { ...entete, eleve: 'Autre ÉLÈVE' }, evaluation: { ...ev, observations: null }, enonces: null },
      { entete, evaluation: ev, enonces: { chemin: '/depot-2.pdf', pages: 1 } }
    ];
    const fichiers = { 'depot-2.pdf': depot };
    const seuls = await Promise.all(rapports.map(async (r) => (await pagesDuPdf(await composer(sourceDesRapports([r]), 'pdf', fichiers))) as { pages: number }));
    const ensemble = await pagesDuPdf(await composer(sourceDesRapports(rapports), 'pdf', fichiers));
    expect(ensemble).toEqual({ pages: seuls.reduce((n, x) => n + x.pages, 0) });
  }, 30_000);
  // Les observations s'écrivent en Markdown, formules comprises : le PDF les
  // compose comme l'écran les rend (13 oct.).
  it('les observations : Markdown et formules, composés', async () => {
    const source = sourceDuRapport(entete, { ...ev, observations: 'Traiter la question 1 dans une base $(e,u(e),\\cdots,u^{n-1}(e))$ de $E$. **Bien.**' }, null);
    expect(source).toMatch(/cmarker\.render\(b\.texte, math: maths, html: html-du-centre, raw-typst: false/);
    expect(await pagesDuPdf(await composer(source))).toEqual({ pages: 1 });
  }, 30_000);
  it('une formule inachevée dans les observations compose quand même', async () => {
    const pdf = await composer(sourceDuRapport(entete, { ...ev, observations: 'Une base $(e,u(e),\\cdots,u^{n-1}(e)$ de $E$.' }, null));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);
  it('les observations sont du texte, jamais du code', () => {
    expect(sourceDuRapport(entete, { ...ev, observations: '#panic("x")' }, null)).not.toMatch(/^#panic/m);
  });
});
