/**
 * **L'ajustement des colles** (chantier 0.22.20) — à la direction seule.
 *
 * - GET : les matières de colle, celles que le centre garde brutes, et les
 *   biais mesurés de chaque colleur, par matière, niveau et trimestre ;
 * - PUT `{ sansAjustement: string[] }` : les matières gardées brutes.
 *
 * Les biais se mesurent à chaque lecture (`biaisDesColles`) : rien ne se
 * stocke que la décision du centre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { inArray, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { CLE_COLLES_SANS_AJUSTEMENT, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { biaisDesColles } from '@/lib/sis/colles-suivi';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;

async function lire(base: Base) {
  const { fuseau, collesSansAjustement } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const [matieres, { groupes }] = await Promise.all([matieresDeColle(base, annee), biaisDesColles(base, annee)]);
  const ids = [...new Set([...groupes.values()].flatMap((g) => [...g.biais.keys()]))];
  const noms = new Map(
    (ids.length ? await base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, ids)) : []).map((p) => [
      p.id,
      nomAffiche(p.prenom, p.nom)
    ])
  );
  return {
    annee,
    matieres,
    sansAjustement: collesSansAjustement,
    groupes: [...groupes.values()]
      .map((g) => ({
        matiereId: g.matiereId,
        niveau: g.niveau,
        trimestre: g.trimestre,
        exclue: g.exclue,
        colleurs: [...g.biais.values()]
          .map((b) => ({ colleur: noms.get(b.colleur) ?? b.colleur, biais: b.biais, mesure: b.mesure, notes: b.notes, mesurable: b.mesurable }))
          .sort((a, b) => b.mesure - a.mesure)
      }))
      .sort((a, b) => a.trimestre - b.trimestre || a.niveau.localeCompare(b.niveau) || a.matiereId.localeCompare(b.matiereId))
  };
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'parametres', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  try {
    return NextResponse.json(await lire(baseSis()));
  } catch (error) {
    logger.error('SIS : l’ajustement des colles ne s’est pas lu', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'parametres', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as { sansAjustement?: unknown };
  if (!Array.isArray(corps.sansAjustement) || corps.sansAjustement.some((x) => typeof x !== 'string')) {
    return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  }
  try {
    const base = baseSis();
    const { fuseau } = await lireLaConfiguration(base);
    const connues = new Set((await matieresDeColle(base, anneeScolaire(jourDuCentre(new Date(), fuseau)))).map((m) => m.id));
    const liste = [...new Set(corps.sansAjustement as string[])].filter((m) => connues.has(m)).sort();
    const valeur = liste.join(',');
    await base
      .insert(parametres)
      .values({ cle: CLE_COLLES_SANS_AJUSTEMENT, valeur, modifiePar: garde.adresse })
      .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: garde.adresse, modifieLe: sql`now()` } });
    await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'parametre', objetId: CLE_COLLES_SANS_AJUSTEMENT, detail: valeur || '—' });
    return NextResponse.json(await lire(base));
  } catch (error) {
    logger.error('SIS : l’ajustement des colles ne s’est pas écrit', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
