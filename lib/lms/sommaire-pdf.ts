/**
 * **Le sommaire d'un PDF** (chantier 0.37) — ses signets, mis à plat avec
 * leur niveau et leur page : les `\section` d'un PDF LaTeX, les titres d'un
 * Word. Une entrée dont la destination ne se résout pas est écartée.
 */
export interface EntreeDeSommaire {
  titre: string;
  /** La page, à partir de 1. */
  page: number;
  /** 0 pour le premier niveau. */
  niveau: number;
  /** La destination du signet, telle que pdf.js la rend : la liseuse y va par lui (`goToDestination`), à la hauteur exacte. */
  dest: string | unknown[] | null;
}

/** Ce que pdf.js rend d'un signet, réduit à ce dont on se sert. */
export interface Signet {
  title: string;
  dest: string | unknown[] | null;
  items: Signet[];
}

/** Ce que le sommaire demande au document : de quoi résoudre une destination. */
export interface DocumentPdf {
  getOutline(): Promise<Signet[] | null>;
  getDestination(nom: string): Promise<unknown[] | null>;
  getPageIndex(ref: unknown): Promise<number>;
}

async function pageDe(doc: DocumentPdf, dest: Signet['dest']): Promise<number | null> {
  try {
    const explicite = typeof dest === 'string' ? await doc.getDestination(dest) : dest;
    if (!Array.isArray(explicite) || !explicite.length) return null;
    const cible = explicite[0];
    // Une destination désigne sa page par une référence, ou parfois par son rang.
    const index = typeof cible === 'number' ? cible : await doc.getPageIndex(cible);
    return index + 1;
  } catch {
    return null;
  }
}

/** **Le sommaire**, dans l'ordre du document ; vide si le PDF n'en porte pas. */
export async function sommaireDuPdf(doc: DocumentPdf): Promise<EntreeDeSommaire[]> {
  const racine = await doc.getOutline().catch(() => null);
  const entrees: EntreeDeSommaire[] = [];
  const parcourir = async (signets: Signet[], niveau: number) => {
    for (const s of signets) {
      const page = await pageDe(doc, s.dest);
      const titre = (s.title ?? '').replace(/\s+/g, ' ').trim();
      if (page && titre) entrees.push({ titre, page, niveau, dest: s.dest });
      if (s.items?.length && niveau < 5) await parcourir(s.items, niveau + 1);
    }
  };
  await parcourir(racine ?? [], 0);
  return entrees;
}

/** **La section où l'on lit** : la dernière entrée qui commence à cette page ou avant. Pur. */
export function sectionDeLaPage(sommaire: readonly EntreeDeSommaire[], page: number): EntreeDeSommaire | null {
  let trouvee: EntreeDeSommaire | null = null;
  for (const e of sommaire) if (e.page <= page && (!trouvee || e.page >= trouvee.page)) trouvee = e;
  return trouvee;
}
