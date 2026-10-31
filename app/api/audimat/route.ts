import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { heureMuraleDuCentre, instantDeLHeureMurale, jourDuCentre } from '@/lib/sis/horloge';
import { ecransDesPages, filtreDeChemin, mesureDe, personnesRetenues, PARTIES, tranches, type Mesure } from '@/lib/audimat/ecrans';
import { annuaire } from '@/lib/audimat/personnes';
import { AudimatIndisponible, parAppareil, parPage, parPersonne, parRequete, serie, totaux, type Fenetre } from '@/lib/audimat/umami';
import { logger } from '@/lib/logger';

const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const JOUR_MS = 24 * 3600 * 1000;

/**
 * GET /api/audimat — la fréquentation d'une période (chantier 0.80, lot 4).
 *
 * `du`, `au` : des jours du centre, bornes comprises. Les critères se
 * répètent (`partie`, `ecran`, `role`, `classe`, `personne`) : deux valeurs
 * d'un critère s'additionnent, deux critères se cumulent.
 *
 * sisadmin@ et les superStaff seuls : la garde de l'écran `audimat`.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'audimat', 'consulter');
  if (!verdict.ok) return verdict.reponse;

  const p = request.nextUrl.searchParams;
  const tous = (cle: string) => p.getAll(cle).map((v) => v.trim()).filter(Boolean);

  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const aujourdhui = jourDuCentre(new Date(), fuseau);
    const au = JOUR.test(p.get('au') ?? '') ? p.get('au')! : aujourdhui;
    const du = JOUR.test(p.get('du') ?? '') && p.get('du')! <= au ? p.get('du')! : au;
    const debut = instantDeLHeureMurale(`${du}T00:00`, fuseau).getTime();
    const fin = Math.min(instantDeLHeureMurale(`${au}T00:00`, fuseau).getTime() + JOUR_MS, Date.now());
    // Deux jours au plus : heure par heure ; au-delà, jour par jour.
    const unite = fin - debut <= 2 * JOUR_MS ? 'hour' : 'day';

    const gens = await annuaire(base);
    const ensemble = (valeurs: string[], de: (id: string) => string | null) =>
      valeurs.length ? new Set([...gens.keys()].filter((id) => valeurs.includes(de(id) ?? ''))) : null;
    const retenues = personnesRetenues([
      ensemble(tous('role'), (id) => gens.get(id)!.role),
      ensemble(tous('classe'), (id) => gens.get(id)!.classe),
      tous('personne').length ? new Set(tous('personne')) : null,
    ]);
    const chemin = filtreDeChemin(tous('partie'), tous('ecran'));

    const fenetre: Fenetre = { debut, fin, fuseau };
    // Les valeurs proposées au filtre : celles de la période, sans filtre.
    const [toutesLesPages, toutesLesPersonnes] = await Promise.all([parPage(fenetre), parPersonne(fenetre)]);
    const options = {
      ecrans: ecransDesPages(toutesLesPages).map((e) => e.ecran),
      personnes: toutesLesPersonnes
        .map((l) => gens.get(l.name))
        .filter((x) => !!x)
        .map((x) => ({ id: x!.id, nom: x!.nom })),
      roles: [...new Set([...gens.values()].map((g) => g.role))].sort(),
      classes: [...new Set([...gens.values()].map((g) => g.classe).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'fr')),
    };

    // Un filtre qui ne peut rien retenir ne réveille pas Umami.
    if (chemin === false || (retenues && retenues.size === 0)) {
      return NextResponse.json({ du, au, fuseau, unite, vide: true, options });
    }
    const filtree: Fenetre = { ...fenetre, chemin: chemin ?? undefined, personnes: retenues ? [...retenues] : undefined };

    const [t, s, pages, personnes, appareils, requetes, parties] = await Promise.all([
      totaux(filtree),
      serie(filtree, unite),
      parPage(filtree),
      parPersonne(filtree),
      parAppareil(filtree),
      // Les arrivées par un avis — notification, courrier (0.04.8) : le lien porte `depuis=avis`.
      parRequete(filtree).catch(() => [] as Array<{ x: string; y: number }>),
      // Les personnes d'une partie ne s'additionnent pas de page en page :
      // chaque partie se compte à part.
      Promise.all(
        PARTIES.filter((partie) => !tous('partie').length || tous('partie').includes(partie)).map(async (partie) => {
          const c = filtreDeChemin([partie], tous('ecran'));
          if (c === false) return null;
          const r = await totaux({ ...filtree, chemin: c ?? undefined });
          return r.pageviews ? { partie, personnes: r.visitors, pages: r.pageviews, visites: r.visits, temps: r.totaltime } : null;
        })
      ),
    ]);

    // Les populations : la somme de leurs personnes.
    const parPopulation = (de: (id: string) => string | null) => {
      const acc = new Map<string, Mesure & { personnes: number }>();
      for (const l of personnes) {
        if (!gens.has(l.name)) continue;
        const cle = de(l.name);
        if (!cle) continue;
        const m = mesureDe(l);
        const a = acc.get(cle) ?? { personnes: 0, pages: 0, visites: 0, temps: 0 };
        acc.set(cle, { personnes: a.personnes + 1, pages: a.pages + m.pages, visites: a.visites + m.visites, temps: a.temps + m.temps });
      }
      return [...acc].map(([nom, m]) => ({ nom, ...m })).sort((a, b) => b.pages - a.pages);
    };

    return NextResponse.json({
      du,
      au,
      fuseau,
      unite,
      vide: !t.pageviews,
      totaux: {
        personnes: t.visitors,
        visites: t.visits,
        pages: t.pageviews,
        temps: t.totaltime,
        avis: requetes.filter((r) => /(^|&)depuis=avis(&|$)/.test(r.x)).reduce((n, r) => n + Number(r.y), 0),
        precedent: { personnes: t.comparison.visitors, visites: t.comparison.visits, pages: t.comparison.pageviews, temps: t.comparison.totaltime },
      },
      // L'heure murale du centre, `AAAA-MM-JJTHH:MM` : Umami l'a déjà ramenée au fuseau.
      serie: (() => {
        const lu = (xs: Array<{ x: string; y: number }>) => new Map(xs.map((x) => [x.x.slice(0, 16), Number(x.y)]));
        const pagesDe = lu(s.pageviews);
        const sessionsDe = lu(s.sessions);
        return tranches(du, au, unite, heureMuraleDuCentre(new Date(), fuseau)).map((quand) => ({ quand, pages: pagesDe.get(quand) ?? 0, personnes: sessionsDe.get(quand) ?? 0 }));
      })(),
      appareils: appareils.map((a) => ({ nom: a.x, personnes: Number(a.y) })),
      parties: parties.filter((x) => x !== null).sort((a, b) => b!.pages - a!.pages),
      ecrans: ecransDesPages(pages).slice(0, 200),
      roles: parPopulation((id) => gens.get(id)!.role),
      classes: parPopulation((id) => gens.get(id)!.classe),
      personnes: personnes
        .filter((l) => gens.has(l.name))
        .map((l) => ({ ...gens.get(l.name)!, ...mesureDe(l) }))
        .sort((a, b) => b.temps - a.temps || b.pages - a.pages)
        .slice(0, 100),
      options,
    });
  } catch (error) {
    const cause = error instanceof Error ? error.message : 'inconnu';
    logger.error('Audimat : la fréquentation ne s’est pas lue', { error: cause, umami: error instanceof AudimatIndisponible });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
