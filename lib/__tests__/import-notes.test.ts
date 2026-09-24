import { describe, expect, it } from 'vitest';
import { extraire, lireCsv, trouverEntete } from '@/lib/import/lecture';
import { IMPORT_NOTES } from '@/lib/import/declarations';
import { cartesDeLaBase, correcteurDe, porterLeFichier, verifierLesNotes, type ContexteNotes } from '@/lib/import/notes';

const ctx: ContexteNotes = {
  eleves: [
    { personneId: 'e1', code: 'INS-1', nom: 'EL AMRANI', prenom: 'Ali', classe: 'MP1' },
    { personneId: 'e2', code: 'INS-2', nom: 'BENNANI', prenom: 'Sara', classe: 'MP2' },
    { personneId: 'e3', code: '', nom: 'CHAOUI', prenom: 'Omar', classe: 'MP2' }
  ],
  enBase: new Map([['e2', { valeur: '14.50', absent: false, correcteurId: 'p1' }]]),
  correcteurs: [{ personneId: 'p1', nom: 'KHALES', prenom: 'Rachid', email: 'khales.rachid@mpstar.ma' }]
};

const fichier = (csv: string) => {
  const l = lireCsv(csv);
  const e = trouverEntete(l, IMPORT_NOTES.champs);
  if (!e.ok) throw new Error(`manque ${e.manquants}`);
  return extraire(l, e, IMPORT_NOTES.champs, '');
};

describe('notes — les cartes de la base', () => {
  it('une carte par élève de l’épreuve, la note et le correcteur en base', () => {
    const c = cartesDeLaBase(ctx);
    expect(c.map((x) => x.id)).toEqual(['e1', 'e2', 'e3']);
    expect(c[1].valeurs).toMatchObject({ id: 'INS-2', note: '14.5', correcteur: 'Rachid KHALES' });
  });
});

describe('notes — le fichier porté sur les cartes', () => {
  it('retrouve l’élève par le code, sinon par le nom et le prénom, et ne remplit que le non-vide', () => {
    const { cartes } = porterLeFichier(cartesDeLaBase(ctx), fichier('ID,NOM,PRÉNOM,NOTE,CORRECTEUR\nINS-1,,,12,khales rachid\n,chaoui,omar,abs,\nINS-2,,,,'), ctx);
    const par = new Map(cartes.map((c) => [c.id, c.valeurs]));
    expect(par.get('e1')).toMatchObject({ note: '12', correcteur: 'khales rachid' });
    expect(par.get('e3')).toMatchObject({ note: 'abs' });
    expect(par.get('e2')).toMatchObject({ note: '14.5' });
  });

  it('une ligne hors de l’épreuve devient une carte en erreur ; un élève deux fois est signalé', () => {
    const { cartes, erreurs } = porterLeFichier(cartesDeLaBase(ctx), fichier('ID,NOM,PRÉNOM,NOTE\nINS-9,X,Y,10\nINS-1,,,8\nINS-1,,,9'), ctx);
    expect(cartes[0].id).toMatch(/^fichier:/);
    expect(erreurs.get(cartes[0].id)).toEqual({ nom: 'hors_epreuve' });
    expect(erreurs.get('e1')).toEqual({ nom: 'doublon_dans_le_fichier' });
  });

  it('s’arrête si la colonne NOTE manque', () => {
    expect(trouverEntete(lireCsv('ID,NOM\nINS-1,A'), IMPORT_NOTES.champs)).toEqual({ ok: false, manquants: ['NOTE'] });
  });
});

describe('notes — la vérification', () => {
  it('distingue la note nouvelle, la mise à jour et l’inchangée', () => {
    const cartes = cartesDeLaBase(ctx);
    cartes[0].valeurs.note = '12';
    cartes[1].valeurs.note = '15';
    const v = verifierLesNotes(cartes, ctx, 20);
    expect(v.map((x) => x.nature)).toEqual(['nouvelle', 'maj', 'inchangee']);
    expect(v[0].ecriture).toEqual({ valeur: '12', absent: false, correcteurId: null });
  });

  it('une cellule vide n’efface pas une note en base', () => {
    const cartes = cartesDeLaBase(ctx);
    cartes[1].valeurs.note = '';
    expect(verifierLesNotes(cartes, ctx, 20)[1]).toMatchObject({ nature: 'inchangee', ecriture: null });
  });

  it('refuse une note hors barème ou illisible, et un correcteur hors liste', () => {
    const cartes = cartesDeLaBase(ctx);
    cartes[0].valeurs.note = '21';
    cartes[2].valeurs.note = 'douze';
    cartes[1].valeurs.correcteur = 'Quelqu’un';
    const v = verifierLesNotes(cartes, ctx, 20);
    expect(v[0].erreurs).toEqual({ note: 'note_hors_bareme' });
    expect(v[2].erreurs).toEqual({ note: 'note_invalide' });
    expect(v[1].erreurs).toEqual({ correcteur: 'correcteur_hors_liste' });
  });

  it('abs pose une absence, et la virgule vaut le point', () => {
    const cartes = cartesDeLaBase(ctx);
    cartes[0].valeurs.note = 'ABS';
    cartes[2].valeurs.note = '9,5';
    const v = verifierLesNotes(cartes, ctx, 20);
    expect(v[0].ecriture).toEqual({ valeur: null, absent: true, correcteurId: null });
    expect(v[2].ecriture).toMatchObject({ valeur: '9.5' });
  });

  it('reconnaît un correcteur par son nom dans un ordre ou l’autre, ou son adresse', () => {
    expect(correcteurDe('KHALES Rachid', ctx.correcteurs)?.personneId).toBe('p1');
    expect(correcteurDe('khales.rachid', ctx.correcteurs)?.personneId).toBe('p1');
    expect(correcteurDe('Autre', ctx.correcteurs)).toBeNull();
  });
});
