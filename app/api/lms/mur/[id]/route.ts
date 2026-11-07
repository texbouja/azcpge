import { NextRequest, NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { lmsAnnonces } from '@/db/schema';
import { adressesDuPublic, courrierDAnnonce, droitsSurLAnnonce, gestesSurLAnnonce, lireLAnnonce, pageDeLAnnonce, remplacerLePublic } from '@/lib/lms/annonces';
import { exigerLeMur, publicDemande, titreEtTexte } from '@/lib/lms/mur-route';
import { echec } from '@/lib/lms/reponses';
import { origineDe } from '@/lib/lms/origine';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { expedierCourrier } from '@/lib/sis/courrier';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import type { AnnonceAModifier } from '@/components/lms/types';

type Contexte = { params: Promise<{ id: string }> };

/** L'annonce et le mur, si qui demande la lit ; sinon la réponse à rendre. */
async function lAnnonce(request: NextRequest, id: string) {
  const mur = await exigerLeMur(request);
  if (!mur.ok) return { reponse: mur.reponse };
  const annonce = await lireLAnnonce(mur.base, id);
  if (!annonce || !droitsSurLAnnonce(mur.lecteur, annonce).lire) return { reponse: NextResponse.json({ error: 'Introuvable' }, { status: 404 }) };
  return { mur, annonce, gestes: gestesSurLAnnonce(mur.lecteur, annonce) };
}

/**
 * GET /api/lms/mur/:id — **l'annonce à modifier** (chantier 0.34.3), à son
 * auteur : son titre, son texte, son public en identifiants — la modale le
 * replace dans ses listes.
 */
export async function GET(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lue = await lAnnonce(request, id);
    if ('reponse' in lue) return lue.reponse;
    if (!lue.gestes.modifier) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    const { annonce } = lue;
    const [{ edition } = { edition: null }] = await lue.mur.base.select({ edition: lmsAnnonces.edition }).from(lmsAnnonces).where(eq(lmsAnnonces.id, id)).limit(1);
    const vue: AnnonceAModifier = { origine: annonce.origine, titre: annonce.titre ?? '', texte: annonce.texte ?? '', classes: annonce.classes, personnes: annonce.personnes, edition: edition ?? null };
    return NextResponse.json(vue);
  } catch (error) {
    return echec(error);
  }
}

/**
 * PATCH /api/lms/mur/:id — **l'auteur modifie son annonce** (0.34.3, plan
 * § 2) : `{ titre, texte }`, et pour une annonce libre son public
 * (`classeIds`, `eleves`, `professeurs`). Un courrier ne part qu'aux
 * destinataires ajoutés.
 */
export async function PATCH(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lue = await lAnnonce(request, id);
    if ('reponse' in lue) return lue.reponse;
    const { mur, annonce } = lue;
    if (!lue.gestes.modifier) return NextResponse.json({ error: 'refuse' }, { status: 403 });

    const corps = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const ecrit = titreEtTexte(corps);
    if ('manque' in ecrit) return NextResponse.json({ error: `${ecrit.manque}_manquant`, champs: [ecrit.manque] }, { status: 400 });
    const { titre, texte } = ecrit;

    let ajoutees: string[] = [];
    if (annonce.origine === 'libre') {
      const pub = await publicDemande(mur, corps);
      if (!pub.classes.length && !pub.personnes.length) return NextResponse.json({ error: 'public_vide', champs: ['public'] }, { status: 400 });
      const avant = new Set(await adressesDuPublic(mur.base, annonce));
      await remplacerLePublic(mur.base, id, pub);
      ajoutees = (await adressesDuPublic(mur.base, pub)).filter((a) => !avant.has(a) && a !== mur.lecteur.adresse.toLowerCase());
    }
    // Publiée, la version en édition n'a plus d'objet (0.34.7).
    await mur.base.update(lmsAnnonces).set({ titre, texte, modifieeLe: new Date(), edition: null }).where(eq(lmsAnnonces.id, id));

    if (ajoutees.length) {
      const creds = await getStalwartCredentials(request);
      const lien = pageDeLAnnonce(origineDe(request), id);
      if (creds)
        await expedierCourrier(creds, { destinataire: mur.lecteur.adresse, copiesCachees: ajoutees, ...courrierDAnnonce(titre, lien), lien }).catch((error) =>
          logger.error('LMS : le courrier de l’annonce modifiée n’est pas parti', { error: error instanceof Error ? error.message : 'inconnu' })
        );
    }
    await tracer({
      sujet: mur.lecteur.adresse,
      role: mur.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_annonce',
      objetId: id,
      detail: `modifiee · ${ajoutees.length} adresse(s) ajoutée(s)`
    });
    return NextResponse.json({ ok: true, envoyes: ajoutees.length });
  } catch (error) {
    return echec(error);
  }
}

/**
 * DELETE /api/lms/mur/:id — **retirer une annonce** : son auteur, ou le
 * superStaff (0.34.3 ; l'auteur seul en 0.34 § 9.6). Elle quitte le mur,
 * son fil avec. La ligne reste, datée de son retrait ; le courrier parti,
 * lui, ne se rattrape pas.
 */
export async function DELETE(request: NextRequest, contexte: Contexte) {
  const { id } = await contexte.params;
  try {
    const lue = await lAnnonce(request, id);
    if ('reponse' in lue) return lue.reponse;
    const { mur } = lue;
    if (!lue.gestes.retirer) return NextResponse.json({ error: 'refuse' }, { status: 403 });
    await mur.base.update(lmsAnnonces).set({ retireeLe: new Date() }).where(eq(lmsAnnonces.id, id));
    await tracer({ sujet: mur.lecteur.adresse, role: mur.garde.session.roles[0] ?? 'inconnu', genre: 'ecriture', objet: 'lms_annonce', objetId: id, detail: 'retiree' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return echec(error);
  }
}
