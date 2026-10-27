import { describe, expect, it } from 'vitest';
import { COLONNES_DU_COLLOSCOPE, EXEMPLE_DU_COLLOSCOPE, colleurEcrit, horaireLu, jourLu, lireColloscope, matiereLue } from '@/lib/import/colloscope';

// La forme du colloscope 2026-2027, sans une donnée nominative du centre.
const ENTETE = ['7-sept.', '14-sept.', '21-sept.', 'Matière', 'Nom Colleur', 'Jour', 'Classe', 'Horaire', 'Salle',
  'Matière', 'Nom Colleur', 'Jour', 'Classe', 'Horaire', 'Salle', 'Matière', 'Nom Colleur', 'Jour', 'Classe', 'Horaire', 'Salle'];
const FEUILLE: unknown[][] = [
  ['CLASSES PRÉPARATOIRES'],
  ['COLLOSCOPE MP'],
  [],
  ENTETE,
  ['G1', 'G2', 'G3', 'Mathématiques', 'M. DUPONT', 'Lundi', 'MP1', '12h00', 'Salle 1', 'Français', 'MME DURAND', 'Jeudi', 'MP1', '13h00', 'A DEF'],
  ['g2', 'G3', 'G1', 'Physique', 'M.MARTIN', 'A DEF', 'MP1', 'A DEF', 'A DEF', 'Anglais', 'A DEF', 'A DEF', 'MP1', 'A DEF', 'A DEF', 'Chimie', 'M, BERNARD', 'Mercredi', 'MP1', '18h00', null],
  [null, null, null, 'MP 1'],
  ['G3', 'G1', 'G2', 'Mathématiques', 'M. DUPONT', 'Mardi', 'MP1', '12h00', 'Salle 2', 'Traduction et Culture Arabe', 'MME. PETIT', 'Vendredi', 'MP1', '12h00', 'A DEF']
];

describe('lire un colloscope', () => {
  const lu = lireColloscope('MP 1', FEUILLE);

  it('trouve l’en-tête sous les titres, et les colonnes de rotation avant « Matière »', () => {
    expect(lu.erreur).toBeNull();
    expect(lu.colonnes).toBe(3);
  });

  it('ne garde que les lignes qui commencent par des groupes, conformés', () => {
    expect(lu.lignes.map((l) => l.rotation)).toEqual([['G1', 'G2', 'G3'], ['G2', 'G3', 'G1'], ['G3', 'G1', 'G2']]);
    expect(lu.lignes[2]).toMatchObject({ rang: 3, source: 'MP 1 · ligne 8' });
  });

  it('lit deux ou trois créneaux par ligne, A DEF compris', () => {
    expect(lu.lignes.map((l) => l.creneaux.length)).toEqual([2, 3, 2]);
    expect(lu.lignes[1].creneaux[0]).toEqual({ position: 1, matiere: 'Physique', colleur: 'M.MARTIN', jour: null, classe: 'MP1', horaire: null, salle: null });
    expect(lu.lignes[1].creneaux[1].colleur).toBeNull();
    expect(lu.lignes[1].creneaux[2]).toMatchObject({ position: 3, matiere: 'Chimie', horaire: '18h00', salle: null });
  });

  it('dit pourquoi une feuille ne se lit pas', () => {
    expect(lireColloscope('X', [['a', 'b']]).erreur).toBe('sans_entete');
    expect(lireColloscope('X', [['Matière', 'Jour']]).erreur).toBe('sans_rotation');
    expect(lireColloscope('X', [['S1', 'Matière'], ['pas un groupe', 'Maths']]).erreur).toBe('sans_ligne');
  });
});

describe('les cellules', () => {
  it('un colleur se retient sans civilité', () => {
    expect(colleurEcrit('M. TAIBI')).toBe('TAIBI');
    expect(colleurEcrit('M.HRITINE')).toBe('HRITINE');
    expect(colleurEcrit('MME KHADIRI')).toBe('KHADIRI');
    expect(colleurEcrit('MME. EL HOSAINY')).toBe('EL HOSAINY');
    expect(colleurEcrit('M, KANTARA')).toBe('KANTARA');
    expect(colleurEcrit('M. AIT EL CAID')).toBe('AIT EL CAID');
    // Un nom qui commence par M sans civilité reste entier.
    expect(colleurEcrit('MARTIN')).toBe('MARTIN');
  });

  it('le jour, l’horaire, la matière', () => {
    expect(jourLu('Mercredi')).toBe(3);
    expect(jourLu(null)).toBeNull();
    expect(jourLu('Jeudy')).toBe(0);
    expect(horaireLu('12h00')).toBe('12:00');
    expect(horaireLu('8h')).toBe('08:00');
    expect(horaireLu('12h-13h')).toBe('12:00');
    expect(horaireLu('midi')).toBe('');
    expect(matiereLue('Traduction et Culture Arabe')).toBe('culture_arabe_et_traduction');
    expect(matiereLue('TRAD& Culture')).toBe('culture_arabe_et_traduction');
    // Les intitulés d'ECS (27 oct.) : des noms de matières, sans filière.
    expect(matiereLue('HISTOIRE-GÉOGRAPHIE GÉOPOLITIQUE')).toBe('histoire_geographie_et_geopolitique');
    expect(matiereLue('Culture générale')).toBe('culture_generale');
    expect(matiereLue('ARABE')).toBe('culture_arabe_et_traduction');
    expect(matiereLue('Chimie')).toBe('chimie');
    expect(matiereLue('Histoire')).toBeNull();
  });
});

describe('vérifier un colloscope', async () => {
  const { verifierColloscope, rapprocherColleur, distance } = await import('@/lib/import/colloscope-verification');
  const ctx = {
    classes: new Map([['mp1', { id: 'c-mp1', nom: 'MP1', annee: '2026-2027' }], ['mpsi2', { id: 'c-mpsi2', nom: 'MPSI2', annee: '2026-2027' }]]),
    groupes: new Map([['c-mp1', new Set(['G1', 'G2', 'G3'])]]),
    colleurs: [
      { id: 'p-dupont', nom: 'DUPONT', prenom: 'Jean' },
      { id: 'p-durand', nom: 'DURAND', prenom: 'Anne' },
      { id: 'p-martinez', nom: 'MARTINEZ', prenom: 'Luc' },
      { id: 'p-bernard', nom: 'BERNARD', prenom: 'Paul' },
      { id: 'p-petit', nom: 'PETIT', prenom: 'Léa' }
    ],
    memoire: new Map<string, string>()
  };
  const lu = lireColloscope('MP 1', FEUILLE);

  it('rapproche le colleur : exact, proche, ou à choisir', () => {
    expect(rapprocherColleur('DUPONT', ctx, {})).toMatchObject({ personne: { id: 'p-dupont', nom: 'DUPONT Jean' }, comment: 'exact' });
    expect(rapprocherColleur('MARTIN', ctx, {})).toMatchObject({ personne: { id: 'p-martinez' }, comment: 'proche' });
    expect(rapprocherColleur('INCONNU', ctx, {})).toEqual({ ecrit: 'INCONNU', personne: null, comment: null });
    expect(rapprocherColleur('MARTIN', ctx, { colleurs: { MARTIN: 'p-bernard' } })).toMatchObject({ personne: { id: 'p-bernard' }, comment: 'choix' });
    expect(rapprocherColleur('MARTIN', { ...ctx, memoire: new Map([['MARTIN', 'p-petit']]) }, {})).toMatchObject({ comment: 'memoire' });
    expect(distance('HMAIRO', 'HMAIROU')).toBe(1);
  });

  it('une feuille prête : classe de la colonne Classe, groupes portés, créneaux lisibles', () => {
    const v = verifierColloscope([lu], ctx);
    expect(v.feuilles[0]).toMatchObject({ classe: { id: 'c-mp1' }, colonnes: 3, lignes: 3, creneaux: 7, fautes: [], pret: true });
    expect(v.colleurs.map((c) => c.ecrit)).toEqual(['BERNARD', 'DUPONT', 'DURAND', 'MARTIN', 'PETIT']);
  });

  it('un groupe sans élève, un colleur introuvable : la feuille attend', () => {
    const v = verifierColloscope([lu], { ...ctx, groupes: new Map([['c-mp1', new Set(['G1', 'G2'])]]), colleurs: ctx.colleurs.filter((p) => p.id !== 'p-petit') });
    expect(v.feuilles[0].pret).toBe(false);
    expect(v.feuilles[0].fautes.map((f) => `${f.champ}:${f.motif}:${f.valeur}`)).toEqual(
      expect.arrayContaining(['groupe:groupe_sans_eleve:G3', 'colleur:colleur_a_choisir:PETIT'])
    );
  });

  it('sans colonne Classe, la classe vient du nom de la feuille ; sinon elle se choisit', () => {
    const sansClasse = { ...lu, feuille: 'MPSI 2', lignes: lu.lignes.map((l) => ({ ...l, creneaux: l.creneaux.map((c) => ({ ...c, classe: null })) })) };
    expect(verifierColloscope([sansClasse], ctx).feuilles[0].classe?.id).toBe('c-mpsi2');
    const inconnue = { ...sansClasse, feuille: 'MP étoile' };
    expect(verifierColloscope([inconnue], ctx).feuilles[0].fautes[0]).toMatchObject({ motif: 'classe_a_choisir' });
    expect(verifierColloscope([inconnue], ctx, { classes: { 'MP étoile': 'c-mp1' } }).feuilles[0].classe?.id).toBe('c-mp1');
  });
});

describe('le fichier, dit avant de le demander (0.22.3)', () => {
  it('l’exemple montré se lit sans faute', () => {
    const lue = lireColloscope('MP1', [['Colloscope MP1'], ...EXEMPLE_DU_COLLOSCOPE]);
    expect(lue.erreur).toBeNull();
    expect(lue.colonnes).toBe(3);
    expect(lue.lignes.map((l) => l.rotation)).toEqual([
      ['G1', 'G2', 'G3'],
      ['G2', 'G3', 'G1']
    ]);
    for (const c of lue.lignes.flatMap((l) => l.creneaux)) {
      expect(matiereLue(c.matiere)).not.toBeNull();
      expect(jourLu(c.jour)).not.toBe(0);
      expect(horaireLu(c.horaire)).not.toBe('');
    }
    expect(lue.lignes[0].creneaux[1].salle).toBeNull();
  });

  it('chaque en-tête et chaque autre nom dit se lit', () => {
    const decrites = COLONNES_DU_COLLOSCOPE.filter((c) => c.entete !== 'S1 … Sn' && c.entete !== 'Matière');
    for (const nom of decrites.flatMap((c) => [c.entete, ...(c.alias ?? [])])) {
      const lue = lireColloscope('MP1', [
        ['S1', 'Matière', nom],
        ['G1', 'Maths', 'Lundi']
      ]);
      const [creneau] = lue.lignes[0].creneaux;
      expect(Object.values(creneau).filter((v) => v === 'Lundi'), nom).toHaveLength(1);
    }
  });

  it('chaque matière dite est une matière du centre', () => {
    const matiere = COLONNES_DU_COLLOSCOPE.find((c) => c.entete === 'Matière')!;
    for (const m of matiere.valeurs!.split(', ')) expect(matiereLue(m), m).not.toBeNull();
  });

  it('les colonnes obligatoires sont les semaines et la matière', () => {
    expect(COLONNES_DU_COLLOSCOPE.filter((c) => c.obligatoire).map((c) => c.entete)).toEqual(['S1 … Sn', 'Matière']);
  });
});
