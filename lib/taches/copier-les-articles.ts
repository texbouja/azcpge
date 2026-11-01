import { eq, isNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsArticles } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { rubriqueDe } from '@/lib/lms/articles';
import { ecrireLaCopie, laSource, lesPages } from '@/lib/lms/copie-d-article';
import { cheminDuTitre } from '@/lib/lms/pages-d-article';

/**
 * **La reprise des articles** (chantier 0.36.2, lot 5) — Sadik, 1ᵉʳ nov.
 * 2026 : tout article a sa copie. Chaque article ou tutoriel qui n'en a pas
 * en reçoit une : son texte, ou le document lié (0.32.15) et son projet,
 * images comprises, lu au nom de l'auteur. Un document qui n'est plus là se
 * dit, et l'article reste tel quel. À blanc, la tâche dit ce qu'elle ferait.
 */
export async function copierLesArticles({ pourDeVrai, journal }: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const articles = await base.select().from(lmsArticles).where(isNull(lmsArticles.copie));
  let faites = 0;
  for (const a of articles) {
    const quoi = `${a.rubrique} ${a.id} « ${a.titre} »`;
    try {
      const source = a.document ? await laSource(base, a.auteur, a.document) : null;
      if (a.document && !source) {
        journal(`${quoi} — document lié introuvable : laissé tel quel`);
        continue;
      }
      const pages = source ? await lesPages(source) : [{ chemin: cheminDuTitre(a.titre), texte: a.texte }];
      journal(`${quoi} — ${pages.length} document(s)${source ? ', depuis Contenu' : ''}${pourDeVrai ? '' : ' (à blanc)'}`);
      if (!pourDeVrai) continue;
      const copie = await ecrireLaCopie(base, { id: a.id, titre: a.titre, rubrique: rubriqueDe(a.rubrique) }, pages, source);
      await base
        .update(lmsArticles)
        .set({ copie, ...(source ? { texte: pages.map((p) => p.texte).join('\n\n') } : {}) })
        .where(eq(lmsArticles.id, a.id));
      faites++;
    } catch (e) {
      journal(`${quoi} — échec : ${e instanceof Error ? e.message : 'inconnu'}`);
    }
  }
  journal(`${faites} / ${articles.length} article(s) copié(s)`);
  return faites;
}
