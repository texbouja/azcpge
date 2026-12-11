/**
 * **L'ajustement des colles** (chantiers 0.22.20, 0.22.21) — son écran de
 * droits, `colles_ajustement` : la direction l'écrit, les enseignants et la
 * scolarité le lisent.
 *
 * - GET : l'option (en marche ou non), les matières de colle et celles que le
 *   centre garde brutes ; pour qui écrit, et l'ajustement en marche, les
 *   biais mesurés de chaque colleur, par matière, niveau et trimestre ;
 * - PUT `{ actif?: boolean, sansAjustement?: string[] }` : l'option, les
 *   matières gardées brutes.
 *
 * Les biais se mesurent à chaque lecture, côté serveur, quand l'option est en
 * marche (`biaisDesColles`) : rien ne se stocke que la décision du centre.
 */
import { NextRequest, NextResponse } from 'next/server';
import { inArray, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { parametres, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { CLE_COLLES_AJUSTEMENT, CLE_COLLES_SANS_AJUSTEMENT, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import { matieresDeColle } from '@/lib/sis/colloscope-en-base';
import { biaisDesColles } from '@/lib/sis/colles-suivi';
import { nomAffiche } from '@/lib/sis/noms';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

type Base = ReturnType<typeof baseSis>;

const ECRAN = 'colles_ajustement';

async function lire(base: Base, peutEcrire: boolean) {
  const { fuseau, collesSansAjustement, collesAjustement } = await lireLaConfiguration(base);
  const annee = anneeScolaire(jourDuCentre(new Date(), fuseau));
  const matieres = await matieresDeColle(base, annee);
  // Les biais d'un colleur ne se montrent qu'à la direction, et ne se mesurent que l'ajustement en marche.
  const { groupes } = peutEcrire && collesAjustement ? await biaisDesColles(base, annee) : { groupes: new Map() as Awaited<ReturnType<typeof biaisDesColles>>['groupes'] };
  const ids = [...new Set([...groupes.values()].flatMap((g) => [...g.biais.keys()]))];
  const noms = new Map(
    (ids.length ? await base.select({ id: personnes.id, nom: personnes.nom, prenom: personnes.prenom }).from(personnes).where(inArray(personnes.id, ids)) : []).map((p) => [
      p.id,
      nomAffiche(p.prenom, p.nom)
    ])
  );
  return {
    annee,
    actif: collesAjustement,
    peutEcrire,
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
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    return NextResponse.json(await lire(baseSis(), verdict.garde.ecrit(ECRAN)));
  } catch (error) {
    logger.error('SIS : l’ajustement des colles ne s’est pas lu', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as { actif?: unknown; sansAjustement?: unknown };
  const liste = corps.sansAjustement;
  const listeLisible = liste === undefined || (Array.isArray(liste) && liste.every((x) => typeof x === 'string'));
  if ((corps.actif === undefined && liste === undefined) || (corps.actif !== undefined && typeof corps.actif !== 'boolean') || !listeLisible) {
    return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
  }
  try {
    const base = baseSis();
    const poser = async (cle: string, valeur: string) => {
      await base
        .insert(parametres)
        .values({ cle, valeur, modifiePar: garde.adresse })
        .onConflictDoUpdate({ target: parametres.cle, set: { valeur, modifiePar: garde.adresse, modifieLe: sql`now()` } });
      await tracer({ sujet: garde.adresse, role: garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'parametre', objetId: cle, detail: valeur || '—' });
    };
    if (typeof corps.actif === 'boolean') await poser(CLE_COLLES_AJUSTEMENT, corps.actif ? 'actif' : 'inactif');
    if (Array.isArray(liste)) {
      const { fuseau } = await lireLaConfiguration(base);
      const connues = new Set((await matieresDeColle(base, anneeScolaire(jourDuCentre(new Date(), fuseau)))).map((m) => m.id));
      await poser(CLE_COLLES_SANS_AJUSTEMENT, [...new Set(liste as string[])].filter((m) => connues.has(m)).sort().join(','));
    }
    return NextResponse.json(await lire(base, true));
  } catch (error) {
    logger.error('SIS : l’ajustement des colles ne s’est pas écrit', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
