import { describe, expect, it } from 'vitest';
import { plafondDe } from '@/lib/sis/plafonds';
import { plafondsAAligner } from '@/lib/taches/plafonds';
import { depasse, tailleDe, tailleSous } from '@/lib/sis/quota';
import { ecrituresDeFichiers, refusDeLaRequete } from '@/lib/identite/relais-jmap';
import { donneesDuRefus, ErreurJmap, refusDeQuota } from '@/lib/quota/refus';
import { avisDeQuota, enMo } from '@/lib/sis/quota-avis';
import { couple, lireDesOctets } from '@/lib/sis/module-plafonds';

const p = { eleve: 500, enseignant: 1000 };
describe('les plafonds de Stalwart (0.10.4)', () => {
  it('suivent le rôle ou le statut ; le staff n’en a pas', () => {
    expect([plafondDe('eleve', p), plafondDe('tutor', p), plafondDe('enseignant', p), plafondDe('staff', p), plafondDe(null, p)]).toEqual([500, 1000, 1000, null, null]);
  });
  it('ne s’alignent que là où ils diffèrent, et jamais sur un groupe ni sur qui n’a pas de statut à plafond', () => {
    const comptes = [
      { id: 'a', name: 'el', '@type': 'User', quotas: { maxDiskQuota: 500 } },
      { id: 'b', name: 'el2', '@type': 'User', quotas: null },
      { id: 'c', name: 'prof', '@type': 'User', quotas: { maxDiskQuota: 500 } },
      { id: 'd', name: 'staff', '@type': 'User', quotas: null },
      { id: 'e', name: 'mpsi1', '@type': 'Group', quotas: null }
    ];
    const statuts = new Map([['el@c.ma', 'eleve'], ['el2@c.ma', 'eleve'], ['prof@c.ma', 'enseignant'], ['staff@c.ma', 'administration'], ['mpsi1@c.ma', 'eleve']]);
    expect(plafondsAAligner(comptes, statuts, 'c.ma', p)).toEqual([
      { id: 'b', name: 'el2', avant: null, apres: 500 },
      { id: 'c', name: 'prof', avant: 500, apres: 1000 }
    ]);
  });
});

describe('le quota du socle (0.10.4, lot 2)', () => {
  const n = (id: string, parentId: string | null, size?: number) => ({ id, name: id, parentId, blobId: size === undefined ? null : `b-${id}`, size });
  const noeuds = [
    n('profs', null),
    n('moi', 'profs'),
    n('maths', 'moi'),
    n('ds1.pdf', 'maths', 100),
    n('photo.jpg', 'moi', 20),
    n('autre', 'profs'),
    n('sien.pdf', 'autre', 999),
    n('communs', null),
    n('piece-espace.pdf', 'communs', 7),
    n('piece-d-un-autre.pdf', 'communs', 50)
  ];
  it('compte tous les fichiers d’un compte, pas les dossiers', () => {
    expect(tailleDe(noeuds)).toBe(100 + 20 + 999 + 7 + 50);
  });
  it('compte le dossier de la personne entier, et ses pièces d’espace, une fois chacune', () => {
    expect(tailleSous(noeuds, 'moi', ['piece-espace.pdf', 'ds1.pdf'])).toBe(127);
  });
  it('sans dossier, ne compte que ses pièces d’espace', () => {
    expect(tailleSous(noeuds, null, ['piece-espace.pdf'])).toBe(7);
    expect(tailleSous(noeuds, null)).toBe(0);
  });
});

describe('le refus (0.10.4, lot 3)', () => {
  it('dépasse seulement au-delà du quota, jamais sans quota ni pour un retrait', () => {
    expect(depasse({ utilise: 90, quota: 100 }, 10)).toBe(false);
    expect(depasse({ utilise: 90, quota: 100 }, 11)).toBe(true);
    expect(depasse({ utilise: 500, quota: null }, 10 ** 9)).toBe(false);
    expect(depasse({ utilise: 150, quota: 100 }, -20)).toBe(false);
  });
  it('lit chaque FileNode/set, et les blobs qu’il pose à la création comme à la mise à jour', () => {
    const corps = {
      methodCalls: [
        ['Mailbox/get', { accountId: 'a' }, '0'],
        ['FileNode/set', { accountId: 'a', create: { x: { name: 'f', blobId: 'b1' }, d: { name: 'dossier' } }, update: { n: { blobId: 'b2' }, m: { name: 'renommé' } } }, '1'],
        ['FileNode/set', { accountId: 'lo', destroy: ['z'] }, '2']
      ]
    };
    expect(ecrituresDeFichiers(corps)).toEqual([
      { accountId: 'a', blobIds: ['b1', 'b2'] },
      { accountId: 'lo', blobIds: [] }
    ]);
    expect(ecrituresDeFichiers({ methodCalls: [['Email/set', {}, '0']] })).toEqual([]);
    expect(ecrituresDeFichiers('pas du JSON')).toEqual([]);
  });
  it('refuse la requête entière, une erreur par appel', () => {
    const r = refusDeLaRequete({ methodCalls: [['FileNode/set', {}, 'c1'], ['FileNode/get', {}, 'c2']] }, { type: 'overQuota' });
    expect(r.methodResponses).toEqual([['error', { type: 'overQuota' }, 'c1'], ['error', { type: 'overQuota' }, 'c2']]);
  });
});

describe('montrer (0.10.4, lot 4)', () => {
  it('lit le refus dans une erreur JMAP comme dans une réponse JSON, et rien d’autre', () => {
    const jmap = new ErreurJmap('quota_depasse', { type: 'overQuota', description: 'quota_depasse', utilise: 10, quota: 20, demande: 15 });
    expect(refusDeQuota(jmap)).toEqual({ utilise: 10, quota: 20, demande: 15 });
    expect(refusDeQuota({ error: 'quota_depasse', utilise: 1, quota: 2, demande: 3 })).toEqual({ utilise: 1, quota: 2, demande: 3 });
    expect(refusDeQuota({ error: 'classe_hors_portee' })).toBeNull();
    expect(refusDeQuota(new Error('quota_depasse'))).toBeNull();
    expect(refusDeQuota(null)).toBeNull();
    expect(donneesDuRefus({ utilise: 1, quota: 2, demande: 3 }, (n) => `${n} o`)).toEqual({ utilise: '1 o', quota: '2 o', demande: '3 o' });
  });
  it('écrit l’avis en données, en mégaoctets', () => {
    expect(enMo(262144000)).toBe('250 Mo');
    expect(enMo(300000)).toBe('0,3 Mo');
    const a = avisDeQuota({ nom: 'Ada Lovelace', adresse: 'ada@c.ma', statut: 'enseignant', utilise: 1048576 * 240, quota: 262144000, demande: 1048576 * 30, porte: 'lms' });
    expect(a.sujet).toBe('Quota atteint — Ada Lovelace');
    expect(a.corps.split('\n')).toEqual(['Ada Lovelace <ada@c.ma> — enseignant', 'Place prise : 240 Mo sur 250 Mo', 'Dépôt refusé : 30 Mo — LMS']);
  });
});

describe('le module des plafonds (0.10.4, lot 5)', () => {
  it('lit des octets entiers et bornés ; le vide n’est pas une erreur', () => {
    expect(lireDesOctets('1048576')).toBe(1048576);
    expect(lireDesOctets(null)).toBeNull();
    expect(lireDesOctets('')).toBeNull();
    expect(lireDesOctets(0)).toBe(false);
    expect(lireDesOctets(-5)).toBe(false);
    expect(lireDesOctets(1.5)).toBe(false);
    expect(lireDesOctets(1024 ** 4 + 1)).toBe(false);
  });
  it('refuse un plafond, courrier compris, plus bas que le quota', () => {
    expect(couple(100, 50)).toBe('plafond_sous_quota');
    expect(couple(100, 100)).toBeNull();
    expect(couple(null, 50)).toBeNull();
    expect(couple(100, null)).toBeNull();
  });
  it('fait primer le plafond propre sur celui du statut, même sans statut à plafond', () => {
    const comptes = [
      { id: 'a', name: 'prof', '@type': 'User', quotas: { maxDiskQuota: 1000 } },
      { id: 'b', name: 'staff', '@type': 'User', quotas: null }
    ];
    const statuts = new Map([['prof@c.ma', 'enseignant'], ['staff@c.ma', 'administration']]);
    const propres = new Map([['prof@c.ma', 3000], ['staff@c.ma', 2000]]);
    expect(plafondsAAligner(comptes, statuts, 'c.ma', p, propres)).toEqual([
      { id: 'a', name: 'prof', avant: 1000, apres: 3000 },
      { id: 'b', name: 'staff', avant: null, apres: 2000 }
    ]);
  });
});
