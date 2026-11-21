import { NextRequest, NextResponse } from 'next/server';
import { notifierLeSujet } from '@/lib/notifications/articles';
import { echec } from '@/lib/lms/reponses';
import { tracer } from '@/lib/sis/trace';
import { laProposition, leFichier, modifier, publier, renvoyer, retirer } from '@/lib/lms/sujets-proposes-en-base';
import { lireLaProposition } from '@/lib/lms/sujets-proposes';
import { lActeurDesPropositions, refusDeProposition } from '@/lib/lms/sujets-proposes-route';

/**
 * **Une proposition de sujet** (0.64.1).
 *
 * - GET : un de ses fichiers, lu dans les Files de l'auteur — le texte du
 *   `.md` (`?pdf=` absent), ou un PDF (`?pdf=<nœud>`). À l'auteur et à qui
 *   valide : l'aperçu avant de décider.
 * - PUT : l'auteur la modifie — fiche et fichiers — tant qu'elle attend, ou
 *   après un renvoi : elle retourne alors à la validation (0.64.2).
 * - DELETE : l'auteur la retire, tant qu'elle attend.
 * - POST `{ geste: 'publier' }` ou `{ geste: 'renvoyer', motif }` : qui valide.
 *   `{ geste: 'publier', conforme: { …fiche, pdfs, texte } }` : mise en
 *   conformité, puis publication (0.36.2).
 */
type Contexte = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, contexte: Contexte) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    const p = await laProposition(e.acteur, (await contexte.params).id);
    if (p.auteur !== e.acteur.adresse && !e.valider) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const lu = await leFichier(e.acteur, p, request.nextUrl.searchParams.get('pdf'));
    if ('texte' in lu) return NextResponse.json({ texte: lu.texte });
    return new NextResponse(lu.octets, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(lu.nom)}` } });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}

export async function PUT(request: NextRequest, contexte: Contexte) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    if (!e.proposer) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const id = (await contexte.params).id;
    const lu = lireLaProposition((await request.json().catch(() => ({}))) as Record<string, unknown>);
    if (!lu.ok) return NextResponse.json({ error: 'champs_manquants', champs: lu.champs }, { status: 400 });
    const { resoumise, corrigee } = await modifier(e.acteur, id, lu.proposition);
    await tracer({ sujet: e.acteur.adresse, role: 'tutor', genre: 'ecriture', objet: 'sujet_propose', objetId: id, detail: corrigee ? 'publiée, corrigée par son auteur' : resoumise ? 'corrigée, soumise à nouveau' : 'modifiée par son auteur' });
    return NextResponse.json({ ok: true, resoumise, corrigee });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}

export async function DELETE(request: NextRequest, contexte: Contexte) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    const id = (await contexte.params).id;
    await retirer(e.acteur, id);
    await tracer({ sujet: e.acteur.adresse, role: 'tutor', genre: 'ecriture', objet: 'sujet_propose', objetId: id, detail: 'retirée par son auteur' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}

export async function POST(request: NextRequest, contexte: Contexte) {
  try {
    const e = await lActeurDesPropositions(request);
    if ('reponse' in e) return e.reponse;
    if (!e.valider) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const id = (await contexte.params).id;
    const corps = (await request.json().catch(() => ({}))) as { geste?: unknown; motif?: unknown; conforme?: unknown };
    if (corps.geste === 'publier') {
      let conforme: Parameters<typeof publier>[2];
      if (corps.conforme && typeof corps.conforme === 'object') {
        const c = corps.conforme as Record<string, unknown>;
        const avant = await laProposition(e.acteur, id);
        // La fiche lue comme celle de l'auteur ; ses fichiers restent les siens.
        const lu = lireLaProposition({ ...c, matiere: avant.matiere, document: avant.document });
        if (!lu.ok) return NextResponse.json({ error: 'champs_manquants', champs: lu.champs }, { status: 400 });
        conforme = { fiche: lu.proposition, texte: typeof c.texte === 'string' ? c.texte.slice(0, 500_000) : null };
      }
      const { dossier } = await publier(e.acteur, id, conforme);
      // Le sujet paraît : les élèves de sa filière sont notifiés — tous, sans filière (0.04.8).
      await notifierLeSujet(e.acteur.base, e.acteur.anneeCourante, await laProposition(e.acteur, id));
      await tracer({ sujet: e.acteur.adresse, role: 'admin', genre: 'ecriture', objet: 'sujet_propose', objetId: id, detail: `publié : Sujets de concours/${dossier}` });
      return NextResponse.json({ ok: true, dossier });
    }
    const motif = typeof corps.motif === 'string' ? corps.motif.trim().slice(0, 2000) : '';
    if (corps.geste !== 'renvoyer' || !motif) return NextResponse.json({ error: 'champs_manquants', champs: ['motif'] }, { status: 400 });
    await renvoyer(e.acteur, id, motif);
    await tracer({ sujet: e.acteur.adresse, role: 'admin', genre: 'ecriture', objet: 'sujet_propose', objetId: id, detail: `renvoyé : ${motif.slice(0, 200)}` });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return refusDeProposition(error) ?? echec(error);
  }
}
