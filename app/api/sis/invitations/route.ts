import { NextRequest, NextResponse } from 'next/server';
import { inArray, eq } from 'drizzle-orm';
import { sql } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { inscriptions, personnes } from '@/db/schema';
import { noter } from '@/lib/sis/evenements';
import { exigerEcran } from '@/lib/sis/garde';
import { getStalwartCredentials } from '@/lib/stalwart/credentials';
import { constaterComptes } from '@/lib/sis/annuaire';
import { arriveesDesAdresses } from '@/lib/sis/acces';
import {
  genererMotDePasseInitial,
  poserMotDePasseInitial,
  expedierInvitation,
  InvitationRefusee
} from '@/lib/sis/invitation';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';
import { identiteDuSocle } from '@/lib/identite/mode';
import { JOURS_D_INVITATION, lienDInvitation } from '@/lib/identite/invitation';

/**
 * POST /api/sis/invitations — inviter, par lot comme par ligne.
 *
 * **Une intention, deux portées, un seul chemin.** Inviter une personne et en
 * inviter quarante est le même geste : une liste d'identifiants, longue d'un
 * ou de quarante. « Au fil de l'eau » sur 240 personnes est une règle juste et
 * inapplicable un matin de rentrée — et un geste en série reste le geste
 * explicite de son auteur, avec ses credentials.
 *
 * **Chaque ligne réussit ou échoue pour elle-même.** Une personne sans adresse
 * personnelle n'est pas invitable : elle est rendue comme telle, elle
 * n'interrompt pas les autres, et surtout son échec ne s'écrit pas « invitée ».
 */
interface Resultat {
  id: string;
  etat: 'invitee' | 'sans_adresse' | 'sans_compte' | 'refusee' | 'deja_rejointe';
  code?: string;
}

export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'inscriptions', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const creds = await getStalwartCredentials(request);
  if (!creds) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });

  const corps = (await request.json().catch(() => ({}))) as { ids?: unknown };
  const ids = Array.isArray(corps.ids) ? corps.ids.filter((i): i is string => typeof i === 'string') : [];

  if (ids.length === 0) return NextResponse.json({ error: 'aucune_ligne' }, { status: 400 });

  const origine = request.headers.get('origin') ?? '';

  try {
    const base = baseSis();
    const lignes = await base
      .select({
        id: personnes.id,
        email: personnes.email,
        prenom: personnes.prenom,
        nom: personnes.nom,
        mailSecondaire: personnes.mailSecondaire
      })
      .from(personnes)
      .where(inArray(personnes.id, ids));

    // L'annuaire se constate une fois pour tout le lot : quarante invitations
    // ne font pas quarante interrogations.
    const comptes = await constaterComptes(creds, lignes.map((l) => l.email));
    // **Qui a rejoint ne se réinvite pas** (0.18) : inviter retire le mot de
    // passe et ferme les sessions. Une sélection large ne doit pas réinitialiser
    // un compte vivant ; relancer ne vaut que pour qui n'a pas rejoint.
    const arrivees = await arriveesDesAdresses(base, lignes.map((l) => l.email));
    const resultats: Resultat[] = [];

    for (const ligne of lignes) {
      if (!ligne.mailSecondaire) {
        // Sans canal, pas d'invitation. C'est une exception à rendre visible,
        // jamais un envoi perdu en silence.
        resultats.push({ id: ligne.id, etat: 'sans_adresse' });
        continue;
      }

      if (arrivees.get(ligne.email.trim().toLowerCase())?.rejointLe) {
        resultats.push({ id: ligne.id, etat: 'deja_rejointe' });
        continue;
      }

      const compte = comptes.get(ligne.email.trim().toLowerCase());

      if (!compte || compte.etat === 'absent') {
        resultats.push({ id: ligne.id, etat: 'sans_compte' });
        continue;
      }

      try {
        const sujet = `Votre accès à ${ligne.email.split('@')[1] ?? 'votre centre'}`;
        if (identiteDuSocle()) {
          // Sous l'identité du socle : un lien à usage unique, la personne
          // choisit son mot de passe (lib/identite/invitation.ts).
          const lien = await lienDInvitation(ligne.email, `${ligne.prenom} ${ligne.nom}`);
          await expedierInvitation(creds, {
            destinataire: ligne.mailSecondaire,
            adresseDuCentre: ligne.email,
            url: lien,
            sujet,
            corps:
              `Bonjour ${ligne.prenom},\n\n` +
              `Votre compte est ouvert.\n\n` +
              `Adresse : ${ligne.email}\n` +
              `Choisir votre mot de passe : ${lien}\n\n` +
              `Ce lien sert une fois, pendant ${JOURS_D_INVITATION} jours.\n`
          });
        } else {
          const motDePasse = genererMotDePasseInitial();
          await poserMotDePasseInitial(creds, compte.id, motDePasse);

          await expedierInvitation(creds, {
            destinataire: ligne.mailSecondaire,
            adresseDuCentre: ligne.email,
            motDePasse,
            url: origine,
            sujet,
            corps:
              `Bonjour ${ligne.prenom},\n\n` +
              `Votre compte est ouvert.\n\n` +
              `Adresse : ${ligne.email}\n` +
              `Mot de passe : ${motDePasse}\n\n` +
              (origine ? `Connexion : ${origine}\n\n` : '') +
              `Changez ce mot de passe à votre première connexion.\n`
          });
        }

        // **L'état ne passe à « invitée » qu'une fois le courrier parti.**
        // L'écrire avant, c'est perdre la trace d'un envoi qui a échoué.
        await base
          .update(personnes)
          .set({ etatInvitation: 'invitee', inviteeLe: sql`now()`, invitationRefus: null })
          .where(eq(personnes.id, ligne.id));

        resultats.push({ id: ligne.id, etat: 'invitee' });
      } catch (error) {
        const code = error instanceof InvitationRefusee ? error.code : 'inconnu';

        // Un code « inconnu » sans message est une impasse pour qui relit :
        // le journal d'application garde la cause, l'écran garde le code.
        logger.warn('SIS : une invitation a échoué', {
          personne: ligne.id,
          code,
          error: error instanceof Error ? error.message : 'inconnu'
        });

        // La cause va sur la carte de la personne (0.18), l'audit la garde aussi.
        await base.update(personnes).set({ invitationRefus: code }).where(eq(personnes.id, ligne.id));

        await tracer({
          sujet: garde.adresse,
          role: garde.session.roles[0] ?? 'inconnu',
          genre: 'refus',
          objet: 'invitation',
          objetId: ligne.id,
          detail: code
        });

        resultats.push({ id: ligne.id, etat: 'refusee', code });
      }
    }

    const invitees = resultats.filter((r) => r.etat === 'invitee').length;
    const refusees = resultats.filter((r) => r.etat === 'refusee').length;

    if (invitees + refusees > 0) {
      const classes = await base
        .selectDistinct({ id: inscriptions.classeId })
        .from(inscriptions)
        .where(inArray(inscriptions.personneId, resultats.filter((r) => r.etat === 'invitee' || r.etat === 'refusee').map((r) => r.id)));
      await noter(base, {
        sorte: 'invitation',
        acteur: garde.adresse,
        classeIds: classes.map((c) => c.id).filter((c): c is string => !!c),
        donnees: { invitees, refusees }
      });
    }

    if (invitees > 0) {
      await tracer({
        sujet: garde.adresse,
        role: garde.session.roles[0] ?? 'inconnu',
        genre: 'ecriture',
        objet: 'invitation',
        detail: `${invitees}/${lignes.length} invitées`
      });
    }

    return NextResponse.json({ resultats });
  } catch (error) {
    logger.error('SIS : les invitations ont échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
