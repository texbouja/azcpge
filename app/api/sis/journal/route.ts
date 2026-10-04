/**
 * GET /api/sis/journal — **ce qui s'est passé dans le centre** (chantier
 * 0.18), pour la direction et l'administration (`journal › consulter`).
 *
 * Les plus récents d'abord, par pages de cent (`avant` = l'instant du dernier
 * lu). Filtres : `sorte`, `du` et `au` (jours du centre), `q` (une personne,
 * par son nom ou son adresse). Chaque ligne rend ses données telles qu'elles
 * ont été notées : la phrase se compose à l'écran.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, desc, eq, gte, inArray, lt, sql, type SQL } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { classes, evenements, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { heureMuraleDuCentre, instantDeLHeureMurale } from '@/lib/sis/horloge';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { SORTES, type SorteDEvenement } from '@/lib/sis/evenements';
import { nomAffiche } from '@/lib/sis/noms';
import { correspond } from '@/lib/sis/filtre-texte';
import { logger } from '@/lib/logger';

const PAGE = 100;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'journal', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const sorte = (p.get('sorte') ?? '').trim();
  const du = (p.get('du') ?? '').trim();
  const au = (p.get('au') ?? '').trim();
  const avant = (p.get('avant') ?? '').trim();
  const cherche = (p.get('q') ?? '').trim();

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);

    const conditions: SQL[] = [];
    if (sorte && (SORTES as readonly string[]).includes(sorte)) conditions.push(eq(evenements.sorte, sorte));
    // Les bornes sont des jours du centre : on les ramène à leurs instants.
    if (JOUR.test(du)) conditions.push(gte(evenements.quand, instantDeLHeureMurale(`${du}T00:00`, fuseau)));
    if (JOUR.test(au)) conditions.push(lt(evenements.quand, new Date(instantDeLHeureMurale(`${au}T00:00`, fuseau).getTime() + 24 * 3600 * 1000)));
    const borne = avant ? new Date(avant) : null;
    if (borne && !Number.isNaN(borne.getTime())) conditions.push(lt(evenements.quand, borne));

    // Avec une recherche, on lit plus large et on filtre sur les noms : la
    // personne se cherche comme sur la carte, par ce que l'écran montre.
    const lus = await base
      .select()
      .from(evenements)
      .where(conditions.length ? and(...conditions) : undefined)
      .orderBy(desc(evenements.quand))
      .limit(cherche ? PAGE * 10 : PAGE + 1);

    const adresses = [...new Set(lus.map((e) => e.acteur).filter((a): a is string => !!a))];
    const cibles = [...new Set(lus.filter((e) => e.objet === 'personne' && e.objetId).map((e) => e.objetId!))];
    const lesClasses = [...new Set(lus.flatMap((e) => e.classeIds))];
    const [parAdresse, parId, nomsDesClasses] = await Promise.all([
      adresses.length
        ? base.select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(sql`lower(${personnes.email})`, adresses))
        : Promise.resolve([]),
      cibles.length ? base.select({ id: personnes.id, prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(inArray(personnes.id, cibles)) : Promise.resolve([]),
      lesClasses.length ? base.select({ id: classes.id, nom: classes.nom }).from(classes).where(inArray(classes.id, lesClasses)) : Promise.resolve([])
    ]);
    const nomDe = new Map(parAdresse.map((x) => [x.email.toLowerCase(), nomAffiche(x.prenom, x.nom)]));
    const nomDeLId = new Map(parId.map((x) => [x.id, nomAffiche(x.prenom, x.nom)]));
    const classeDe = new Map(nomsDesClasses.map((c) => [c.id, c.nom]));

    const lignes = lus.map((e) => ({
      id: e.id,
      quand: e.quand.toISOString(),
      /** L'heure murale du centre, `AAAA-MM-JJTHH:MM`. */
      heure: heureMuraleDuCentre(e.quand, fuseau),
      sorte: e.sorte as SorteDEvenement,
      acteur: e.acteur,
      qui: (e.acteur && nomDe.get(e.acteur)) || e.acteur || null,
      objet: e.objet,
      objetId: e.objetId,
      /** Pour un objet qui est une personne : son nom. */
      cible: e.objet === 'personne' && e.objetId ? (nomDeLId.get(e.objetId) ?? null) : null,
      classes: e.classeIds.map((id) => classeDe.get(id)).filter((n): n is string => !!n),
      donnees: e.donnees as Record<string, unknown>
    }));

    const retenues = cherche ? lignes.filter((l) => correspond(cherche, [l.qui, l.acteur, l.cible, ...l.classes])) : lignes;
    const page = retenues.slice(0, PAGE);
    return NextResponse.json({
      evenements: page,
      /** L'instant à passer en `avant` pour la page suivante ; `null` à la fin. */
      suite: retenues.length > PAGE || (!cherche && lus.length > PAGE) ? page[page.length - 1]?.quand ?? null : null
    });
  } catch (error) {
    logger.error('SIS : le journal ne s’est pas lu', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
