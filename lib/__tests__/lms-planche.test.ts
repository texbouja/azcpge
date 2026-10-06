import { describe, expect, it } from 'vitest';
import { enteteDeLEleve, lireLEnvoi, type Colle } from '@/lib/lms/planche';

const base = { creneauId: 'c1', semaine: '2026-09-28', programme: '  Séries entières  ' };
const une = (p: Record<string, unknown>) => lireLEnvoi({ ...base, planches: [{ eleveId: 'e1', ...p }] });

describe('la planche de colle, telle qu’elle se lit', () => {
  it('une planche par élève ; le Markdown se garde tel qu’écrit, le programme élagué', () => {
    expect(une({ mode: 'markdown', markdown: '## Exercice 1\n$\\sum u_n$' })).toEqual({
      ok: true,
      envoi: { creneauId: 'c1', semaine: '2026-09-28', programme: 'Séries entières', planches: [{ eleveId: 'e1', mode: 'markdown', riche: null, markdown: '## Exercice 1\n$\\sum u_n$', fichier: null }] }
    });
  });

  it('le programme seul s’envoie sans planche', () => {
    expect(lireLEnvoi(base)).toMatchObject({ ok: true, envoi: { programme: 'Séries entières', planches: [] } });
  });

  it('chaque planche nomme son élève, une fois', () => {
    expect(lireLEnvoi({ ...base, planches: [{ mode: 'markdown' }] })).toMatchObject({ ok: false, error: 'eleve_manquant' });
    expect(lireLEnvoi({ ...base, planches: [{ eleveId: 'e1', mode: 'markdown' }, { eleveId: 'e1', mode: 'riche' }] })).toMatchObject({ ok: false, error: 'eleve_en_double' });
  });

  it('le texte riche doit être le JSON de l’éditeur', () => {
    expect(une({ mode: 'riche', riche: '{"type":"doc","content":[]}' }).ok).toBe(true);
    expect(une({ mode: 'riche', riche: '<p>html</p>' })).toMatchObject({ ok: false, error: 'planche_illisible', champ: 'riche' });
  });

  it('les trois contenus partent ensemble, quel que soit l’onglet ouvert (0.22.8)', () => {
    const r = une({ mode: 'fichier', riche: '{"type":"doc"}', markdown: '## Corps', fichier: { blobId: 'b', nom: 'figure.png', type: 'image/png' } });
    expect(r).toMatchObject({ ok: true, envoi: { planches: [{ mode: 'fichier', riche: '{"type":"doc"}', markdown: '## Corps', fichier: { nom: 'figure.png' } }] } });
  });

  it('la semaine est un lundi', () => {
    expect(lireLEnvoi({ ...base, semaine: '2026-09-29' })).toMatchObject({ ok: false, error: 'semaine_invalide' });
  });

  it('un fichier : PDF ou image seulement ; sans fichier neuf, l’ancien se garde', () => {
    expect(une({ mode: 'fichier', fichier: { blobId: 'b', nom: 'planche.pdf', type: 'application/pdf' } }).ok).toBe(true);
    expect(une({ mode: 'fichier', fichier: { blobId: 'b', nom: 'x.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } })).toMatchObject({ ok: false, error: 'fichier_non_pris' });
    expect(une({ mode: 'fichier' })).toMatchObject({ ok: true, envoi: { planches: [{ fichier: null }] } });
  });

  it('un nom de fichier ne porte pas de chemin', () => {
    const r = une({ mode: 'fichier', fichier: { blobId: 'b', nom: '../../x.pdf', type: 'application/pdf' } });
    expect(r.ok && r.envoi.planches[0].fichier?.nom).toBe('..-..-x.pdf');
  });

  it('un mode inconnu se refuse', () => {
    expect(une({ mode: 'latex' })).toMatchObject({ ok: false, error: 'mode_inconnu' });
  });
});

describe('l’en-tête de la planche d’un élève', () => {
  const colle: Colle = {
    seanceId: 's1', appelFait: false, debut: '2026-09-29 12:00:00', fin: '2026-09-29 13:00:00', matiereId: 'maths',
    matiere: 'Mathématiques', colleur: 'Sadik BOUJAIDA', classe: 'MP2', creneau: 'mardi 29/09 · 12:00–13:00', salle: 'Salle MP 2', groupe: 'G4',
    eleves: [{ id: 'e1', nom: 'Adam HOSSINI', email: 'a@x' }, { id: 'e2', nom: 'Chaymae KARTIT', email: 'c@x' }], annee: '2026-2027'
  };
  it('nomme l’élève, et lui seul', () => {
    expect(enteteDeLEleve(colle, 'e2', 'Séries')).toMatchObject({ eleve: 'Chaymae KARTIT', groupe: 'G4', programme: 'Séries' });
    expect(enteteDeLEleve(colle, 'e2', null)).not.toHaveProperty('eleves');
    expect(enteteDeLEleve(colle, 'e2', null)).not.toHaveProperty('matiereId');
  });
  it('un élève hors de la colle n’a pas de planche ici', () => {
    expect(enteteDeLEleve(colle, 'autre', null)).toBeNull();
  });
});

describe('la planche : retirer le fichier joint (0.27)', () => {
  const avec = (p: Record<string, unknown>) => lireLEnvoi({ creneauId: 'c1', semaine: '2026-09-28', planches: [{ eleveId: 'e1', mode: 'fichier', ...p }] });

  it('le mode fichier, sans fichier neuf, peut se dire retiré', () => {
    const lu = avec({ fichier: null, retirer: true });
    expect(lu.ok && lu.envoi.planches[0].retirer).toBe(true);
  });

  it('un fichier neuf l’emporte sur le retrait', () => {
    const lu = avec({ fichier: { blobId: 'b', nom: 'p.pdf', type: 'application/pdf' }, retirer: true });
    expect(lu.ok && lu.envoi.planches[0].retirer).toBeUndefined();
  });

  it('sans le dire, rien n’est retiré', () => {
    const lu = avec({ fichier: null });
    expect(lu.ok && lu.envoi.planches[0].retirer).toBeUndefined();
  });
});
