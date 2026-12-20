/**
 * **Les encadrés** (chantier 0.32.2) — les *callouts* d'Obsidian, repris
 * d'azprose : `> [!type] Titre`, puis le contenu en citation ; `[!type]-`
 * replié, `[!type]+` déplié. Les noms de types sont ceux d'azprose, pour
 * qu'un document passe de l'un à l'autre ; les libellés sont français.
 *
 * Un type a un libellé, une couleur, une numérotation (*théorèmes*,
 * *exercices*, aucune) et un état *plié par défaut* — celui des
 * démonstrations et des solutions. Les types intégrés se règlent ; le
 * centre en ajoute (Paramètres › Encadrés, l'administration seule).
 *
 * Pur : ni base, ni DOM.
 */
export type Numerotation = 'theoremes' | 'exercices' | 'aucune';
export const NUMEROTATIONS: readonly Numerotation[] = ['theoremes', 'exercices', 'aucune'];

export type Couleur = 'info' | 'tip' | 'success' | 'warning' | 'danger' | 'example' | 'quote' | 'todo' | 'proof' | 'rose';
/** Les couleurs, en clair et en sombre. `proof` : le style à part des contenus pliés. */
export const COULEURS: ReadonlyArray<{ id: Couleur; clair: string; sombre: string }> = [
  { id: 'info', clair: '#3b82f6', sombre: '#6b9eeb' },
  { id: 'tip', clair: '#16a34a', sombre: '#72b886' },
  { id: 'success', clair: '#059669', sombre: '#5fbf9a' },
  { id: 'warning', clair: '#d97706', sombre: '#e6a94c' },
  { id: 'danger', clair: '#dc2626', sombre: '#e06464' },
  { id: 'example', clair: '#7c3aed', sombre: '#b496e6' },
  { id: 'quote', clair: '#64748b', sombre: '#94a3b8' },
  { id: 'todo', clair: '#ea580c', sombre: '#f0a060' },
  { id: 'proof', clair: '#475569', sombre: '#a3b1c2' },
  { id: 'rose', clair: '#db2777', sombre: '#e88bb4' }
];

export interface TypeDEncadre {
  /** Le nom écrit dans `[!nom]` : minuscules, chiffres, tirets. */
  nom: string;
  libelle: string;
  numerotation: Numerotation;
  couleur: Couleur;
  /** Replié tant qu'on ne le déplie pas, sans `+` ni `-`. */
  plie: boolean;
  /** Intégré : se règle, ne se retire pas. */
  integre: boolean;
  /**
   * **En ligne** (0.64) : le libellé ouvre le texte, sur sa première ligne —
   * une indication tient en peu de place. Ni pli, ni titre à part.
   */
  enLigne?: boolean;
}

export const ENCADRES_INTEGRES: readonly TypeDEncadre[] = [
  { nom: 'theorem', libelle: 'Théorème', numerotation: 'theoremes', couleur: 'warning', plie: false, integre: true },
  { nom: 'proposition', libelle: 'Proposition', numerotation: 'theoremes', couleur: 'warning', plie: false, integre: true },
  // Le lemme (0.98) : ce que `\begin{xlemm}` de cpgecon devient.
  { nom: 'lemma', libelle: 'Lemme', numerotation: 'theoremes', couleur: 'warning', plie: false, integre: true },
  { nom: 'definition', libelle: 'Définition', numerotation: 'theoremes', couleur: 'info', plie: false, integre: true },
  // Les notations d'un sujet (0.98, `\begin{xnota}` de cpgecon) : sans numéro, comme dans le PDF.
  { nom: 'notation', libelle: 'Notations', numerotation: 'aucune', couleur: 'info', plie: false, integre: true },
  { nom: 'remark', libelle: 'Remarque', numerotation: 'theoremes', couleur: 'tip', plie: false, integre: true },
  { nom: 'example', libelle: 'Exemple', numerotation: 'theoremes', couleur: 'example', plie: false, integre: true },
  { nom: 'exercise', libelle: 'Exercice', numerotation: 'exercices', couleur: 'danger', plie: false, integre: true },
  // Les contenus en place, visibles dépliés seulement (Sadik, 10 oct.).
  { nom: 'proof', libelle: 'Démonstration', numerotation: 'aucune', couleur: 'proof', plie: true, integre: true },
  { nom: 'solution', libelle: 'Solution', numerotation: 'aucune', couleur: 'proof', plie: true, integre: true },
  // Le témoignage d'un oral (0.39) : replié, son titre dit la note ; une couleur à lui (17 oct.).
  { nom: 'temoignage', libelle: 'Témoignage', numerotation: 'aucune', couleur: 'rose', plie: true, integre: true },
  // L'indication d'une question (0.64, Sadik 18 oct.) : en ligne, pour tenir peu de place.
  { nom: 'indication', libelle: 'Indication', numerotation: 'aucune', couleur: 'quote', plie: false, integre: true, enLigne: true }
];

/**
 * Les types d'Obsidian, que le greffon connaît (son icône) : ils se rendent,
 * et la complétion les propose ; leur couleur est la leur.
 */
export const TYPES_D_OBSIDIAN: Readonly<Record<string, Couleur>> = {
  note: 'info', abstract: 'info', summary: 'info', tldr: 'info', info: 'info', todo: 'todo',
  tip: 'tip', hint: 'tip', important: 'tip', success: 'success', check: 'success', done: 'success',
  question: 'info', help: 'info', faq: 'info', warning: 'warning', caution: 'warning', attention: 'warning',
  failure: 'danger', fail: 'danger', missing: 'danger', danger: 'danger', error: 'danger', bug: 'danger',
  quote: 'quote', cite: 'quote'
};

export const NOM_DE_TYPE = /^[a-z][a-z0-9-]{0,29}$/;
const LIBELLE_MAX = 40;

/**
 * **Les types du centre** : les intégrés, réglés par ce que le centre a gardé,
 * puis les siens. Ce qui ne se lit pas est écarté. Pur.
 */
export function lesTypes(garde: unknown): TypeDEncadre[] {
  const lus = Array.isArray(garde) ? garde : [];
  const propre = (x: unknown): Omit<TypeDEncadre, 'integre'> | null => {
    const o = (x ?? {}) as Record<string, unknown>;
    const nom = typeof o.nom === 'string' ? o.nom.trim().toLowerCase() : '';
    if (!NOM_DE_TYPE.test(nom)) return null;
    const libelle = typeof o.libelle === 'string' && o.libelle.trim() ? o.libelle.trim().slice(0, LIBELLE_MAX) : nom;
    const numerotation = NUMEROTATIONS.includes(o.numerotation as Numerotation) ? (o.numerotation as Numerotation) : 'aucune';
    const couleur = COULEURS.some((c) => c.id === o.couleur) ? (o.couleur as Couleur) : 'info';
    return { nom, libelle, numerotation, couleur, plie: o.plie === true };
  };
  const reglages = lus.map(propre).filter((x): x is NonNullable<typeof x> => !!x);
  const integres = ENCADRES_INTEGRES.map((t) => {
    const r = reglages.find((x) => x.nom === t.nom);
    return r ? { ...t, ...r, integre: true } : t;
  });
  const vus = new Set(integres.map((t) => t.nom));
  const siens: TypeDEncadre[] = [];
  for (const r of reglages) {
    if (vus.has(r.nom) || r.nom in TYPES_D_OBSIDIAN) continue;
    vus.add(r.nom);
    siens.push({ ...r, integre: false });
  }
  return [...integres, ...siens];
}

/** Ce qui se garde en base : tout, intégrés compris (leurs réglages). Pur. */
export function aGarder(types: TypeDEncadre[]): Array<Omit<TypeDEncadre, 'integre'>> {
  return types.map(({ integre: _i, ...t }) => t);
}

const couleur = (id: Couleur) => COULEURS.find((c) => c.id === id) ?? COULEURS[0];

/**
 * **La feuille de style des encadrés** : la couleur de chaque type, le style
 * à part des contenus pliés, et le numéro que le rendu a posé (0.32.4).
 * `portee` : le sélecteur du rendu.
 */
export function feuilleDesEncadres(types: TypeDEncadre[], portee = '.md-rendu'): string {
  const regles: string[] = [];
  const tous: Array<{ nom: string; couleur: Couleur; numerotation: Numerotation }> = [
    ...Object.entries(TYPES_D_OBSIDIAN).map(([nom, c]) => ({ nom, couleur: c, numerotation: 'aucune' as Numerotation })),
    ...types
  ];
  for (const t of tous) {
    const s = `${portee} .callout[data-callout="${t.nom}"]`;
    const c = couleur(t.couleur);
    regles.push(`${s} { --callout: ${c.clair}; }`, `.dark ${s} { --callout: ${c.sombre}; }`);
    if (t.couleur === 'proof') regles.push(`${s} { border-left-style: dashed; background: transparent; }`);
  }
  // Le numéro, posé au rendu (`numeroterLesEncadres`) : un bloc isolé ne transmet pas de compteur CSS.
  regles.push(`${portee} .callout-type-label[data-numero]::after { content: " " attr(data-numero); }`);
  return regles.join('\n');
}

/**
 * **Les encadrés, pour Typst** (le PDF des documents et des planches) :
 * cmarker ne les connaît pas, et y écrirait `[!theorem]`. La ligne du
 * marqueur devient un titre gras, numéroté comme à l'écran — *Théorème 2 —
 * Valeurs intermédiaires* —, la citation garde le contenu ; plié ou non, il
 * s'imprime. Rien ne se lit dans un bloc de code. Pur.
 */
export function encadresPourTypst(texte: string, types: readonly TypeDEncadre[]): string {
  const compteurs: Record<Exclude<Numerotation, 'aucune'>, number> = { theoremes: 0, exercices: 0 };
  let barriere: string | null = null;
  // **Le résultat encadré** (`[!important]`, 6 nov.) : ni citation ni titre,
  // un cadre — `<encadre>`, que `html-du-centre` (lib/sis/planche.ts) rend en filet fin.
  let encadre = false;
  const sortie: string[] = [];
  for (const ligne of texte.split('\n')) {
    if (encadre) {
      const suite = /^\s*>\s?(.*)$/.exec(ligne);
      if (suite) {
        sortie.push(suite[1]);
        continue;
      }
      sortie.push('', '</encadre>', '');
      encadre = false;
    }
    const ouvre = /^\s*(```|~~~)/.exec(ligne);
    if (barriere) {
      if (ouvre && ouvre[1] === barriere) barriere = null;
      sortie.push(ligne);
      continue;
    }
    if (ouvre) {
      barriere = ouvre[1];
      sortie.push(ligne);
      continue;
    }
    const m = /^(\s*(?:>\s*)+)\[!([A-Za-z0-9-]+)\][+-]?\s*(.*)$/.exec(ligne);
    if (!m) {
      sortie.push(ligne);
      continue;
    }
    const nom = m[2].toLowerCase();
    const titre = m[3].trim();
    if (nom === 'important' && /^\s*>\s*$/.test(m[1])) {
      sortie.push('<encadre>', '', ...(titre ? [titre, ''] : []));
      encadre = true;
      continue;
    }
    const t = types.find((x) => x.nom === nom);
    const libelle = t?.libelle ?? nom.charAt(0).toUpperCase() + nom.slice(1);
    const n = t && t.numerotation !== 'aucune' ? ` ${++compteurs[t.numerotation]}` : '';
    // La barre oblique finale : un retour à la ligne, le contenu sous le titre.
    sortie.push(`${m[1]}**${libelle}${n}${titre ? ` — ${titre}` : ''}**\\`);
  }
  if (encadre) sortie.push('', '</encadre>');
  return sortie.join('\n');
}
