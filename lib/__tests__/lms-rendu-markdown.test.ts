import { describe, expect, it } from 'vitest';
import { enDiapositives, numeroterLesEncadres, rendreMarkdown, rendreDiapositives, rendreParBlocs } from '@/lib/lms/rendu-markdown';
import { ENCADRES_INTEGRES } from '@/lib/lms/encadres';
import { fichiersAppeles } from '@/lib/lms/fichiers-appeles';
import { enMacros } from '@/lib/lms/preambule';

describe('rendreMarkdown', () => {
  it('ne montre pas un commentaire HTML, même traversé d’une ligne vide (6 nov.)', () => {
    const html = rendreMarkdown('Texte <!-- a\n\nb --> suite.\n\n<!-- **Titre**\n\n(Oral) -->\n\nExercice');
    expect(html).not.toContain('&lt;!--');
    expect(html).not.toContain('Titre');
    expect(html).toContain('Exercice');
  });

  it('chaque bloc prend son sens de son texte : un paragraphe arabe, un paragraphe français (6 nov.)', () => {
    const html = rendreMarkdown('نعتبر الدالة $f$.\n\nSoit $f$.\n\n- أولا\n- second');
    expect(html).toMatch(/<p dir="rtl">نعتبر/);
    expect(html).toMatch(/<p dir="ltr">Soit/);
    expect(html).toMatch(/<ul dir="rtl">\s*<li>أولا/);
    // Une formule en tête ne décide pas du sens ; l'encadré prend celui de son texte.
    expect(rendreMarkdown('$f$ دالة متصلة.')).toMatch(/<p dir="rtl">/);
    expect(rendreMarkdown('> [!remark] ملاحظة\n> نص')).toMatch(/<(div|details) dir="rtl" class="callout"/);
  });

  it('compose les formules par KaTeX, en ligne et en bloc', () => {
    const html = rendreMarkdown('Soit $f(x)=x^2$.\n\n$$\\int_0^1 f$$');
    expect(html).toContain('class="katex"');
    expect(html).toContain('katex-display');
  });

  it('un [[lien]] de page : sa cible, son ancre, son libellé ; une inclusion reste une inclusion (0.32.15)', () => {
    expect(rendreMarkdown('Voir [[convergence]], [[annexes/rappels|les rappels]] et [[convergence#Théorème 2]].')).toContain(
      '<a class="md-lien-page" data-page="convergence">convergence</a>, <a class="md-lien-page" data-page="annexes/rappels">les rappels</a> et <a class="md-lien-page" data-page="convergence" data-ancre="Théorème 2">convergence</a>'
    );
    expect(rendreMarkdown('![[figure.png]]')).not.toContain('md-lien-page');
    expect(rendreMarkdown('[[ ]] et [[a\nb]]')).not.toContain('md-lien-page');
  });

  it('une inclusion montre l’image connue, sinon son nom', () => {
    const images = new Map([['cercle.png', 'blob:x/1']]);
    expect(rendreMarkdown('![[cercle.png]]', { images })).toContain('src="blob:x/1"');
    expect(rendreMarkdown('![Le cercle](cercle.png)', { images })).toContain('src="blob:x/1"');
    expect(rendreMarkdown('![[sujet.pdf#2]]')).toContain('▣ sujet.pdf · p. 2');
  });

  it('une page de PDF, ou toutes ; une page qui n’existe pas reste un repère (0.19)', () => {
    const pages = new Map([['sujet.pdf', ['blob:p/1', 'blob:p/2', 'blob:p/3']]]);
    const deux = rendreMarkdown('![[sujet.pdf#2]]', { pages });
    expect(deux).toContain('src="blob:p/2"');
    expect(deux).not.toContain('blob:p/1');
    const toutes = rendreMarkdown('![[sujet.pdf]]', { pages });
    expect(['blob:p/1', 'blob:p/2', 'blob:p/3'].every((u) => toutes.includes(`src="${u}"`))).toBe(true);
    expect(rendreMarkdown('![[sujet.pdf#9]]', { pages })).toContain('▣ sujet.pdf · p. 9');
  });

  it('la source d’une planche de la banque ne se montre pas ; un --- après une ligne vide trace un filet', () => {
    const html = rendreMarkdown('A\n<!-- banque: S#Planche 1 -->\nB\n\n---\n\nC');
    expect(html).not.toContain('banque:');
    expect(html).toContain('<hr>');
  });
});

describe('enDiapositives', () => {
  it('coupe au --- après une ligne vide, jamais dans le code ni sous un titre souligné', () => {
    expect(enDiapositives('# Un\n\n---\n\n# Deux\n\n---\n\nTrois')).toEqual(['# Un', '# Deux', 'Trois']);
    expect(enDiapositives('Titre\n---\ntexte')).toEqual(['Titre\n---\ntexte']);
    expect(enDiapositives('```\n\n---\n```')).toEqual(['```\n\n---\n```']);
    expect(rendreDiapositives('A\n\n---\n\nB')).toHaveLength(2);
  });
});

describe('les encadrés (0.32.2)', () => {
  it('un encadré se plie : déplié par défaut, plié pour une démonstration, le marqueur l’emporte', () => {
    const html = rendreMarkdown('> [!theorem] TVI\n> Soit $f$.\n\n> [!proof]\n> Dichotomie.\n\n> [!proof]+ Visible\n> Ouverte.\n\n> [!note]- Repliée\n> Texte.');
    const d = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    const etats = Array.from(d.querySelectorAll('details.callout')).map((x) => [x.getAttribute('data-callout'), x.hasAttribute('open')]);
    expect(etats).toEqual([['theorem', true], ['proof', false], ['proof', true], ['note', false]]);
    expect(d.querySelector('details[data-callout="theorem"] .callout-type-label')?.textContent).toBe('Théorème');
    expect(d.querySelector('details[data-callout="theorem"] .callout-title-inner')?.textContent).toBe('TVI');
    // Sans titre, le libellé seul : « Proof » s'efface.
    expect(d.querySelector('details[data-callout="proof"] .callout-title-inner')?.textContent).toBe('');
    expect(d.querySelectorAll('.callout-chevron')).toHaveLength(4);
  });

  it('un type du centre prend son libellé ; un type inconnu se rend quand même', () => {
    const html = rendreMarkdown('> [!rappel] Bornes\n> x\n\n> [!inconnu]\n> y', { encadres: [{ nom: 'rappel', libelle: 'Rappel', numerotation: 'aucune', couleur: 'tip', plie: false, integre: false }] });
    expect(html).toContain('<span class="callout-type-label">Rappel</span>');
    expect(html).toContain('data-callout="inconnu"');
  });
});

describe('un encadré revenu du texte riche', () => {
  it('une ligne vide après le titre : le titre reste le titre, le contenu le contenu', () => {
    const html = rendreMarkdown('> [!theorem]- TVI\n>\n> Soit $f$.');
    const d = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
    expect(d.querySelector('.callout-title-inner')?.textContent).toBe('TVI');
    expect(d.querySelector('.callout-content')?.textContent).toContain('Soit');
  });
});

describe('bloc à bloc (0.32.4)', () => {
  it('un bloc par élément de tête, avec sa source ; le même rendu que d’un tenant', () => {
    const texte = '# Titre\n\nUn $x$.\n\n- a\n- b\n\n> [!theorem] T\n> Soit $f$.\n\n---\n\n$$\\int f$$';
    const blocs = rendreParBlocs(texte);
    expect(blocs.map((b) => b.genre)).toEqual(['titre', 'texte', 'texte', 'encadre', 'filet', 'texte']);
    expect(blocs[3].source).toBe('> [!theorem] T\n> Soit $f$.');
    expect(blocs.map((b) => b.html).join('').replace(/\s+/g, '')).toBe(rendreMarkdown(texte).replace(/\s+/g, ''));
  });

  it('une source déjà rendue se relit, au même HTML', () => {
    const a = rendreParBlocs('Un.\n\nDeux $y$.');
    const b = rendreParBlocs('Un !\n\nDeux $y$.');
    expect(b[1].html).toBe(a[1].html);
  });

  it('les encadrés se numérotent dans l’ordre du texte, une suite par numérotation', () => {
    const d = document.createElement('div');
    d.innerHTML = rendreParBlocs('> [!theorem]\n> a\n\n> [!exercise]\n> b\n\n> [!proof]\n> c\n\n> [!definition]\n> d').map((b) => b.html).join('');
    numeroterLesEncadres(d, ENCADRES_INTEGRES);
    expect(Array.from(d.querySelectorAll<HTMLElement>('.callout-type-label')).map((x) => x.dataset.numero ?? '')).toEqual(['1', '1', '', '2']);
  });
});

describe('les fichiers qu’un texte appelle (0.32.4)', () => {
  it('ses images, sous les deux écritures ; ni les pages de planche, ni les absents', () => {
    const texte = 'Voir ![[cercle.png]] et ![La figure](mon%20graphe.png).\n\n![[Sujet#Planche 2]] ![[absent.png]]';
    expect(fichiersAppeles(texte, ['cercle.png', 'mon graphe.png', 'autre.png', 'Sujet'])).toEqual(['cercle.png', 'mon graphe.png']);
  });
});

describe('l’en-tête YAML ne se rend pas (0.32.7)', () => {
  it('ni à l’écran, bloc à bloc, ni en diapositive', () => {
    const texte = '---\ntype: cours\n---\n# Titre\n\nTexte.\n\n---\n\nSuite.';
    expect(rendreMarkdown(texte)).not.toContain('type');
    expect(rendreParBlocs(texte).map((b) => b.html).join('')).not.toContain('cours');
    expect(rendreDiapositives(texte)).toHaveLength(2);
  });
});

describe("l'encadré en ligne (0.64)", () => {
  it("l'indication : son libellé ouvre le paragraphe, sans pli ni titre à part", () => {
    const html = rendreMarkdown('> [!indication]\n> On pourra raisonner par récurrence.');
    expect(html).toContain('callout-en-ligne');
    expect(html).not.toContain('<details');
    expect(html).toMatch(/<p dir="ltr"><span class="callout-title"><span class="callout-type-label">Indication<\/span><\/span> On pourra/);
  });

  it('un titre écrit suit le libellé', () => {
    expect(rendreMarkdown('> [!indication] Question 3\n> Utiliser 2.')).toMatch(/Indication<\/span><span class="callout-title-inner"> Question 3<\/span><\/span> Utiliser 2\./);
  });
});


describe('une figure SVG (0.64)', () => {
  it("s'inclut par son nom, marquée pour l'écran sombre ; une autre image, non", () => {
    const images = new Map([['Physique LSR — 01.svg', 'blob:a'], ['photo.png', 'blob:b']]);
    const html = rendreMarkdown('![[Physique LSR — 01.svg]]\n\n![[photo.png]]', { images });
    expect(html).toContain('<img class="md-image md-figure" src="blob:a" alt="Physique LSR — 01.svg">');
    expect(html).toContain('<img class="md-image" src="blob:b" alt="photo.png">');
  });

  it("une figure en data: (l'origine opaque d'imageBlobUrl) passe le nettoyage", () => {
    const url = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=';
    const html = rendreMarkdown('![[f.svg]]', { images: new Map([['f.svg', url]]) });
    expect(html).toContain(`src="${url}"`);
  });
});

describe('le préambule du centre (0.32.11)', () => {
  it('ses commandes valent dans toute formule ; un autre préambule recompose', () => {
    expect(rendreMarkdown('$x\\in\\R$')).toContain('mathbb');
    const abs = enMacros([{ nom: '\\abs', corps: '\\left|#1\\right|' }]);
    expect(rendreParBlocs('$\\abs{x}$', { macros: abs })[0].html).not.toContain('katex-error');
    expect(rendreParBlocs('$\\abs{x}$', { macros: enMacros([]) })[0].html).toContain('#cc0000');
  });

  it('un \\gdef ne déborde pas sur la formule suivante', () => {
    const [premiere, seconde] = rendreMarkdown('$\\gdef\\y{Y}\\y$ puis $\\y$').split(' puis ');
    expect(premiere).not.toContain('#cc0000');
    expect(seconde).toContain('#cc0000');
  });
});

describe('les cellules de code (0.70.1)', () => {
  it('```python exec : une cellule, son code échappé', () => {
    const html = rendreMarkdown('```python exec\nprint(1 < 2)\n```');
    expect(html).toContain('<div class="md-cellule"><pre><code class="language-python">print(1 &lt; 2)</code></pre></div>');
  });

  it('sans la marque, un exemple de code', () => {
    const html = rendreMarkdown('```python\nprint(1)\n```');
    expect(html).not.toContain('md-cellule');
    expect(html).toContain('<code class="language-python">');
  });
});

describe('l’illustration d’une publication du Mur (0.66)', () => {
  it('absente, ![[illustration]] ne montre rien ; présente, l’image', () => {
    expect(rendreMarkdown('Avant\n\n![[illustration]]\n\nAprès')).not.toContain('▣');
    const html = rendreMarkdown('![[illustration]]', { images: new Map([['illustration', '/api/lms/blog/a/fichiers/corde.jpg']]) });
    expect(html).toContain('src="/api/lms/blog/a/fichiers/corde.jpg"');
  });

  it('un autre fichier absent garde son repère', () => {
    expect(rendreMarkdown('![[figure.png]]')).toContain('▣ figure.png');
  });

  it('un lien vers un fichier joint le télécharge ; un autre lien reste tel quel', () => {
    const liens = new Map([['guide ia.md', '/api/lms/blog/a/fichiers/guide%20ia.md?telecharger']]);
    const html = rendreMarkdown('[le guide](guide%20ia.md) et [ailleurs](https://py.mpstar.ma)', { liens });
    expect(html).toContain('href="/api/lms/blog/a/fichiers/guide%20ia.md?telecharger"');
    expect(html).toContain('download="guide ia.md"');
    expect(html).toContain('href="https://py.mpstar.ma"');
  });
});

describe('une ligne de plusieurs images (0.63.1)', () => {
  const images = new Map([['a.png', '/a'], ['b.png', '/b']]);

  it('se montre en miniatures', () => {
    expect(rendreMarkdown('![[a.png]] ![[b.png]]', { images })).toContain('<p class="md-vignettes">');
  });

  it('une figure seule reste à sa taille, une image dans une phrase aussi', () => {
    expect(rendreMarkdown('![[a.png]]', { images })).not.toContain('md-vignettes');
    expect(rendreMarkdown('Voir ![[a.png]] et ![[b.png]].', { images })).not.toContain('md-vignettes');
  });
});
