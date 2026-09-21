import { describe, it, expect } from 'vitest';
import { seancesARappeler, type SeanceARappeler } from '@/lib/sis/rappel-appel';
import { instantDeLHeureMurale } from '@/lib/sis/horloge';

// Le rappel d'appel (sous-chantier 0.04.2, lot 1). Pur : ni horloge de
// machine ni fuseau emprunté — les deux se passent en argument.

const FUSEAU = 'Africa/Casablanca';
const CADRE = { fuseau: FUSEAU, delaiMinutes: 30, fenetreHeures: 6 };

/** Une séance du 21 septembre 2026, à 08h00 heure murale du centre. */
const seance = (over: Partial<SeanceARappeler> = {}): SeanceARappeler => ({
  id: 's1',
  debut: '2026-09-21 08:00:00',
  appelLe: null,
  rappelAppelLe: null,
  destinataireId: 'prof',
  ...over
});

/**
 * L'instant qu'il est, `minutes` après le début de la séance ci-dessus.
 *
 * **Il se dérive du fuseau, il ne se code pas en dur.** Un décalage écrit à la
 * main dans une épreuve devient faux le jour où le pays change d'heure — et
 * le Maroc vient de le faire, le 20 septembre 2026 (décret 2.26.530, tzdata
 * 2026c) : UTC+01 est devenu UTC+00 du jour au lendemain.
 */
const apres = (minutes: number, fuseau = FUSEAU) =>
  new Date(instantDeLHeureMurale('2026-09-21 08:00:00', fuseau).getTime() + minutes * 60000);

describe('le rappel part une fois le délai passé', () => {
  it('à la demi-heure, il part', () => {
    const v = seancesARappeler([seance()], { ...CADRE, maintenant: apres(30) });

    expect(v.aRappeler.map((s) => s.id)).toEqual(['s1']);
    expect(v.ecartees).toEqual([]);
  });

  // Réclamer l'appel à la minute où la séance commence, c'est le réclamer
  // avant que les élèves soient assis.
  it('avant le délai, il ne part pas', () => {
    const v = seancesARappeler([seance()], { ...CADRE, maintenant: apres(29) });

    expect(v.aRappeler).toEqual([]);
    expect(v.ecartees).toEqual([{ id: 's1', motif: 'trop_tot' }]);
  });

  it('une séance à venir n’est pas rappelée', () => {
    const v = seancesARappeler([seance()], { ...CADRE, maintenant: apres(-60) });

    expect(v.ecartees).toEqual([{ id: 's1', motif: 'trop_tot' }]);
  });
});

describe('ce qui écarte une séance se nomme', () => {
  it('l’appel est fait : il n’y a rien à rappeler', () => {
    const v = seancesARappeler([seance({ appelLe: apres(10) })], { ...CADRE, maintenant: apres(40) });

    expect(v.ecartees).toEqual([{ id: 's1', motif: 'appel_fait' }]);
  });

  // Un rappel qui revient toutes les cinq minutes devient un bruit qu'on
  // filtre, et le jour où il compte, plus personne ne le lit.
  it('le rappel est déjà parti : il ne repart pas', () => {
    const v = seancesARappeler([seance({ rappelAppelLe: apres(30) })], {
      ...CADRE,
      maintenant: apres(35)
    });

    expect(v.aRappeler).toEqual([]);
    expect(v.ecartees).toEqual([{ id: 's1', motif: 'rappel_deja_parti' }]);
  });

  // Sans cette borne, la première exécution après une panne réveillerait d'un
  // coup toute l'année.
  it('hors fenêtre, un rappel n’a plus d’objet', () => {
    const v = seancesARappeler([seance()], { ...CADRE, maintenant: apres(7 * 60) });

    expect(v.ecartees).toEqual([{ id: 's1', motif: 'trop_ancienne' }]);
  });

  // Un mail envoyé au hasard est pire que pas de mail.
  it('sans destinataire, on n’envoie pas au hasard', () => {
    const v = seancesARappeler([seance({ destinataireId: null })], {
      ...CADRE,
      maintenant: apres(40)
    });

    expect(v.ecartees).toEqual([{ id: 's1', motif: 'sans_destinataire' }]);
  });

  // L'appel fait prime : il n'y a pas à dire d'une séance appelée qu'elle est
  // « trop tôt » pour un rappel dont elle n'a pas besoin.
  it('l’appel fait prime sur le délai', () => {
    const v = seancesARappeler([seance({ appelLe: apres(5) })], { ...CADRE, maintenant: apres(5) });

    expect(v.ecartees).toEqual([{ id: 's1', motif: 'appel_fait' }]);
  });
});

describe('le fuseau se passe, il ne s’emprunte pas', () => {
  // L'heure murale « 08h00 » est la même partout ; l'instant qu'elle désigne,
  // non. Au même instant, la séance de Berlin a commencé depuis plus
  // longtemps que celle de Rabat — c'est ce qui prouve que rien ici ne se
  // rabat sur l'horloge de la machine.
  it('la même heure murale sous deux fuseaux ne donne pas le même verdict', () => {
    // Quarante minutes après le début berlinois, donc bien avant le début
    // marocain : le délai est passé pour l'un et pas pour l'autre.
    const maintenant = apres(40, 'Europe/Berlin');

    expect(
      seancesARappeler([seance()], { ...CADRE, fuseau: 'Europe/Berlin', maintenant }).aRappeler
    ).toHaveLength(1);

    expect(seancesARappeler([seance()], { ...CADRE, maintenant })).toMatchObject({
      aRappeler: [],
      ecartees: [{ id: 's1', motif: 'trop_tot' }]
    });
  });
});

describe('plusieurs séances à la fois', () => {
  it('chacune est jugée pour elle-même', () => {
    const v = seancesARappeler(
      [
        seance({ id: 'a' }),
        seance({ id: 'b', appelLe: apres(10) }),
        seance({ id: 'c', debut: '2026-09-21 10:00:00' }),
        seance({ id: 'd', destinataireId: null })
      ],
      { ...CADRE, maintenant: apres(40) }
    );

    expect(v.aRappeler.map((s) => s.id)).toEqual(['a']);
    expect(v.ecartees).toEqual([
      { id: 'b', motif: 'appel_fait' },
      { id: 'c', motif: 'trop_tot' },
      { id: 'd', motif: 'sans_destinataire' }
    ]);
  });
});
