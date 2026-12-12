import JSZip from 'jszip';

/**
 * **Le dérivé d'un modèle de lettre** (chantier 0.97, lot 2) — la copie du
 * `.docx` de la direction, ses champs remplis au nom de l'élève.
 *
 * Un champ s'écrit comme la direction les écrit déjà, entre crochets :
 * `[Prénom NOM élève]`, `[date]`, `[Nom de l’établissement]`,
 * `[Prénom NOM professeur]`. Le libellé se lit sans casse, sans accents ni
 * espaces doubles, apostrophe droite ou courbe. Un crochet que la table ne
 * connaît pas reste tel quel, visible, pour que l'enseignant le corrige ; un
 * champ connu mais sans valeur aussi.
 *
 * **Word coupe un champ en morceaux** en l'enregistrant (correcteur,
 * révisions, une lettre retouchée) : `[Prénom ` dans un run, `NOM élève]`
 * dans le suivant. Le champ se cherche donc dans le texte du paragraphe
 * entier ; sa valeur prend la place du premier morceau, et garde sa mise en
 * forme ; les morceaux suivants perdent ce qui appartenait au champ.
 *
 * Pur : des octets en entrée, des octets en sortie.
 */

/** Ce qu'un champ peut devenir. */
export type CleDeChamp = 'eleve' | 'prenom' | 'nom' | 'classe' | 'niveau' | 'annee' | 'organisme' | 'precision' | 'enseignant' | 'matiere' | 'date' | 'etablissement';

export type ValeursDesChamps = Partial<Record<CleDeChamp, string | null>>;

/** Un libellé sans casse, sans accents, sans ponctuation d'apostrophe, aux espaces simples. */
export function libelleNormalise(libelle: string): string {
  return libelle
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Les libellés reconnus, déjà normalisés. Ceux des modèles du centre d'abord. */
const LIBELLES: Record<string, CleDeChamp> = Object.fromEntries(
  (
    [
      ['Prénom NOM élève', 'eleve'],
      ['Prénom NOM de l’élève', 'eleve'],
      ['Nom de l’élève', 'eleve'],
      ['élève', 'eleve'],
      ['Prénom élève', 'prenom'],
      ['Prénom', 'prenom'],
      ['NOM élève', 'nom'],
      ['Nom', 'nom'],
      ['Classe', 'classe'],
      ['Niveau', 'niveau'],
      ['Année', 'annee'],
      ['Année scolaire', 'annee'],
      ['Organisme', 'organisme'],
      ['Précision', 'precision'],
      ['Programme', 'precision'],
      ['Prénom NOM professeur', 'enseignant'],
      ['Prénom NOM enseignant', 'enseignant'],
      ['Professeur', 'enseignant'],
      ['Enseignant', 'enseignant'],
      ['Matière', 'matiere'],
      ['date', 'date'],
      ['Nom de l’établissement', 'etablissement'],
      ['Établissement', 'etablissement']
    ] as const
  ).map(([l, c]) => [libelleNormalise(l), c])
);

export const cleDuLibelle = (libelle: string): CleDeChamp | null => LIBELLES[libelleNormalise(libelle)] ?? null;

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** `2026-12-12` → `12 décembre 2026` ; `2026-12-01` → `1er décembre 2026`. Pur. */
export function dateEnLettres(jour: string): string {
  const [a, m, j] = jour.split('-').map(Number);
  return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`;
}

const decoder = (s: string) =>
  s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi, (_, e: string) =>
    e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === 'apos' ? "'" : e === 'amp' ? '&' : String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  );
const encoder = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const TEXTE = /<w:t(\s[^>]*)?>([^<]*)<\/w:t>|<w:t(\s[^>]*)?\/>/g;
const PARAGRAPHE = /<w:p[\s>][\s\S]*?<\/w:p>/g;
const CHAMP = /\[([^[\]]{1,80})\]/g;

/** Remplit les champs d'un paragraphe ; rend le XML et le nombre de champs remplis. */
function remplirLeParagraphe(xml: string, valeurs: ValeursDesChamps): { xml: string; remplis: number } {
  const morceaux: Array<{ debut: number; fin: number; attrs: string; texte: string }> = [];
  for (const m of xml.matchAll(TEXTE)) {
    morceaux.push({ debut: m.index!, fin: m.index! + m[0].length, attrs: m[1] ?? m[3] ?? '', texte: decoder(m[2] ?? '') });
  }
  if (!morceaux.length) return { xml, remplis: 0 };
  const tout = morceaux.map((m) => m.texte).join('');
  if (!tout.includes('[')) return { xml, remplis: 0 };

  // Où commence chaque morceau dans le texte du paragraphe.
  const offsets: number[] = [];
  let o = 0;
  for (const m of morceaux) {
    offsets.push(o);
    o += m.texte.length;
  }
  const textes = morceaux.map((m) => m.texte);
  let remplis = 0;
  // De la fin vers le début : les positions de ce qui précède ne bougent pas.
  const champs = [...tout.matchAll(CHAMP)].reverse();
  for (const c of champs) {
    const cle = cleDuLibelle(c[1]);
    const valeur = cle ? valeurs[cle] : null;
    if (!valeur) continue;
    const debut = c.index!;
    const fin = debut + c[0].length;
    const i = offsets.findLastIndex((x) => x <= debut);
    const j = offsets.findLastIndex((x) => x < fin);
    if (i === j) {
      const t = textes[i];
      textes[i] = t.slice(0, debut - offsets[i]) + valeur + t.slice(fin - offsets[i]);
    } else {
      textes[i] = textes[i].slice(0, debut - offsets[i]) + valeur;
      for (let k = i + 1; k < j; k++) textes[k] = '';
      textes[j] = textes[j].slice(fin - offsets[j]);
    }
    remplis++;
  }
  if (!remplis) return { xml, remplis: 0 };

  let sortie = '';
  let curseur = 0;
  morceaux.forEach((m, k) => {
    sortie += xml.slice(curseur, m.debut);
    const attrs = /xml:space=/.test(m.attrs) ? m.attrs : `${m.attrs} xml:space="preserve"`;
    sortie += textes[k] ? `<w:t${attrs}>${encoder(textes[k])}</w:t>` : `<w:t${attrs}/>`;
    curseur = m.fin;
  });
  sortie += xml.slice(curseur);
  return { xml: sortie, remplis };
}

/** Remplit les champs d'une partie du document (corps, en-tête, pied de page). Pur. */
export function remplirLaPartie(xml: string, valeurs: ValeursDesChamps): { xml: string; remplis: number } {
  let remplis = 0;
  const sortie = xml.replace(PARAGRAPHE, (p) => {
    const r = remplirLeParagraphe(p, valeurs);
    remplis += r.remplis;
    return r.xml;
  });
  return { xml: sortie, remplis };
}

const PARTIES = /^word\/(document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;

/** **Le dérivé** : le `.docx` du modèle, ses champs remplis. */
export async function deriverLeModele(docx: Uint8Array | ArrayBuffer, valeurs: ValeursDesChamps): Promise<{ docx: Uint8Array; remplis: number }> {
  const zip = await JSZip.loadAsync(docx);
  let remplis = 0;
  for (const nom of Object.keys(zip.files)) {
    if (!PARTIES.test(nom)) continue;
    const xml = await zip.file(nom)!.async('string');
    const r = remplirLaPartie(xml, valeurs);
    if (r.remplis) {
      zip.file(nom, r.xml);
      remplis += r.remplis;
    }
  }
  const sortie = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return { docx: sortie, remplis };
}

/** Les champs d'un modèle, connus ou non : ce que l'onglet *Modèles* montre. */
export async function champsDuModele(docx: Uint8Array | ArrayBuffer): Promise<{ connus: CleDeChamp[]; inconnus: string[] }> {
  const zip = await JSZip.loadAsync(docx);
  const connus = new Set<CleDeChamp>();
  const inconnus = new Set<string>();
  for (const nom of Object.keys(zip.files)) {
    if (!PARTIES.test(nom)) continue;
    const xml = await zip.file(nom)!.async('string');
    for (const p of xml.match(PARAGRAPHE) ?? []) {
      const texte = [...p.matchAll(TEXTE)].map((m) => decoder(m[2] ?? '')).join('');
      for (const c of texte.matchAll(CHAMP)) {
        const cle = cleDuLibelle(c[1]);
        if (cle) connus.add(cle);
        else inconnus.add(c[1]);
      }
    }
  }
  return { connus: [...connus], inconnus: [...inconnus] };
}
