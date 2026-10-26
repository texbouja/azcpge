import { describe, it, expect } from 'vitest';
import { adresseVerrouillee, detailDeLaTrace, statutDeduit } from '@/lib/sis/correction';
import { natureDuStatut, pourNature, valeurFautive, type Definition } from '@/lib/sis/attributs';
import { accesA, peutEcrire } from '@/lib/sis/rbac';

// Les règles de la correction d'une fiche. Chacune protège d'une
// contradiction qu'on ne rattraperait pas après coup.

describe('le statut d’un élève se déduit de son inscription', () => {
  it('inscrire un candidat en fait un élève', () => {
    expect(statutDeduit('', 'candidat', true)).toBe('eleve');
  });

  it('créée avec une classe, une personne est élève, même demandée candidate (26 oct.)', () => {
    // La création envoyait « candidat » par défaut, et la fiche restait hors de l'écran Élèves.
    expect(statutDeduit('candidat', 'candidat', true)).toBe('eleve');
    expect(statutDeduit('candidat', 'candidat', false)).toBe('candidat');
  });

  it('retirer l’inscription d’un élève le rend candidat', () => {
    expect(statutDeduit('', 'eleve', false)).toBe('candidat');
  });

  it('ne se laisse pas contredire par ce qu’on lui envoie', () => {
    // Le cœur de la règle : on ne peut pas fabriquer un candidat qui porte une
    // classe, ni un élève qui n'en a pas.
    expect(statutDeduit('candidat', 'candidat', true)).toBe('eleve');
    expect(statutDeduit('eleve', 'eleve', false)).toBe('candidat');
  });

  it('un membre de l’administration ou de la direction le reste, sans classe', () => {
    expect(statutDeduit('administration', 'candidat', false)).toBe('administration');
    expect(statutDeduit('', 'administration', false)).toBe('administration');
    expect(statutDeduit('', 'direction', false)).toBe('direction');
  });

  it('laisse la main à ce qui ne se déduit pas', () => {
    // Un enseignant ne devient pas élève parce qu'on lui pose une classe —
    // il en a, il y enseigne.
    expect(statutDeduit('', 'enseignant', true)).toBe('enseignant');
    expect(statutDeduit('', 'ancien', false)).toBe('ancien');
    expect(statutDeduit('enseignant', 'candidat', false)).toBe('enseignant');
  });
});

describe('la trace est le seul souvenir de la classe d’avant', () => {
  it('nomme l’ancienne et la nouvelle', () => {
    expect(detailDeLaTrace('MPSI2', 'MPSI1')).toBe('classe MPSI2 → MPSI1');
  });

  it('dit l’entrée en classe quand il n’y avait rien avant', () => {
    expect(detailDeLaTrace(null, 'MP1')).toBe('inscrite en MP1');
  });

  it('ne prétend pas à un changement quand la classe ne bouge pas', () => {
    expect(detailDeLaTrace('MP1', 'MP1')).toBe('fiche corrigée');
    expect(detailDeLaTrace(null, null)).toBe('fiche corrigée');
  });
});

describe('l’adresse du centre se verrouille dès qu’un compte existe', () => {
  it('refuse le changement quand le compte est là', () => {
    expect(adresseVerrouillee('a.b@mpstar.ma', 'c.d@mpstar.ma', 'present')).toBe(true);
  });

  it('laisse changer tant qu’aucun compte n’existe', () => {
    expect(adresseVerrouillee('a.b@mpstar.ma', 'c.d@mpstar.ma', 'absent')).toBe(false);
  });

  it('ne verrouille pas ce qui ne change pas', () => {
    expect(adresseVerrouillee('a.b@mpstar.ma', 'a.b@mpstar.ma', 'present')).toBe(false);
  });

  it('refuse plutôt que de parier quand l’annuaire n’a pas répondu', () => {
    // Un annuaire injoignable ne vaut pas un annuaire vide : dans le doute, on
    // ne casse pas le lien entre une fiche et son compte.
    expect(adresseVerrouillee('a.b@mpstar.ma', 'c.d@mpstar.ma', 'inconnu')).toBe(true);
  });
});

describe('un champ ne s’applique qu’à qui il concerne', () => {
  const champs: Definition[] = [
    { id: 'telephone', libelle: 'Téléphone', type: 'texte', portee: 'tous' },
    { id: 'moyenne_bac', libelle: 'Moyenne du bac', type: 'nombre', portee: 'eleve' },
    { id: 'date_naissance', libelle: 'Date de naissance', type: 'date', portee: 'eleve' },
  ];

  it('un enseignant a un téléphone, pas une moyenne du bac', () => {
    expect(pourNature(champs, 'enseignant').map((d) => d.id)).toEqual(['telephone']);
  });

  it('un élève a tout ce qui le concerne', () => {
    expect(pourNature(champs, 'eleve').map((d) => d.id)).toEqual(['telephone', 'moyenne_bac', 'date_naissance']);
  });

  it('un candidat voit les mêmes champs qu’un élève — il en est un qui attend', () => {
    expect(natureDuStatut('candidat')).toBe('eleve');
    expect(natureDuStatut('ancien')).toBe('eleve');
    expect(natureDuStatut('enseignant')).toBe('enseignant');
  });

  it('qui administre ne suit pas de scolarité', () => {
    // Elle retombait sur « élève » faute d'être nommée, et se voyait proposer
    // une moyenne du bac. Une nature qui manque ne rend pas la liste vide :
    // elle la rend fausse.
    expect(natureDuStatut('administration')).toBe('administration');
    expect(pourNature(champs, 'administration').map((d) => d.id)).toEqual(['telephone']);
  });

  it('l’administration voit exactement ce que voit un professeur', () => {
    expect(pourNature(champs, 'administration')).toEqual(pourNature(champs, 'enseignant'));
  });
});

describe('une valeur tient dans le type déclaré, ou elle est refusée', () => {
  const nombre: Definition = { id: 'moyenne_bac', libelle: '', type: 'nombre', portee: 'eleve' };
  const date: Definition = { id: 'date_naissance', libelle: '', type: 'date', portee: 'eleve' };
  const texte: Definition = { id: 'telephone', libelle: '', type: 'texte', portee: 'tous' };

  it('une moyenne s’écrit avec un point ou une virgule', () => {
    expect(valeurFautive(nombre, '15.75')).toBe(false);
    expect(valeurFautive(nombre, '15,75')).toBe(false);
    expect(valeurFautive(nombre, 'très bien')).toBe(true);
  });

  it('une date de naissance n’est pas un instant : ni heure, ni fuseau', () => {
    expect(valeurFautive(date, '2006-04-17')).toBe(false);
    expect(valeurFautive(date, '2006-04-17T00:00:00Z')).toBe(true);
    expect(valeurFautive(date, '17/04/2006')).toBe(true);
  });

  it('un téléphone se stocke tel qu’il s’écrit', () => {
    expect(valeurFautive(texte, '06 12 34 56 78')).toBe(false);
    expect(valeurFautive(texte, '+212 6 12 34 56 78')).toBe(false);
  });
});

describe('le droit d’écrire est celui de l’action d’écriture', () => {
  // La plainte d'origine du chantier : « l'écran des inscriptions sous
  // superStaff est en lecture seule ». La route acceptait pourtant ses
  // écritures — c'est l'écran qui se trompait de question.
  const ecrans = {
    inscriptions: { consulter: 'lecture' as const, ecrire: 'ecriture' as const },
    fiche: { consulter: 'lecture' as const },
  };

  it('un superStaff écrit, bien que sa consultation ne soit qu’en lecture', () => {
    expect(peutEcrire(ecrans, 'inscriptions', 'ecrire')).toBe(true);
    // Le piège : c'est cette valeur-là que l'écran lisait.
    expect(accesA(ecrans, 'inscriptions', 'consulter')).toBe('lecture');
  });

  it('un staff, qui n’a pas l’action, n’écrit pas', () => {
    expect(peutEcrire({ inscriptions: { consulter: 'lecture' } }, 'inscriptions', 'ecrire')).toBe(false);
  });
});
