/**
 * **L'encadrement du TIPE** (chantier 0.90, lot 4) — l'écran de la
 * direction : une carte par encadrant, ses élèves cochés par classe.
 *
 * GET : l'encadrement de l'année, et les professeurs qu'on peut ajouter.
 * POST `{ geste }` :
 * - `encadrer` `{ personneId, matiereId, eleveIds }` — cocher ; déplace ;
 * - `decocher` `{ eleveIds }` ;
 * - `ajouter` `{ personneId, matiereId }` — un encadrant de plus ;
 * - `retirer` `{ personneId, matiereId }` — un encadrant ajouté ; ses élèves
 *   reviennent à l'encadrant par défaut de leur classe.
 */
import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { exigerEcran } from '@/lib/sis/garde';
import { ConfigurationIncomplete, lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';
import {
  ajouterEncadrant,
  decocher,
  encadrer,
  lireLEncadrement,
  professeursDuCentre,
  retirerEncadrant,
  type Deplacement
} from '@/lib/sis/tipe-en-base';
import { suivreLesDeplacements } from '@/lib/sis/tipe-dossiers';
import { tracer } from '@/lib/sis/trace';
import { noter } from '@/lib/sis/evenements';
import { eq } from 'drizzle-orm';
import { matieres, personnes } from '@/db/schema';
import { logger } from '@/lib/logger';

const ECRAN = 'tipe_encadrement';
const texte = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const liste = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []);

async function anneeDuCentre(base: ReturnType<typeof baseSis>) {
  const { fuseau } = await lireLaConfiguration(base);
  return anneeScolaire(jourDuCentre(new Date(), fuseau));
}

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const annee = await anneeDuCentre(base);
    const [encadrement, professeurs] = await Promise.all([lireLEncadrement(base, annee), professeursDuCentre(base)]);
    return NextResponse.json({ ...encadrement, professeurs, peutEcrire: verdict.garde.ecrit(ECRAN) });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : l’encadrement TIPE ne se lit pas', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, ECRAN, 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;
  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const geste = texte(corps.geste);
  const personneId = texte(corps.personneId);
  const matiereId = texte(corps.matiereId);
  const eleveIds = liste(corps.eleveIds);

  try {
    const base = baseSis();
    const annee = await anneeDuCentre(base);
    let deplacements: Deplacement[] = [];
    let detail = '';

    if (geste === 'encadrer') {
      if (!personneId || !matiereId || !eleveIds.length) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
      const r = await encadrer(base, annee, garde.adresse, { personneId, matiereId }, eleveIds);
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
      deplacements = r.deplacements;
      detail = `TIPE : ${deplacements.length} élève(s) encadré(s) par ${personneId} en ${matiereId}`;
      if (deplacements.length) {
        const [[p], [m]] = await Promise.all([
          base.select({ prenom: personnes.prenom, nom: personnes.nom }).from(personnes).where(eq(personnes.id, personneId)).limit(1),
          base.select({ nom: matieres.nom }).from(matieres).where(eq(matieres.id, matiereId)).limit(1)
        ]);
        await noter(base, {
          sorte: 'tipe',
          acteur: garde.adresse,
          objet: 'personne',
          objetId: personneId,
          donnees: { geste: 'encadrement', eleves: deplacements.length, encadrant: p ? `${p.nom} ${p.prenom}` : personneId, matiere: m?.nom ?? matiereId }
        });
      }
    } else if (geste === 'decocher') {
      if (!eleveIds.length) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
      deplacements = await decocher(base, annee, garde.adresse, eleveIds);
      detail = `TIPE : ${deplacements.length} élève(s) sans encadrant`;
      if (deplacements.length) await noter(base, { sorte: 'tipe', acteur: garde.adresse, donnees: { geste: 'decoche', eleves: deplacements.length } });
    } else if (geste === 'ajouter') {
      if (!personneId || !matiereId) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
      const r = await ajouterEncadrant(base, annee, garde.adresse, personneId, matiereId);
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
      detail = `TIPE : encadrant ${personneId} ajouté en ${matiereId}`;
    } else if (geste === 'retirer') {
      if (!personneId || !matiereId) return NextResponse.json({ error: 'champs_manquants' }, { status: 400 });
      const r = await retirerEncadrant(base, annee, garde.adresse, personneId, matiereId);
      if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });
      deplacements = r.deplacements;
      detail = `TIPE : encadrant ${personneId} retiré en ${matiereId}, ${deplacements.length} élève(s) rendu(s)`;
    } else {
      return NextResponse.json({ error: 'geste_inconnu' }, { status: 400 });
    }

    // Le dossier de chaque élève déplacé suit son encadrant (plan § 4).
    const dossiers = await suivreLesDeplacements(base, annee, deplacements);

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'tipe',
      objetId: personneId || undefined,
      detail
    });

    return NextResponse.json({ deplacements: deplacements.length, dossiers });
  } catch (error) {
    if (error instanceof ConfigurationIncomplete) return NextResponse.json({ error: 'configuration_incomplete', cle: error.cle }, { status: 409 });
    logger.error('SIS : le geste d’encadrement a échoué', { geste, error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'base_injoignable' }, { status: 503 });
  }
}
