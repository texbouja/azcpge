import { describe, expect, it } from 'vitest';
import { etatDAcces } from '@/lib/sis/acces';

// 0.18 : où en est l'accès d'une personne après son invitation.
const F = 'Africa/Casablanca';
const maintenant = new Date('2026-10-04T12:00:00Z');
const sans = { rejointLe: null, derniereConnexion: null };

describe('etatDAcces', () => {
  it('jamais invitée : à inviter ; refusée : la cause', () => {
    expect(etatDAcces({ etatInvitation: 'jamaisInvitee', inviteeLe: null, invitationRefus: null }, sans, F, maintenant).etat).toBe('a_inviter');
    expect(etatDAcces({ etatInvitation: 'jamaisInvitee', inviteeLe: null, invitationRefus: 'noRecipients' }, sans, F, maintenant)).toMatchObject({ etat: 'refusee', cause: 'noRecipients' });
  });
  it('invitée : le jour ; après sept jours, le lien est expiré', () => {
    expect(etatDAcces({ etatInvitation: 'invitee', inviteeLe: new Date('2026-10-03T19:52:00Z'), invitationRefus: null }, sans, F, maintenant)).toMatchObject({ etat: 'invitee', le: '2026-10-03' });
    expect(etatDAcces({ etatInvitation: 'invitee', inviteeLe: new Date('2026-09-26T10:00:00Z'), invitationRefus: null }, sans, F, maintenant).etat).toBe('expiree');
  });
  it('l’arrivée l’emporte, avec la dernière connexion', () => {
    const a = etatDAcces(
      { etatInvitation: 'invitee', inviteeLe: new Date('2026-09-20T10:00:00Z'), invitationRefus: null },
      { rejointLe: new Date('2026-10-03T20:53:00Z'), derniereConnexion: new Date('2026-10-04T10:55:00Z') },
      F,
      maintenant
    );
    expect(a).toMatchObject({ etat: 'rejoint', le: '2026-10-03', derniereConnexion: '2026-10-04' });
  });
});
