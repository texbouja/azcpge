import { and, eq, gte, isNull, isNotNull } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsAnnonces, lmsArticles, lmsPublications, lmsPublicationsClasses, lmsPublicationsCohortes, lmsSujetsProposes } from '@/db/schema';
import type { ContexteDeTache } from '@/lib/taches/contexte';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { dejaNotifie, elevesDesFilieres, elevesDuPublic, notifierLesEleves } from '@/lib/notifications/aux-eleves';
import { filieresDuSujet, notifierLArticle, notifierLeSujet } from '@/lib/notifications/articles';
import { notifierLaPublication } from '@/lib/lms/publications';
import { lireLAnnonce } from '@/lib/lms/annonces';

/**
 * **Le retard des notifications** (chantier 0.04.8) — Sadik, 31 oct. 2026 :
 * « En application (tardive), la plateforme doit notifier sur les
 * publications de ces dernières 24 heures. »
 *
 * Ce qui a paru pendant `?heures=` (24 par défaut) avant que les élèves
 * soient notifiés : les publications du LMS, les annonces écrites au Mur, les
 * articles et tutoriels, les sujets de concours publiés. Chacun selon la
 * règle du chantier — ses élèves seuls, une fois : ce que la notification a
 * déjà porté ne sonne pas de nouveau. À blanc, la tâche dit ce qu'elle
 * ferait.
 */
export async function notifierLeRetard({ pourDeVrai, journal, parametres }: ContexteDeTache): Promise<number> {
  const base = baseSis();
  const heures = Math.min(168, Math.max(1, Number(parametres?.get('heures') ?? 24) || 24));
  const depuis = new Date(Date.now() - heures * 3600_000);
  const { fuseau } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  let faites = 0;
  const dire = async (sujet: string, quoi: string, n: number, faire: () => Promise<unknown>) => {
    if (await dejaNotifie(sujet)) return journal(`${quoi} — déjà notifiée`);
    journal(`${quoi} — ${n} élève(s)${pourDeVrai ? '' : ' (à blanc)'}`);
    if (pourDeVrai && n) {
      await faire();
      faites++;
    }
  };

  const publications = await base
    .select({ id: lmsPublications.id, titre: lmsPublications.titre })
    .from(lmsPublications)
    .where(and(isNotNull(lmsPublications.publieeLe), gte(lmsPublications.publieeLe, depuis), isNull(lmsPublications.retireeLe)));
  for (const p of publications) {
    const [c, k] = await Promise.all([
      base.select({ id: lmsPublicationsClasses.classeId }).from(lmsPublicationsClasses).where(eq(lmsPublicationsClasses.publicationId, p.id)),
      base.select({ id: lmsPublicationsCohortes.cohorteId }).from(lmsPublicationsCohortes).where(eq(lmsPublicationsCohortes.publicationId, p.id))
    ]);
    const n = (await elevesDuPublic(base, { classes: c.map((x) => x.id), cohortes: k.map((x) => x.id) })).length;
    await dire(`publication:${p.id}:`, `LMS · ${p.titre}`, n, () => notifierLaPublication(base, p.id));
  }

  const annonces = await base
    .select({ id: lmsAnnonces.id, titre: lmsAnnonces.titre, auteur: lmsAnnonces.auteur })
    .from(lmsAnnonces)
    .where(and(eq(lmsAnnonces.origine, 'libre'), gte(lmsAnnonces.emiseLe, depuis), isNull(lmsAnnonces.retireeLe)));
  for (const a of annonces) {
    const lue = await lireLAnnonce(base, a.id);
    if (!lue) continue;
    const eleves = (await elevesDuPublic(base, lue)).filter((x) => x !== a.auteur.toLowerCase());
    await dire(`annonce:${a.id}`, `Annonce · ${a.titre ?? ''}`, eleves.length, () =>
      notifierLesEleves(eleves, { titre: 'Annonce', texte: a.titre ?? '', lien: `/mur/annonces/${a.id}` }, `annonce:${a.id}`, { auteur: a.auteur })
    );
  }

  const articles = await base
    .select()
    .from(lmsArticles)
    .where(and(isNotNull(lmsArticles.publieLe), gte(lmsArticles.publieLe, depuis), isNull(lmsArticles.retireLe)));
  for (const a of articles) {
    const n = (await elevesDesFilieres(base, annee, { filieres: a.filieres, annees: a.annees })).length;
    await dire(`article:${a.id}`, `${a.rubrique === 'tutoriel' ? 'Tutoriel' : 'Article'} · ${a.titre}`, n, () =>
      notifierLArticle(base, annee, { id: a.id, titre: a.titre, rubrique: a.rubrique === 'tutoriel' ? 'tutoriel' : 'article', auteur: a.auteur, filieres: a.filieres, annees: a.annees })
    );
  }

  const sujets = await base
    .select()
    .from(lmsSujetsProposes)
    .where(and(eq(lmsSujetsProposes.etat, 'publiee'), isNotNull(lmsSujetsProposes.decideLe), gte(lmsSujetsProposes.decideLe, depuis)));
  for (const s of sujets) {
    const n = (await elevesDesFilieres(base, annee, { filieres: filieresDuSujet(s.filiere), annees: [] })).length;
    await dire(`sujet:${s.id}`, `Sujet · ${s.concours} ${s.session} — ${s.epreuve}`, n, () => notifierLeSujet(base, annee, s));
  }

  journal(`${publications.length + annonces.length + articles.length + sujets.length} publication(s) des ${heures} dernières heures ; ${faites} notifiée(s)${pourDeVrai ? '' : ' (à blanc)'}`);
  return faites;
}
