import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * **Les épreuves de l'audit, rejouables** (0.02.7, C2) — chaque rôle devant
 * les routes qui ne sont pas les siennes : refusées (404, « introuvable »),
 * et sans que la base soit même atteinte. Les écrans sont ceux de
 * `rbac_ecrans` en production (relevé du 4 oct.), pas des écrans inventés.
 * La lecture d'une publication, rôle par rôle, s'éprouve à part
 * (`lms-acces-direction.test.ts`).
 */
vi.mock('next/server', () => ({
  NextResponse: { json: (data: unknown, init?: { status?: number }) => ({ status: init?.status ?? 200, json: async () => data }) }
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

type Ecrans = Record<string, Record<string, string>>;
const ECRANS: Record<string, Ecrans> = {
  eleve: {
    mes_colles: { consulter: 'lecture' }, bulletin: { consulter: 'lecture' }, taches: { consulter: 'lecture', ecrire: 'ecriture' },
    agenda: { consulter: 'lecture' }, absences: { consulter: 'lecture' }, appreciations: { consulter: 'lecture' },
    lms: { consulter: 'lecture' }, reclamations: { deposer: 'ecriture' }, fiche: { consulter: 'lecture' },
    notes: { consulter: 'lecture' }, edt: { consulter: 'lecture' }
  },
  tutor: {
    conseils: { consulter: 'lecture', valider: 'ecriture' }, classes: { consulter: 'lecture' }, notes: { consulter: 'lecture', rectifier: 'ecriture' },
    lms: { consulter: 'lecture', publier: 'ecriture' }, colles: { consulter: 'lecture' }, agenda: { consulter: 'lecture' },
    ma_semaine: { consulter: 'lecture' }, edt: { consulter: 'lecture' }, fiche: { consulter: 'lecture' },
    taches: { consulter: 'lecture', ecrire: 'ecriture' }, absences: { consulter: 'lecture', appeler: 'ecriture' },
    grille_colles: { consulter: 'lecture' }, appreciations: { consulter: 'lecture', ecrire: 'ecriture' }
  }
};

const etat = { role: 'eleve' };
vi.mock('@/lib/stalwart/credentials', () => ({ getStalwartCredentials: async () => ({ username: `${etat.role}@mpstar.ma`, serverUrl: 'https://mail.test', authHeader: 'Basic x' }) }));
vi.mock('@/lib/sis/session', () => ({ sessionSis: async () => ({ ok: true, roles: [etat.role], ecrans: ECRANS[etat.role] }) }));
vi.mock('@/lib/identite/en-assistance', () => ({ assistance: async () => null, estUneEcriture: (m: string) => m !== 'GET' }));
const baseAtteinte = vi.fn();
vi.mock('@/db/client', () => ({
  baseSis: () => {
    baseAtteinte();
    throw new Error('la route a interrogé la base alors qu’elle aurait dû refuser');
  },
  clientSis: () => {
    baseAtteinte();
    throw new Error('la route a interrogé la base alors qu’elle aurait dû refuser');
  }
}));
vi.mock('@/lib/sis/trace', () => ({ tracer: async () => {} }));

const requete = (method: string) =>
  ({ method, json: async () => ({}), headers: new Headers(), nextUrl: { pathname: '/', searchParams: new URLSearchParams('q=ab') } }) as never;

type Cas = [string, string, () => Promise<Record<string, (r: never) => Promise<{ status: number }>>>];
const ROUTES: Cas[] = [
  ['les rapports de colle', 'GET', () => import('@/app/api/sis/rapports-de-colle/route')],
  ['écrire les paramètres', 'PUT', () => import('@/app/api/sis/parametres/route')],
  ['le colloscope', 'GET', () => import('@/app/api/sis/colloscope/route')],
  // Le garde refuse avant de lire les paramètres de la route : un seul argument suffit.
  ['ajouter une colle', 'POST', () => import('@/app/api/sis/colloscope/[classeId]/colles/route') as unknown as ReturnType<Cas[2]>],
  ['les groupes', 'GET', () => import('@/app/api/sis/cohortes/route')],
  ['former un groupe', 'POST', () => import('@/app/api/sis/cohortes/route')],
  ['écrire la grille des colles', 'PUT', () => import('@/app/api/sis/grille-colles/route')],
  ['écrire les barèmes', 'POST', () => import('@/app/api/sis/baremes/route')],
  ['l’annuaire', 'GET', () => import('@/app/api/sis/personnes/route')],
  ['réinitialiser un mot de passe', 'POST', () => import('@/app/api/sis/personnes/[id]/reinitialisation/route') as unknown as ReturnType<Cas[2]>],
  ['inscrire', 'POST', () => import('@/app/api/sis/personnes/route')],
  ['le journal du centre', 'GET', () => import('@/app/api/sis/journal/route')]
];
const ELEVE_SEUL: Cas[] = [['l’annuaire de qui publie', 'GET', () => import('@/app/api/lms/annuaire/route')]];

for (const role of ['eleve', 'tutor']) {
  describe(`épreuves d’attaque — ${role}`, () => {
    beforeEach(() => {
      etat.role = role;
      baseAtteinte.mockClear();
    });
    for (const [nom, methode, charger] of [...ROUTES, ...(role === 'eleve' ? ELEVE_SEUL : [])]) {
      it(`${nom} (${methode}) : introuvable, et la base n’est pas atteinte`, async () => {
        const r = await (await charger())[methode](requete(methode));
        expect(r.status).toBe(404);
        expect(baseAtteinte).not.toHaveBeenCalled();
      });
    }
  });
}
