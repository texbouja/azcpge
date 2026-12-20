import { describe, expect, it } from 'vitest';
import { formule as brute } from '@/lib/cpgekit/maths';
import { convertir, lireLesReglages, numero } from '@/lib/cpgekit/document';
import { jetons, sansConditions, enTexte } from '@/lib/cpgekit/lexique';

/** Une formule traduite, sans ses blancs de bord. */
const formule = (...a: Parameters<typeof brute>) => brute(...a).trim();

/** **Le convertisseur cpgekit** (0.64) : les mathématiques d'après le kit, la structure d'après le sujet. */
describe('les mathématiques de cpgemath', () => {
  it('les symboles et les raccourcis hérités', () => {
    expect(formule('x\\in\\R,\\ \\veps\\leq 1')).toBe('x\\in\\mathbb{R},\\space \\varepsilon\\leqslant 1');
    expect(formule('\\opn{cond}(P)')).toBe('\\operatorname{cond}(P)');
  });

  it('les délimiteurs : automatiques, ou à la taille dite', () => {
    expect(formule('\\delim(a)')).toBe('\\left(a\\right)');
    expect(formule('\\delim\\sz1|x|')).toBe('\\bigl|x\\bigr|');
    expect(formule('\\delim\\{x\\tq x>0\\}')).toBe('\\left\\{x\\;\\middle|\\;x>0\\right\\}');
    expect(formule('\\nm{x}')).toBe('\\left\\Vert x\\right\\Vert');
  });

  it('les intervalles et le produit scalaire, selon les réglages du sujet', () => {
    expect(formule('\\icc{0,1}\\ioo{a,b}')).toBe('\\left[0\\,;\\,1\\right]\\left]a\\,;\\,b\\right[');
    expect(formule('\\iic{1,n}')).toBe('\\llbracket 1\\,;\\,n\\rrbracket');
    expect(formule('\\interv]0,\\pi[')).toBe('\\left]0\\,;\\,\\pi\\right[');
    expect(formule('\\sprod{x,y}')).toBe('\\left\\langle x\\,;\\,y\\right\\rangle');
    expect(formule('\\sprod{x,y}', false, { sprodSep: '|' })).toBe('\\left\\langle x\\,\\middle|\\,y\\right\\rangle');
  });

  it('les opérateurs qui prennent un délimiteur', () => {
    expect(formule('\\xPr(X=1)\\xEs_{X}(Y)')).toBe('\\mathbf{P}\\left(X=1\\right)\\mathbf{E}_{X}\\left(Y\\right)');
    expect(formule('\\xcos[\\theta]')).toBe('\\cos\\left[\\theta\\right]');
    expect(formule('\\xsum_{k=1}^n(a_k)')).toBe('\\sum_{k=1}^{n}\\left(a_k\\right)');
  });

  it('la transposée, à gauche ou à droite', () => {
    expect(formule('\\trans A')).toBe('{}^{\\mathsf{t}}{A}');
    expect(formule('\\trans A', false, { transpose: 'droite' })).toBe('{A}^{\\top}');
  });

  it('les quantificateurs : un symbole centré, des mots dans la ligne', () => {
    expect(formule('\\xforall x\\in A\\; f(x)=0', true)).toBe('\\forall x\\in A\\quad  f(x)=0');
    expect(formule('\\xforall x\\in A\\; f(x)=0')).toBe('\\text{pour tout }x\\in A\\text{, } f(x)=0');
    expect(formule('\\xexists x\\in A\\; f(x)=0')).toBe('\\text{il existe }x\\in A\\text{ tel que } f(x)=0');
  });

  it('les fractions et les dérivées : centrées, ou dans la ligne', () => {
    expect(formule('\\xfrac{a+b}{2}', true)).toBe('\\frac{a+b}{2}');
    expect(formule('\\xfrac{a+b}{2}')).toBe('{(a+b)}/{2}');
    expect(formule('\\xfrac{{a+b}}{2}')).toBe('{{a+b}}/{2}');
    expect(formule('\\xderp fz (x,y)', true)).toBe('\\frac{\\partial f}{\\partial z}\\left(x,y\\right)');
  });

  it('les matrices, selon leur délimiteur', () => {
    expect(formule('\\xmatrix(a&b\\\\c&d)')).toBe('\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}');
    expect(formule('\\xmatrix|a|')).toBe('\\begin{vmatrix}a\\end{vmatrix}');
  });

  it('fulldelim : chaque parenthèse à sa taille', () => {
    expect(formule('\\fulldelim{a(\\frac12)^n}', true)).toBe('a\\left(\\frac 12\\right)^n');
  });

  it('une espace de contrôle en fin de ligne ne colle pas au \\end qui suit', () => {
    expect(brute('a\\\n')).toBe('a\\space ');
  });
});

describe('la structure', () => {
  const sujet = (corps: string) => `\\begin{document}\n\\begin{epreuve}{id}\n${corps}\n\\end{epreuve}\n\\end{document}`;

  it('les questions : un numéro en gras, la solution repliée et titrée de lui', () => {
    const md = convertir(sujet('\\xques Soit $x\\in\\R$.\n\\begin{solution}\nOn a $x=x$.\n\\end{solution}\n\\xques Ensuite.')).markdown;
    expect(md).toContain('**1.** Soit $x\\in\\mathbb{R}$.');
    expect(md).toContain('> [!solution]- 1\n> On a $x=x$.');
    expect(md).toContain('**2.** Ensuite.');
  });

  it('après une partie, \\r reprend la numérotation ; sinon elle repart', () => {
    const md = convertir(sujet('\\cpgesetlabel{parti}{|A|}\\xques Un.\n\\wparti{Suite}\n\\xques\\r Deux.\n\\wparti{Autre}\n\\xques Trois.')).markdown;
    expect(md).toContain('## A — Suite');
    expect(md).toContain('**2.** Deux.');
    expect(md).toContain('**1.** Trois.');
  });

  it('\\zques\\r après une partie : le premier niveau reprend, les sous-questions repartent', () => {
    const md = convertir(sujet('\\cpgesetlabel{enumii}{|Q|.|a|}\\zques\n\\xques+ Un.\n\\xques Deux.\n\\wparti{P}\n\\zques\\r\n\\xques+ Trois.')).markdown;
    expect(md).toContain('**1.a.** Un.');
    expect(md).toContain('**2.**');
    expect(md).toContain('**2.a.** Trois.');
  });

  it('une liste dans une question : une vraie liste', () => {
    const md = convertir(sujet('\\xques Calculer :\n\\xit $a$ ;\n\\xit $b$.\n\\exit')).markdown;
    expect(md).toContain('1. $a$ ;');
    expect(md).toContain('2. $b$.');
  });

  it('les sous-questions, selon \\cpgesetlabel', () => {
    const md = convertir(sujet('\\cpgesetlabel{enumii}{|Q|.|a|}\\xques Un.\n\\xques+ Sous.\n\\xques Autre.\n\\xques- Deux.')).markdown;
    expect(md).toMatch(/\*\*1\.a\.\*\* Sous\.[\s\S]*\*\*1\.b\.\*\* Autre\.[\s\S]*\*\*2\.\*\* Deux\./);
  });

  it('les formules centrées : alignées, encadrées, numérotées, avec leur texte', () => {
    const md = convertir(sujet('\\<\\n\\lb{e1}\\lt{donc}\\fr{} a=b\\>\nVoir \\xeqref\\n{e1}.')).markdown;
    expect(md).toContain('$$\n\\text{donc}\\quad \\boxed{a=b}\\tag{1}\n$$');
    expect(md).toContain('Voir (1).');
  });

  it('les listes : numérotées à la façon du sujet, puis à puces', () => {
    const md = convertir(sujet('\\xit\\op{n=|I|,d=\\bfseries##1.} Un.\n\\xit\\i Puce.\n\\exit-\n\\xit Deux.\n\\exit')).markdown;
    expect(md).toContain('**I.** Un.');
    expect(md).toContain('- Puce.');
    expect(md).toContain('**II.** Deux.');
  });

  it('les encadrés : théorème, mini, N.B.', () => {
    const md = convertir(sujet('\\begin{xtheo}\nÉnoncé.\n\\end{xtheo}\n\\begin{mini}{Attention!}\nPrudence.\n\\end{mini}\n\\nb Note.\\endnb')).markdown;
    expect(md).toContain('> [!theorem]\n> Énoncé.');
    expect(md).toContain('> [!remark] Attention!\n> Prudence.');
    expect(md).toContain('> [!remark] N.B.\n> Note.');
  });

  it('les théorèmes de cpgecon : définition, notations, lemme, leur titre', () => {
    const md = convertir(sujet('\\begin{xdefi}(Suite de Cauchy)\nUne suite.\n\\end{xdefi}\n\\begin{xnota}\nOn note.\n\\end{xnota}\n\\begin{xlemm*}\nLemme.\n\\end{xlemm*}')).markdown;
    expect(md).toContain('> [!definition] Suite de Cauchy\n> Une suite.');
    expect(md).toContain('> [!notation]\n> On note.');
    expect(md).toContain('> [!lemma]\n> Lemme.');
  });

  it("l'indication a son encadré, jamais une remarque", () => {
    const md = convertir(sujet('\\ind on pourra raisonner par récurrence.\\endind\n\\begin{mini}{ind}\nUtiliser 2.\n\\end{mini}')).markdown;
    expect(md).toContain('> [!indication]\n> on pourra raisonner par récurrence.');
    expect(md).toContain('> [!indication]\n> Utiliser 2.');
    expect(md).not.toContain('Indication');
  });

  it('les acronymes : la forme longue, ou la courte', () => {
    const md = convertir(sujet('Une \\vap, des \\acp{vap}, une \\acs{vap}.')).markdown;
    expect(md).toContain('Une valeur propre, des valeurs propres, une vap.');
  });

  it('le titre long de \\devoir est celui du sujet', () => {
    expect(convertir('\\begin{document}\\devoir{X 2026 Math A}[Court](Le titre long)\\end{document}').titre).toBe('Le titre long');
  });

  it('une commande inconnue se relève', () => {
    expect([...convertir(sujet('\\inconnue{x} texte')).inconnues.keys()]).toEqual(['inconnue']);
  });
});

describe("les devoirs d'avant cpgekit", () => {
  const enonce = (corps: string) => `\\begin{document}\n\\begin{enonce}{cen20}\n${corps}\n\\end{enonce}\n\\endinput\nAu-delà.\n\\end{document}`;
  const corrige = (corps: string) => `\\begin{corrige}{cen20}\n${corps}\n\\end{corrige}\n\\endinput\n\\xsol Au-delà.`;

  it('parties, sous-parties et questions comme le kit les compose : \\r reprend, sinon la numérotation repart', () => {
    const md = convertir(enonce("\\partie(Suites)\n\\souspartie(\\'Etude de $f(x)$)\n\\xques Un.\n\\xques Deux.\n\\exit\n\\souspartie(Autre)\n\\xques\\r Trois.\n\\zques Quatre.\n\\xques+ Cinq.\n\\exit\n\\souspartie(Encore)\n\\xques Six.")).markdown;
    expect(md).toContain('## 1 — Suites');
    expect(md).toContain('### 1.A — Étude de $f(x)$');
    expect(md).toContain('**1.2.** Deux.');
    expect(md).toContain('**1.3.** Trois.');
    expect(md).toContain('**1.4.1.** Cinq.');
    expect(md).toContain('**1.1.** Six.');
    expect(md).not.toContain('Au-delà');
  });

  it('le corrigé à part : chaque \\xsol sous sa question, ses titres tus, ce qui suit un titre ouvre la solution suivante', () => {
    const c = convertir(enonce('\\partie(A)\n\\souspartie(B)\n\\xques Un.\n\\exit\nAprès.\n\\souspartie(C)\n\\xques Deux.\n\\xques Trois.'), {
      corrige: corrige('\\parti{A}\\partii{B}\n\\xsol S1.\n\\resultat{$x=1$}\n\\partii{C}\n\\begin{nb}Note.\\end{nb}\n\\xsol S2.'),
    });
    expect(c.markdown).toContain('**1.1.** Un.\n\n> [!solution]- 1.1\n> S1.\n>\n> **$x=1$**\n\nAprès.');
    expect(c.markdown).toContain('**1.1.** Deux.\n\n> [!solution]- 1.1\n> > [!remark] N.B.\n> > Note.\n>\n> S2.');
    expect(c.markdown).not.toContain('[!solution]- 1.2');
    expect(c.solutions).toEqual({ posees: 2, restantes: 0 });
  });

  it('{xmath} numérotée, et \\ref la renvoie', () => {
    const md = convertir(enonce('\\xques Q.'), { corrige: corrige('\\xsol\n\\begin{xmath}\\label{eq:a}x=1\\end{xmath}\nPar (\\ref{eq:a}).') }).markdown;
    expect(md).toContain('x=1\\tag{1}');
    expect(md).toContain('Par (1).');
  });

  it('le code garde ses blancs, \\mini(…) et \\formule[…]{…}', () => {
    const md = convertir(enonce('\\begin{lstlisting}[language=Python]\ndef f(n):\n\treturn n % 2\n\\end{lstlisting}\n\\mini(Remarque) Vrai.\n\\endmini\n\\formule[On a]{H=\\Pmatrix{a}}\nFa\\c con.')).markdown;
    expect(md).toContain('```python\ndef f(n):\n    return n % 2\n```');
    expect(md).toContain('> [!remark] Remarque\n> Vrai.');
    expect(md).toContain('\\text{On a}\\quad H=\\begin{pmatrix}a\\end{pmatrix}');
    expect(md).toContain('Façon.');
  });

  it("{array}[t]{r@{…}l} et \\multicolumn : ce que KaTeX connaît", () => {
    expect(formule('\\begin{array}[t]{r@{\\hskip.5ex}l}\\multicolumn{1}{c}{\\vdots}&a\\end{array}')).toBe('\\begin{array}{rl}{\\vdots}&a\\end{array}');
  });
});

describe('les outils', () => {
  it('les numéros : arabes, lettres, romains, raccourcis', () => {
    expect(numero('|1|', 3)).toBe('3');
    expect(numero('|Q|.|a|', 2, { Q: '4' })).toBe('4.b');
    expect(numero('partie |A|', 1)).toBe('partie A');
    expect(numero('|I|.', 4)).toBe('IV.');
    expect(numero('|Q|\\itshape|a|', 1, { Q: '3' })).toBe('3a');
  });

  it('les réglages du sujet et du maître', () => {
    expect(lireLesReglages('\\cpgesetupmath{transpose={r}}\n', '\\cpgesetupmath{inner product={separator=|}}\n')).toEqual({ transpose: 'droite', sprodSep: '|' });
  });

  it('les conditions de mise en page : la branche de l’écran', () => {
    // TeX avale l'espace qui suit `\\fi`, comme toute espace après un mot de contrôle.
    expect(enTexte(sansConditions(jetons('\\ifcompact A\\else B\\fi C')))).toBe('BC');
  });
});

/** **La classe `cpgecon`** (0.98) : ce qu'elle ajoute à cpgedev. */
describe('les sujets de cpgecon', () => {
  const source = [
    '\\begin{document}',
    '\\cpgesetfoot[|classe|][][|pages|](|pages|)()(|classe|)',
    '\\cpgesethead[|problem|][][]()()(|document| -- |periode|)',
    '\\parindent0pt',
    '\\parskip=1.5ex plus 1pt',
    '\\begin{sujet}{kar1}\\op{auteur={M. K}}(suites)',
    '\\cpgesetdeco{enumii}{\\bfseries#1}',
    '\\bigcenterskip=\\medskipamount',
    'Un texte.',
    '\\begin{xlemm}(de Fekete) La limite existe.\\end{xlemm}',
    '\\begin{center}\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}\\end{center}',
    'La suite.',
    '\\end{sujet}',
    '\\end{document}'
  ].join('\n');

  it('le sujet, le lemme, la mise en page tue', () => {
    const c = convertir(source);
    expect(c.inconnues.size).toBe(0);
    expect(c.markdown).toContain('Un texte.');
    expect(c.markdown).toContain('> [!lemma] de Fekete');
    expect(c.markdown).not.toMatch(/=|kar1|suites|\||\d(pt|ex)|plus/);
  });

  it('les formats compacts : le site prend la forme large', () => {
    const c = convertir(['\\begin{document}', 'On pose \\telmath{g=f+1.} Puis', '\\<\\al{} a&=b\\ifbool{compact}{\\\\&\\qquad}{}+c\\>', '\\end{document}'].join('\n'));
    expect(c.inconnues.size).toBe(0);
    expect(c.markdown).toContain('On pose $g=f+1.$ Puis');
    expect(c.markdown).toMatch(/a&=b\s*\+c/);
  });

  it('une figure TikZ : son image à sa place, sa source à part', () => {
    const c = convertir(source, { nomDeFigure: (n) => `s-figure-${n}.svg` });
    expect(c.markdown).toMatch(/\n\n!\[\[s-figure-1\.svg\]\]\n\nLa suite\./);
    expect(c.figures).toEqual([{ nom: 's-figure-1.svg', source: '\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}' }]);
  });
});
