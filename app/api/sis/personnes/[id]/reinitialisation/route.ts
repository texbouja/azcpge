/**
 * POST /api/sis/personnes/[id]/reinitialisation — **réinitialiser le mot de
 * passe d'une personne entrée** (chantier 0.15.3), sous `inscriptions ›
 * ecrire`.
 *
 * Le geste de l'invitation, nommé pour ce qu'il est : le mot de passe retiré,
 * les sessions fermées, un lien de sept jours à l'adresse personnelle, depuis
 * la boîte de qui réinitialise (`lienDInvitation`). L'invitation, elle,
 * refuse qui a rejoint (0.18) : une sélection large ne réinitialise personne
 * par mégarde. Ici, une personne, une confirmation.
 */
import { NextRequest, NextResponse } from 'next/server';
import { eq, sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { inscriptions, personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { arriveesDesAdresses } from '@/lib/sis/acces';
import { expedierInvitation, InvitationRefusee } from '@/lib/sis/invitation';
import { identiteDuSocle } from '@/lib/identite/mode';
import { estDeDemonstration } from '@/lib/identite/voir-comme';
import { JOURS_D_INVITATION, lienDInvitation } from '@/lib/identite/invitation';
import { noter } from '@/lib/sis/evenements';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest, contexte: { params: Promise<{ id: string }> }) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const { id } = await contexte.params;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  if (!identiteDuSocle()) return NextResponse.json({ error: 'identite_stalwart' }, { status: 409 });

  try {
    const base = baseSis();
    const [p] = await base
      .select({ id: personnes.id, email: personnes.email, prenom: personnes.prenom, nom: personnes.nom, mailSecondaire: personnes.mailSecondaire })
      .from(personnes)
      .where(eq(personnes.id, id))
      .limit(1);
    if (!p || estDeDemonstration(p.email)) return NextResponse.json({ error: 'introuvable' }, { status: 404 });
    if (!p.mailSecondaire) return NextResponse.json({ error: 'sans_adresse' }, { status: 409 });

    // Qui n'a pas rejoint s'invite, ou se relance : ce geste-ci n'est pas le sien.
    const arrivee = (await arriveesDesAdresses(base, [p.email])).get(p.email.trim().toLowerCase());
    if (!arrivee?.rejointLe) return NextResponse.json({ error: 'pas_rejointe' }, { status: 409 });

    const lien = `${await lienDInvitation(p.email, `${p.prenom} ${p.nom}`)}&oubli=1`;
    try {
      await expedierInvitation(creds, {
        destinataire: p.mailSecondaire,
        adresseDuCentre: p.email,
        url: lien,
        sujet: `Nouveau mot de passe — ${p.email.split('@')[1] ?? 'votre centre'}`,
        corps:
          `Bonjour ${p.prenom},\n\n` +
          `Votre mot de passe a été réinitialisé par l’administration du centre.\n\n` +
          `Adresse : ${p.email}\n` +
          `Choisir un nouveau mot de passe : ${lien}\n\n` +
          `Ce lien sert une fois, pendant ${JOURS_D_INVITATION} jours.\n`
      });
    } catch (error) {
      // Le mot de passe est déjà retiré : le dire, pour qu'on relance.
      const code = error instanceof InvitationRefusee ? error.code : 'inconnu';
      logger.warn('SIS : la réinitialisation n’a pas pu partir', { personne: p.id, code, error: error instanceof Error ? error.message : 'inconnu' });
      await base.update(personnes).set({ invitationRefus: code }).where(eq(personnes.id, p.id));
      return NextResponse.json({ error: 'envoi_refuse', code }, { status: 502 });
    }

    // Sans mot de passe, la personne attend son lien : l'état d'accès le montre.
    await base.update(personnes).set({ etatInvitation: 'invitee', inviteeLe: sql`now()`, invitationRefus: null }).where(eq(personnes.id, p.id));

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'reinitialisation',
      objetId: p.id,
      detail: `lien envoyé à l’adresse personnelle`
    });
    const classes = await base.selectDistinct({ id: inscriptions.classeId }).from(inscriptions).where(eq(inscriptions.personneId, p.id));
    await noter(base, {
      sorte: 'reinitialisation',
      acteur: garde.adresse,
      objet: 'personne',
      objetId: p.id,
      classeIds: classes.map((c) => c.id).filter((c): c is string => !!c),
      donnees: { par: 'scolarite' }
    });

    return NextResponse.json({ id: p.id, etat: 'reinitialisee' });
  } catch (error) {
    logger.error('SIS : la réinitialisation a échoué', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
