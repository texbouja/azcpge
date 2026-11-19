/**
 * **Les résultats d'un formulaire en classeur** (chantier 0.68) : une feuille
 * des copies (une ligne par répondant, une colonne par question, la note d'un
 * quiz), une feuille par question (les choix et leur compte, la réussite).
 */
import { nomDeFeuille, type Cellule, type Feuille } from '@/lib/sis/export-releves';
import { questionsDe, type Definition } from '@/lib/formulaires/definition';
import { pointsDe } from '@/lib/formulaires/questions';
import type { ResultatsDuFormulaire } from '@/lib/formulaires/en-base';

const gras = (value: string, plus: Partial<Cellule> = {}): Cellule => ({ value, type: String, fontWeight: 'bold', ...plus });
const texte = (v: unknown): Cellule | null => {
  if (v === undefined || v === null || v === '') return null;
  if (typeof v === 'number') return { value: v, type: Number };
  if (Array.isArray(v)) return { value: v.join(', '), type: String };
  if (typeof v === 'boolean') return { value: v ? 'Oui' : 'Non', type: String };
  return { value: String(v), type: String };
};

/** La lettre d'une colonne : 0 → A, 26 → AA. */
export function colonne(i: number): string {
  let n = i + 1;
  let lettres = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    lettres = String.fromCharCode(65 + r) + lettres;
    n = Math.floor((n - 1) / 26);
  }
  return lettres;
}

const nombre = (v: number | null | undefined, format = '0.##'): Cellule | null => (v === null || v === undefined ? null : ({ value: v, type: Number, format } as Cellule));

export function feuillesDesResultats(f: { nature: string; anonyme: boolean; definition: unknown }, r: ResultatsDuFormulaire): Feuille[] {
  const questions = questionsDe(f.definition as Definition);
  const quiz = f.nature === 'quiz';
  const pris = new Set<string>();
  // **Les points** (0.68.2) : une ligne par copie, une colonne par question notée, puis le total, le barème, la note.
  const notees = quiz ? questions.filter((q) => q.correctAnswer !== undefined && q.correctAnswer !== null && q.correctAnswer !== '') : [];
  const points: Feuille | null = quiz
    ? {
        sheet: nomDeFeuille('Points', pris),
        data: [
          [...(f.anonyme ? [] : [gras('Répondant')]), ...notees.map((q) => gras(`${q.title ?? q.name} (${pointsDe(q)})`)), gras('Points'), gras('Barème'), gras('Note /20')],
          ...r.copies.map((c) => [
            ...(f.anonyme ? [] : [texte(c.nom)]),
            ...notees.map((q) => nombre(c.detail?.[q.name])),
            nombre(c.points),
            nombre(c.bareme),
            nombre(c.note, '0.00'),
          ]),
        ],
        columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...notees.map(() => ({ width: 14 })), { width: 9 }, { width: 9 }, { width: 10 }],
        stickyRowsCount: 1,
        stickyColumnsCount: f.anonyme ? 0 : 1,
      }
    : null;
  // **Une question à cases, éclatée en ses choix** (Sadik, 19 nov. 2026 :
  // la restauration) : au Mur, son titre se fusionne au-dessus de ses choix,
  // une sous-colonne par choix, un 1 par choix coché (rien sinon : plus
  // lisible qu'un booléen), et au pied une SOMME — une formule, qui suit une
  // retouche à la main. Les quiz gardent une colonne par question.
  const choixDe = (q: (typeof questions)[number]): string[] | null =>
    !quiz && q.type === 'checkbox' && Array.isArray(q.choices) && q.choices.length ? (q.choices as unknown[]).map((c) => (typeof c === 'object' && c ? String((c as { value?: unknown }).value ?? '') : String(c))) : null;
  const eclatee = questions.some((q) => choixDe(q));
  const coche = (v: unknown, c: string) => (Array.isArray(v) ? v.map(String).includes(c) : String(v ?? '') === c);
  // Une formule s'écrit sans « = » : la balise <f> de l'OOXML n'en porte pas (la
  // bibliothèque recopie la valeur telle quelle, malgré l'exemple de sa documentation).
  const formule = (f: string, cache: number): Cellule => ({ value: f.replace(/^=/, ''), type: 'Formula', fontWeight: 'bold', align: 'center', cache });
  const nomDesDetails = nomDeFeuille('Détails', pris);

  if (eclatee) {
    // Où vit chaque chose dans « Détails » : les colonnes de chaque question, les lignes des copies et du total.
    const premiere = f.anonyme ? 0 : 1;
    const colonnes = new Map<string, number[]>();
    let col = premiere;
    for (const q of questions) {
      const n = choixDe(q)?.length ?? 1;
      colonnes.set(q.name, Array.from({ length: n }, (_, k) => col + k));
      col += n;
    }
    const debut = 3;
    const fin = 2 + r.copies.length;
    const ligneDuTotal = fin + 1;
    const compte = (q: (typeof questions)[number], ch: string) => r.copies.filter((c) => coche(c.donnees[q.name], ch)).length;
    const somme = (c: number, cache: number) => (r.copies.length ? formule(`=SUM(${colonne(c)}${debut}:${colonne(c)}${fin})`, cache) : ({ value: 0, type: Number, fontWeight: 'bold', align: 'center' } as Cellule));
    const details: Feuille = {
      sheet: nomDesDetails,
      data: [
        [
          ...(f.anonyme ? [] : [gras('Répondant', { rowSpan: 2, alignVertical: 'center' })]),
          ...questions.flatMap((q) => {
            const choix = choixDe(q);
            return choix ? [gras(q.title ?? q.name, { columnSpan: choix.length, align: 'center' }), ...choix.slice(1).map(() => null)] : [gras(q.title ?? q.name, { rowSpan: 2, alignVertical: 'center' })];
          }),
        ],
        [...(f.anonyme ? [] : [null]), ...questions.flatMap((q) => choixDe(q)?.map((c) => gras(c, { align: 'center' })) ?? [null])],
        ...r.copies.map((c) => [
          ...(f.anonyme ? [] : [texte(c.nom)]),
          ...questions.flatMap((q) => choixDe(q)?.map((ch) => (coche(c.donnees[q.name], ch) ? ({ value: 1, type: Number, align: 'center' } as Cellule) : null)) ?? [texte(c.donnees[q.name])]),
        ]),
        [...(f.anonyme ? [] : [gras('Total')]), ...questions.flatMap((q) => { const choix = choixDe(q); return choix ? colonnes.get(q.name)!.map((c, k) => somme(c, compte(q, choix[k]))) : [null]; })],
      ],
      columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...questions.flatMap((q) => choixDe(q)?.map(() => ({ width: 14 })) ?? [{ width: 22 }])],
      stickyRowsCount: 2,
      stickyColumnsCount: f.anonyme ? 0 : 1,
    };
    // **Le résumé**, une ligne par question, une colonne par choix : chaque case
    // renvoie au total de « Détails » ; une question sans cases compte ses réponses.
    const ref = `'${nomDesDetails.replace(/'/g, "''")}'!`;
    const tousLesChoix = [...new Set(questions.flatMap((q) => choixDe(q) ?? []))];
    const avecTexte = questions.some((q) => !choixDe(q));
    const resume: Feuille = {
      sheet: nomDeFeuille('Résumé', pris),
      data: [
        [gras('Question'), ...tousLesChoix.map((c) => gras(c, { align: 'center' })), ...(avecTexte ? [gras('Réponses', { align: 'center' })] : [])],
        ...questions.map((q) => {
          const choix = choixDe(q);
          const cols = colonnes.get(q.name)!;
          return [
            texte(q.title ?? q.name),
            ...tousLesChoix.map((c) => {
              const k = choix?.indexOf(c) ?? -1;
              return k >= 0 ? formule(`=${ref}${colonne(cols[k])}${ligneDuTotal}`, compte(q, c)) : null;
            }),
            ...(avecTexte ? [choix ? null : r.copies.length ? formule(`=COUNTA(${ref}${colonne(cols[0])}${debut}:${colonne(cols[0])}${fin})`, r.copies.filter((c) => texte(c.donnees[q.name]) !== null).length) : ({ value: 0, type: Number } as Cellule)] : []),
          ];
        }),
      ],
      columns: [{ width: 34 }, ...tousLesChoix.map(() => ({ width: 15 })), ...(avecTexte ? [{ width: 11 }] : [])],
      stickyRowsCount: 1,
      stickyColumnsCount: 1,
    };
    return [details, resume];
  }

  const copies: Feuille = {
    sheet: nomDesDetails,
    data: [
      [...(f.anonyme ? [] : [gras('Répondant')]), ...questions.map((q) => gras(q.title ?? q.name)), ...(quiz ? [gras('Note /20')] : [])],
      ...r.copies.map((c) => [
        ...(f.anonyme ? [] : [texte(c.nom)]),
        ...questions.map((q) => texte(c.donnees[q.name])),
        ...(quiz ? [c.note === null ? null : ({ value: c.note, type: Number, format: '0.00' } as Cellule)] : [])
      ])
    ],
    columns: [...(f.anonyme ? [] : [{ width: 28 }]), ...questions.map(() => ({ width: 22 })), ...(quiz ? [{ width: 10 }] : [])],
    stickyRowsCount: 1,
    stickyColumnsCount: f.anonyme ? 0 : 1
  };
  const synthese: Feuille = {
    sheet: nomDeFeuille('Résumé', pris),
    data: [
      [gras('Question'), gras('Réponses'), gras('Détail'), ...(quiz ? [gras('Réussite %')] : [])],
      ...r.questions.map((q) => [
        texte(q.titre),
        { value: q.reponses, type: Number } as Cellule,
        texte(q.choix ? Object.entries(q.choix).map(([k, n]) => `${k} : ${n}`).join(' · ') : ''),
        ...(quiz ? [q.reussite === undefined || q.reussite === null ? null : ({ value: q.reussite, type: Number } as Cellule)] : [])
      ])
    ],
    columns: [{ width: 40 }, { width: 10 }, { width: 50 }, ...(quiz ? [{ width: 12 }] : [])],
    stickyRowsCount: 1,
    stickyColumnsCount: 1
  };
  return points ? [points, copies, synthese] : [copies, synthese];
}

/**
 * **Les valeurs des formules, gardées dans le fichier** (19 nov. 2026). La
 * bibliothèque écrit une formule sans son résultat : un tableur la calcule à
 * l'ouverture, mais un aperçu (une messagerie, une visionneuse au téléphone)
 * montrerait une case vide. On glisse dans le XML le résultat que l'export
 * connaît (`cache`), et l'on demande au tableur de tout recalculer à
 * l'ouverture : juste partout, et toujours dynamique.
 */
export function figerLesValeurs(octets: Uint8Array, feuilles: Feuille[], fflate: { unzipSync: (d: Uint8Array) => Record<string, Uint8Array>; zipSync: (f: Record<string, Uint8Array>) => Uint8Array; strFromU8: (d: Uint8Array) => string; strToU8: (s: string) => Uint8Array }): Uint8Array {
  const fichiers = fflate.unzipSync(octets);
  feuilles.forEach((feuille, i) => {
    const chemin = `xl/worksheets/sheet${i + 1}.xml`;
    if (!fichiers[chemin]) return;
    let xml = fflate.strFromU8(fichiers[chemin]);
    feuille.data.forEach((ligne, l) =>
      ligne.forEach((cellule, c) => {
        if (!cellule || cellule.type !== 'Formula' || cellule.cache === undefined) return;
        const ref = `${colonne(c)}${l + 1}`;
        xml = xml.replace(new RegExp(`(<c r="${ref}"[^>]*>)(<f>[^<]*</f>)(</c>)`), `$1$2<v>${cellule.cache}</v>$3`);
      })
    );
    fichiers[chemin] = fflate.strToU8(xml);
  });
  if (fichiers['xl/workbook.xml']) {
    fichiers['xl/workbook.xml'] = fflate.strToU8(fflate.strFromU8(fichiers['xl/workbook.xml']).replace(/<calcPr\s*\/>/, '<calcPr fullCalcOnLoad="1"/>'));
  }
  return fflate.zipSync(fichiers);
}

