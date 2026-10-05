import { beforeEach, describe, expect, it, vi } from 'vitest';

// 0.15.3 : réinitialiser le mot de passe d'une personne entrée — une
// personne, sous `inscriptions › ecrire`, jamais qui n'a pas rejoint.

vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => undefined }));

const etat = {
  garde: true,
  personne: null as Record<string, unknown> | null,
  rejointe: true,
  envoiRefuse: false,
  liens: [] as string[],
  envois: [] as Array<Record<string, unknown>>,
  notes: [] as unknown[],
  mises: [] as unknown[]
};

vi.mock('@/lib/sis/garde', () => ({
  exigerEcran: async () =>
    etat.garde ? { ok: true, garde: { adresse: 'scolarite@mpstar.ma', session: { roles: ['staff'] } } } : { ok: false, reponse: { status: 404 } }
}));
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: 'scolarite@mpstar.ma' }) }));
vi.mock('@/lib/identite/mode', () => ({ identiteDuSocle: () => true }));
vi.mock('@/lib/sis/acces', () => ({
  arriveesDesAdresses: async (_b: unknown, adresses: string[]) => new Map(adresses.map((a) => [a.toLowerCase(), { rejointLe: etat.rejointe ? new Date() : null }]))
}));
vi.mock('@/lib/identite/invitation', () => ({
  JOURS_D_INVITATION: 7,
  lienDInvitation: async (adresse: string) => {
    etat.liens.push(adresse);
    return 'https://az.mpstar.ma/fr/invitation?jeton=J';
  }
}));
vi.mock('@/lib/sis/invitation', () => {
  class InvitationRefusee extends Error {
    constructor(m: string, readonly code: string) {
      super(m);
    }
  }
  return {
    InvitationRefusee,
    expedierInvitation: async (_c: unknown, courrier: Record<string, unknown>) => {
      if (etat.envoiRefuse) throw new InvitationRefusee('refus', 'noRecipients');
      etat.envois.push(courrier);
    }
  };
});
vi.mock('@/lib/sis/evenements', () => ({ noter: async (_b: unknown, e: unknown) => void etat.notes.push(e) }));
vi.mock('@/db/client', () => {
  const chaine = (resultat: () => unknown): Record<string, unknown> =>
    new Proxy(
      {},
      {
        get: (_t, cle) =>
          cle === 'then' ? (ok: (v: unknown) => void) => ok(resultat()) : () => chaine(resultat)
      }
    );
  return {
    baseSis: () => ({
      select: () => chaine(() => (etat.personne ? [etat.personne] : [])),
      selectDistinct: () => chaine(() => [{ id: 'mp2' }]),
      update: () => ({ set: (v: unknown) => ({ where: async () => void etat.mises.push(v) }) })
    })
  };
});

const { POST } = await import('@/app/api/sis/personnes/[id]/reinitialisation/route');
const requete = {} as Parameters<typeof POST>[0];
const ctx = { params: Promise.resolve({ id: 'p1' }) };

describe('réinitialiser le mot de passe', () => {
  beforeEach(() => {
    etat.garde = true;
    etat.rejointe = true;
    etat.envoiRefuse = false;
    etat.personne = { id: 'p1', email: 'Salma.Alaoui@mpstar.ma', prenom: 'Salma', nom: 'ALAOUI', mailSecondaire: 'salma@exemple.org' };
    etat.liens = [];
    etat.envois = [];
    etat.notes = [];
    etat.mises = [];
  });

  it('hors du rôle, 404, rien n’est touché', async () => {
    etat.garde = false;
    expect((await POST(requete, ctx)).status).toBe(404);
    expect(etat.liens).toEqual([]);
  });

  it('un compte de démonstration n’existe pas ici', async () => {
    etat.personne = { ...etat.personne!, email: 'demo.eleve@mpstar.ma' };
    expect((await POST(requete, ctx)).status).toBe(404);
    expect(etat.liens).toEqual([]);
  });

  it('sans adresse personnelle, rien ne se retire', async () => {
    etat.personne = { ...etat.personne!, mailSecondaire: null };
    const r = await POST(requete, ctx);
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ error: 'sans_adresse' });
    expect(etat.liens).toEqual([]);
  });

  it('qui n’a pas rejoint s’invite : refusé ici', async () => {
    etat.rejointe = false;
    expect(await (await POST(requete, ctx)).json()).toEqual({ error: 'pas_rejointe' });
    expect(etat.liens).toEqual([]);
  });

  it('le lien part à l’adresse personnelle, titré pour l’oubli, et va au journal', async () => {
    const r = await POST(requete, ctx);
    expect(r.status).toBe(200);
    expect(etat.liens).toEqual(['Salma.Alaoui@mpstar.ma']);
    expect(etat.envois[0]).toMatchObject({ destinataire: 'salma@exemple.org', url: 'https://az.mpstar.ma/fr/invitation?jeton=J&oubli=1' });
    expect(etat.mises).toContainEqual(expect.objectContaining({ etatInvitation: 'invitee', invitationRefus: null }));
    expect(etat.notes).toEqual([expect.objectContaining({ sorte: 'reinitialisation', acteur: 'scolarite@mpstar.ma', objetId: 'p1', donnees: { par: 'scolarite' } })]);
  });

  it('un envoi refusé se dit, et sa cause va sur la carte', async () => {
    etat.envoiRefuse = true;
    const r = await POST(requete, ctx);
    expect(r.status).toBe(502);
    expect(await r.json()).toEqual({ error: 'envoi_refuse', code: 'noRecipients' });
    expect(etat.mises).toEqual([{ invitationRefus: 'noRecipients' }]);
    expect(etat.notes).toEqual([]);
  });
});
