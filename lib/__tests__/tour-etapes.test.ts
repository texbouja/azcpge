import { describe, expect, it } from 'vitest';
import { etapePermise, getTourSteps, type TourStep } from '@/components/tour/tour-steps';

const eleve = { fiche: { consulter: 'lecture' }, notes: { consulter: 'lecture' }, lms: { consulter: 'lecture' } } as const;
const prof = { classes: { consulter: 'lecture' }, saisie: { consulter: 'lecture', ecrire: 'ecriture' }, lms: { consulter: 'lecture', publier: 'ecriture' } } as const;
const direction = { cohortes: { consulter: 'lecture', ecrire: 'ecriture' }, lms: { consulter: 'lecture', consulter_tout: 'lecture' } } as const;

const modules: TourStep[] = [
  { id: 'sis', target: 'x', titleKey: 't', descriptionKey: 'd', placement: 'right', exige: [{ ecran: 'fiche', action: 'consulter' }, { ecran: 'classes', action: 'consulter' }, { ecran: 'cohortes', action: 'consulter' }] },
  { id: 'saisie', target: 'x', titleKey: 't', descriptionKey: 'd', placement: 'right', exige: [{ ecran: 'saisie', action: 'ecrire', acces: 'ecriture' }] },
  { id: 'groupes', target: 'x', titleKey: 't', descriptionKey: 'd', placement: 'right', exige: [{ ecran: 'cohortes', action: 'ecrire', acces: 'ecriture' }] },
  { id: 'publier', target: 'x', titleKey: 't', descriptionKey: 'd', placement: 'right', exige: [{ ecran: 'lms', action: 'publier', acces: 'ecriture' }] },
  { id: 'barre-sis', target: 'x', titleKey: 't', descriptionKey: 'd', placement: 'right', surface: 'poste', exige: [{ ecran: 'fiche', action: 'consulter' }] }
];

const ids = (ecrans: object | null, telephone = false) =>
  getTourSteps({ isDemoMode: false, supportsCalendar: true, supportsWebDAV: true, ecrans: ecrans as never, telephone, modules }).map((s) => s.id);

describe('la visite selon les droits', () => {
  it('l’élève : le SIS, sans saisie ni Groupes ni Publier', () => {
    const v = ids(eleve);
    expect(v).toContain('sis');
    expect(v).not.toContain('saisie');
    expect(v).not.toContain('groupes');
    expect(v).not.toContain('publier');
  });

  it('le professeur : la saisie et Publier', () => {
    expect(ids(prof)).toEqual(expect.arrayContaining(['sis', 'saisie', 'publier']));
    expect(ids(prof)).not.toContain('groupes');
  });

  it('la direction : Groupes', () => {
    expect(ids(direction)).toEqual(expect.arrayContaining(['sis', 'groupes']));
  });

  it('sans session SIS : le courrier seul', () => {
    expect(ids(null).some((i) => modules.some((m) => m.id === i))).toBe(false);
    expect(ids(null)).toContain('compose');
  });

  it('les modules viennent avant les raccourcis, qui closent la visite', () => {
    const v = ids(eleve);
    expect(v.indexOf('sis')).toBeLessThan(v.indexOf('shortcuts'));
    expect(v[v.length - 1]).toBe('shortcuts');
  });

  it('au téléphone : ni barre latérale, ni icône clavier', () => {
    const v = ids(eleve, true);
    expect(v).not.toContain('barre-sis');
    expect(v).not.toContain('shortcuts');
    expect(v).not.toContain('sidebar');
    expect(v).toContain('sis');
  });

  it('une lecture ne vaut pas une écriture', () => {
    expect(etapePermise(modules[2], { cohortes: { ecrire: 'lecture' } }, false)).toBe(false);
  });
});

import fr from '@/locales/fr/common.json';
import en from '@/locales/en/common.json';
import { etapesSis } from '@/components/tour/etapes-sis';
import { etapesLms } from '@/components/tour/etapes-lms';

describe('la visite du SIS', () => {
  const eleveReel = {
    fiche: { consulter: 'lecture' },
    edt: { consulter: 'lecture' },
    agenda: { consulter: 'lecture' },
    absences: { consulter: 'lecture' },
    notes: { consulter: 'lecture' },
    appreciations: { consulter: 'lecture' },
    lms: { consulter: 'lecture' }
  };
  const visite = (ecrans: object, telephone = false) =>
    getTourSteps({ isDemoMode: false, supportsCalendar: true, supportsWebDAV: true, ecrans: ecrans as never, telephone }).map((s) => s.id);

  it('chaque étape a son titre et sa phrase, en français et en anglais', () => {
    const cles = [...etapesSis(), ...etapesLms()].flatMap((s) => [s.titleKey, s.descriptionKey]);
    for (const langue of [fr, en] as unknown as Array<{ tour: Record<string, string> }>) {
      for (const cle of cles) expect(langue.tour[cle.replace(/^tour\./, '')], cle).toBeTruthy();
    }
  });

  it('l’élève : sa fiche, son temps, ses absences, ses notes — ni appel, ni saisie, ni Groupes', () => {
    const v = visite(eleveReel);
    expect(v).toEqual(expect.arrayContaining(['sis-rail', 'sis-barre', 'sis-edt', 'sis-agenda', 'sis-absences', 'sis-releves_ecrit', 'sis-appreciations', 'sis-fiche']));
    for (const absent of ['sis-appel', 'sis-saisie', 'sis-groupes', 'sis-eleves', 'sis-colloscope']) expect(v).not.toContain(absent);
  });

  it('qui fait l’appel a l’appel, et pas la simple consultation', () => {
    const v = visite({ absences: { consulter: 'lecture', appeler: 'ecriture' } });
    expect(v).toContain('sis-appel');
    expect(v).not.toContain('sis-absences');
  });

  it('au téléphone, pas de visite du SIS : la barre y est un tiroir', () => {
    expect(visite(eleveReel, true).filter((i) => i.startsWith('sis-'))).toEqual([]);
  });
});

describe('la visite du LMS', () => {
  const visite = (lms: object, telephone = false) =>
    getTourSteps({ isDemoMode: false, supportsCalendar: true, supportsWebDAV: true, ecrans: { lms } as never, telephone })
      .map((s) => s.id)
      .filter((i) => i.startsWith('lms-'));

  it('l’élève : ses matières et le fil', () => {
    expect(visite({ consulter: 'lecture' })).toEqual(['lms-rail', 'lms-barre-eleve', 'lms-fil']);
  });

  it('le professeur : ses cours, le fil, Publier, les activités', () => {
    expect(visite({ consulter: 'lecture', publier: 'ecriture' })).toEqual(['lms-rail', 'lms-barre-prof', 'lms-fil', 'lms-publier', 'lms-activites']);
  });

  it('la direction : toutes les classes, les activités, l’administration', () => {
    expect(visite({ consulter: 'lecture', consulter_tout: 'lecture', administrer: 'ecriture' })).toEqual([
      'lms-rail', 'lms-barre-direction', 'lms-fil', 'lms-activites', 'lms-administration'
    ]);
  });

  it('au téléphone : aucune étape du LMS', () => {
    expect(visite({ consulter: 'lecture', publier: 'ecriture' }, true)).toEqual([]);
  });
});

import { surLaPage } from '@/components/tour/tour-overlay';

describe('la bulle attend sa page', () => {
  it('la page de l’étape, avec ou sans langue, et ses sous-pages', () => {
    expect(surLaPage('/sis/edt', '/fr/sis/edt')).toBe(true);
    expect(surLaPage('/sis/edt', '/sis/edt')).toBe(true);
    expect(surLaPage('/lms', '/fr/lms/cours/c1/m1')).toBe(true);
    expect(surLaPage(undefined, '/fr/mail')).toBe(true);
  });

  it('pas la page précédente', () => {
    expect(surLaPage('/sis/colloscope', '/fr/sis/edt')).toBe(false);
    expect(surLaPage('/sis', '/fr/mail/folder/inbox')).toBe(false);
    expect(surLaPage('/sis/edt', '/fr/sis/edt-bis')).toBe(false);
  });
});
