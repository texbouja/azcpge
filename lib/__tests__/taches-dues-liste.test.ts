import { describe, expect, it } from 'vitest';
import { dansLaVue, tachesDues, type Lectures } from '@/lib/taches-dues/liste';
import { statutPersonnel } from '@/lib/sis/taches-personnelles';

// Lundi 5 octobre 2026 ; le fuseau UTC rend les instants lisibles.
const F = 'UTC';
const reglages = { delaiAppelMinutes: 30, heureCahier: '19:00', heureProgramme: '19:00', heureRapports: '14:00' };
const vide: Lectures = { appels: [], cahier: [], planches: [], rapports: [], programme: [] };
const a = (iso: string, lu: Partial<Lectures>) => tachesDues({ ...vide, ...lu }, { maintenant: new Date(`${iso}Z`), fuseau: F, reglages });

const appel = {
  id: 's1', debut: '2026-10-06 10:00:00', appelLe: null, classeId: 'c', classe: 'MPSI1',
  matiere: 'Maths', destinataireId: 'p', destinataireEmail: 'p@x', prenom: 'P', nom: 'N'
};
const cahier = {
  id: 's2', debut: '2026-10-06 10:00:00', fin: '2026-10-06 11:00:00', classeId: 'c', matiereId: 'm', classe: 'MPSI1',
  matiere: 'Maths', aUneEntree: false, destinataireId: 'p', destinataireEmail: 'p@x'
};
const colle = {
  seanceId: 's3', creneauId: 'k1', debut: '2026-10-06 14:00:00', semaine: '2026-10-05', classe: 'MP2', matiere: 'Physique',
  nature: 'colle', colleurId: 'p', eleves: 3, planches: 1
};
const cours = {
  classeId: 'c', matiereId: 'm', classe: 'MPSI1', matiere: 'Maths', personneId: 'p', email: 'p@x',
  aDesColles: true, aUnProgramme: false
};

const statut = (iso: string, lu: Partial<Lectures>) => a(iso, lu).map((t) => t.statut);

describe('tachesDues — l’appel', () => {
  it('à venir avant la séance, ouvert au début, en retard trente minutes après', () => {
    expect(statut('2026-10-06T09:59:00', { appels: [appel] })).toEqual(['a_venir']);
    expect(a('2026-10-06T10:10:00', { appels: [appel] })[0]).toMatchObject({ genre: 'appel', heure: '10:00', statut: 'ouverte' });
    expect(statut('2026-10-06T10:31:00', { appels: [appel] })).toEqual(['en_retard']);
  });

  it('terminé une fois fait, même après l’échéance ; en retard, il part sept jours après', () => {
    expect(statut('2026-10-06T10:10:00', { appels: [{ ...appel, appelLe: new Date() }] })).toEqual(['terminee']);
    expect(statut('2026-10-20T10:10:00', { appels: [{ ...appel, appelLe: new Date() }] })).toEqual(['terminee']);
    expect(a('2026-10-13T10:29:00', { appels: [appel] })).toHaveLength(1);
    expect(a('2026-10-13T10:31:00', { appels: [appel] })).toEqual([]);
  });

  it('mène à la fenêtre d’appel, avec le retour à la liste', () => {
    expect(a('2026-10-06T10:10:00', { appels: [appel] })[0].lien).toBe('/sis/absences?seance=s1&retour=%2Fsis%2Ftaches');
  });
});

describe('tachesDues — le cahier', () => {
  it('à venir jusqu’à la fin de la séance, en retard à 19 h, terminé une fois écrit', () => {
    expect(statut('2026-10-06T10:30:00', { cahier: [cahier] })).toEqual(['a_venir']);
    expect(a('2026-10-06T11:00:00', { cahier: [cahier] })[0]).toMatchObject({ genre: 'cahier', statut: 'ouverte' });
    expect(statut('2026-10-06T19:00:00', { cahier: [cahier] })).toEqual(['en_retard']);
    expect(statut('2026-10-06T11:00:00', { cahier: [{ ...cahier, aUneEntree: true }] })).toEqual(['terminee']);
  });
});

describe('tachesDues — les planches', () => {
  it('ouvertes la veille à 19 h, en retard au début de la colle', () => {
    expect(statut('2026-10-05T18:59:00', { planches: [colle] })).toEqual(['a_venir']);
    expect(a('2026-10-05T19:00:00', { planches: [colle] })[0]).toMatchObject({ genre: 'planches', nombre: 2, statut: 'ouverte' });
    expect(statut('2026-10-06T14:00:00', { planches: [colle] })).toEqual(['en_retard']);
  });

  it('terminées quand chaque élève a la sienne ; le compte dit alors combien', () => {
    expect(a('2026-10-05T20:00:00', { planches: [{ ...colle, planches: 3 }] })[0]).toMatchObject({ statut: 'terminee', nombre: 3 });
  });
});

describe('tachesDues — les rapports', () => {
  const r = { id: 'p', email: 'p@x', rapports: 4, total: 6, semaine: '2026-10-05' };
  it('ouverts la semaine ; le samedi à 14 h, ils s’effacent sans retard (11 nov. 2026)', () => {
    expect(a('2026-10-07T09:00:00', { rapports: [r] })[0]).toMatchObject({ genre: 'rapports', nombre: 4, jour: '2026-10-10', statut: 'ouverte' });
    expect(statut('2026-10-10T14:00:00', { rapports: [r] })).toEqual([]);
  });

  it('terminés quand tous sont partis', () => {
    expect(a('2026-10-10T15:00:00', { rapports: [{ ...r, rapports: 0 }] })[0]).toMatchObject({ statut: 'terminee', nombre: 6 });
  });
});

describe('tachesDues — le programme', () => {
  it('à venir jusqu’au vendredi 19 h, ouvert jusqu’au dimanche soir, effacé au lundi', () => {
    expect(statut('2026-10-08T20:00:00', { programme: [cours] })).toEqual(['a_venir']);
    expect(statut('2026-10-09T18:59:00', { programme: [cours] })).toEqual(['a_venir']);
    expect(a('2026-10-09T19:00:00', { programme: [cours] })[0]).toMatchObject({ genre: 'programme', jour: '2026-10-09', statut: 'ouverte' });
    expect(statut('2026-10-11T23:59:00', { programme: [cours] })).toEqual(['ouverte']);
  });

  it('vise la semaine suivante ; terminé une fois publié ; rien sans colles', () => {
    expect(a('2026-10-10T09:00:00', { programme: [cours] })[0].lien).toContain('semaine=2026-10-12');
    expect(statut('2026-10-10T09:00:00', { programme: [{ ...cours, aUnProgramme: true }] })).toEqual(['terminee']);
    expect(a('2026-10-10T09:00:00', { programme: [{ ...cours, aDesColles: false }] })).toEqual([]);
  });
});

describe('dansLaVue', () => {
  it('la vue qui contient aujourd’hui montre tout ce qui attend', () => {
    expect(dansLaVue({ jour: '2026-10-01', statut: 'en_retard' }, 'jour', '2026-10-06', '2026-10-06')).toBe(true);
    expect(dansLaVue({ jour: '2026-10-07', statut: 'ouverte' }, 'jour', '2026-10-06', '2026-10-06')).toBe(true);
    expect(dansLaVue({ jour: '2026-10-01', statut: 'en_retard' }, 'semaine', '2026-10-07', '2026-10-06')).toBe(true);
  });

  it('terminée ou à venir, une tâche ne se montre qu’à son jour', () => {
    expect(dansLaVue({ jour: '2026-10-01', statut: 'terminee' }, 'jour', '2026-10-06', '2026-10-06')).toBe(false);
    expect(dansLaVue({ jour: '2026-10-07', statut: 'a_venir' }, 'jour', '2026-10-06', '2026-10-06')).toBe(false);
    expect(dansLaVue({ jour: '2026-10-07', statut: 'a_venir' }, 'semaine', '2026-10-06', '2026-10-06')).toBe(true);
  });

  it('une autre vue, ses seuls jours', () => {
    expect(dansLaVue({ jour: '2026-10-01', statut: 'en_retard' }, 'jour', '2026-10-02', '2026-10-06')).toBe(false);
    expect(dansLaVue({ jour: '2026-10-01', statut: 'terminee' }, 'semaine', '2026-09-30', '2026-10-06')).toBe(true);
  });
});

describe('statutPersonnel', () => {
  const mur = '2026-10-06 11:00';
  it('cochée, terminée ; sans jour, ouverte ; sinon selon son jour et son heure', () => {
    expect(statutPersonnel({ faite: true, jour: '2026-10-01', heure: null }, mur)).toBe('terminee');
    expect(statutPersonnel({ faite: false, jour: null, heure: null }, mur)).toBe('ouverte');
    expect(statutPersonnel({ faite: false, jour: '2026-10-07', heure: null }, mur)).toBe('a_venir');
    expect(statutPersonnel({ faite: false, jour: '2026-10-05', heure: null }, mur)).toBe('en_retard');
    expect(statutPersonnel({ faite: false, jour: '2026-10-06', heure: '14:00' }, mur)).toBe('ouverte');
    expect(statutPersonnel({ faite: false, jour: '2026-10-06', heure: '10:30' }, mur)).toBe('en_retard');
  });
});

describe('tachesDues — les simulations (0.33)', () => {
  const simulation = { id: 's9', debut: '2026-10-08 14:00:00', fin: '2026-10-08 15:00:00', matiere: 'Maths', role: 'eleve' as const, autre: 'Prof X' };
  it('à venir, ouverte pendant son heure, terminée ensuite — jamais en retard', () => {
    expect(statut('2026-10-08T13:00:00', { simulations: [simulation] })).toEqual(['a_venir']);
    expect(statut('2026-10-08T14:30:00', { simulations: [simulation] })).toEqual(['ouverte']);
    expect(statut('2026-10-08T15:00:00', { simulations: [simulation] })).toEqual(['terminee']);
    expect(a('2026-10-08T13:00:00', { simulations: [simulation] })[0].lien).toContain('/lms/colles?du=2026-10-05');
    expect(a('2026-10-08T13:00:00', { simulations: [{ ...simulation, role: 'colleur' }] })[0].lien).toContain('/lms/simulations?du=2026-10-05');
  });

  it('le programme de la semaine suivante est dû le samedi 14 h ; complet, il est terminé', () => {
    const p = { niveau: 'MP', creneaux: 4, affectes: 1 };
    expect(a('2026-10-07T09:00:00', { programmesDeSimulation: [p] })[0]).toMatchObject({ genre: 'simulations', jour: '2026-10-10', heure: '14:00', nombre: 3, statut: 'ouverte' });
    expect(statut('2026-10-10T14:00:00', { programmesDeSimulation: [p] })).toEqual(['en_retard']);
    expect(statut('2026-10-10T15:00:00', { programmesDeSimulation: [{ ...p, affectes: 4 }] })).toEqual(['terminee']);
  });
});

describe('tachesDues — les documents d’une épreuve d’activité (15 nov. 2026)', () => {
  const e = { periodeId: 'p1', cohorteId: 'k1', activite: 'Novembre - MP Groupe GA3', debut: '2026-11-20 08:00:00', matiere: 'Mathématiques', salle: 'Salle 14', rang: 1, publications: 0 };
  it('à venir avant la semaine, ouverte dès son lundi, en retard à son début', () => {
    expect(statut('2026-11-14T09:00:00', { activites: [e] })).toEqual(['a_venir']);
    expect(a('2026-11-16T09:00:00', { activites: [e] })[0]).toMatchObject({ genre: 'activite', classe: 'Novembre - MP Groupe GA3', matiere: 'Mathématiques', heure: '08:00', statut: 'ouverte' });
    expect(statut('2026-11-20T08:00:00', { activites: [e] })).toEqual(['en_retard']);
  });
  it('faite quand il a publié — une publication par épreuve', () => {
    expect(statut('2026-11-18T09:00:00', { activites: [{ ...e, publications: 1 }] })).toEqual(['terminee']);
    expect(statut('2026-11-18T09:00:00', { activites: [{ ...e, rang: 2, publications: 1 }] })).toEqual(['ouverte']);
  });
});

describe('tachesDues — l’appel d’une épreuve d’activité (15 nov. 2026)', () => {
  const s = (id: string, classe: string, appelLe: Date | null) => ({
    id, debut: '2026-11-20 08:00:00', appelLe, classeId: classe, classe, matiere: 'Mathématiques',
    destinataireId: 'p', destinataireEmail: 'p@x', prenom: null, nom: null, periodeId: 'e1', activite: 'Novembre - MP Groupe GA3'
  });
  it('un appel pour toutes ses classes, au nom de l’activité', () => {
    const t = a('2026-11-20T08:05:00', { appels: [s('s1', 'MP1', null), s('s2', 'MP2', null)] });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ genre: 'appel', classe: 'Novembre - MP Groupe GA3', statut: 'ouverte' });
  });
  it('fait quand chacune de ses classes l’est', () => {
    expect(statut('2026-11-20T08:05:00', { appels: [s('s1', 'MP1', new Date()), s('s2', 'MP2', null)] })).toEqual(['ouverte']);
    expect(statut('2026-11-20T08:05:00', { appels: [s('s1', 'MP1', new Date()), s('s2', 'MP2', new Date())] })).toEqual(['terminee']);
  });
});
