import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { champsDuModele, cleDuLibelle, dateEnLettres, deriverLeModele, remplirLaPartie } from '@/lib/sis/recommandations-derive';

const valeurs = {
  eleve: 'Sami ADIB',
  enseignant: 'Karim BOUJAIDA',
  date: '12 décembre 2026',
  etablissement: 'MPSTAR'
};

const corps = (paragraphes: string) =>
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphes}</w:body></w:document>`;

const texteDe = (xml: string) => [...xml.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('');

describe('les libellés', () => {
  it('reconnaît ceux des modèles du centre, sans casse ni accents, apostrophe droite ou courbe', () => {
    expect(cleDuLibelle('Prénom NOM élève')).toBe('eleve');
    expect(cleDuLibelle('prenom  nom ELEVE')).toBe('eleve');
    expect(cleDuLibelle('Nom de l’établissement')).toBe('etablissement');
    expect(cleDuLibelle("Nom de l'etablissement")).toBe('etablissement');
    expect(cleDuLibelle('Prénom NOM professeur')).toBe('enseignant');
    expect(cleDuLibelle('date')).toBe('date');
    expect(cleDuLibelle('Signature')).toBeNull();
  });

  it('écrit la date en toutes lettres, le premier du mois compris', () => {
    expect(dateEnLettres('2026-12-12')).toBe('12 décembre 2026');
    expect(dateEnLettres('2027-02-01')).toBe('1er février 2027');
  });
});

describe('remplirLaPartie', () => {
  it('remplit un champ d’un seul tenant et garde la mise en forme du run', () => {
    const xml = corps('<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>[Prénom NOM professeur]</w:t></w:r><w:r><w:br/><w:t>Professeur de mathématiques</w:t></w:r></w:p>');
    const r = remplirLaPartie(xml, valeurs);
    expect(r.remplis).toBe(1);
    expect(r.xml).toContain('<w:rPr><w:b/></w:rPr><w:t xml:space="preserve">Karim BOUJAIDA</w:t>');
    expect(texteDe(r.xml)).toBe('Karim BOUJAIDAProfesseur de mathématiques');
  });

  it('remplit un champ que Word a coupé en trois runs', () => {
    const xml = corps(
      '<w:p><w:r><w:t xml:space="preserve">la candidature de [Prénom </w:t></w:r><w:r><w:rPr><w:i/></w:rPr><w:t>NOM</w:t></w:r><w:r><w:t xml:space="preserve"> élève] à la Sélection</w:t></w:r></w:p>'
    );
    const r = remplirLaPartie(xml, valeurs);
    expect(r.remplis).toBe(1);
    expect(texteDe(r.xml)).toBe('la candidature de Sami ADIB à la Sélection');
  });

  it('remplit plusieurs champs d’un paragraphe, et laisse un champ inconnu visible', () => {
    const xml = corps('<w:p><w:r><w:t>Rabat, le [date] — [Prénom NOM élève], [Signature] &amp; [Prénom NOM élève]</w:t></w:r></w:p>');
    const r = remplirLaPartie(xml, valeurs);
    expect(r.remplis).toBe(3);
    expect(texteDe(r.xml)).toBe('Rabat, le 12 décembre 2026 — Sami ADIB, [Signature] &amp; Sami ADIB');
  });

  it('laisse visible un champ connu sans valeur', () => {
    const xml = corps('<w:p><w:r><w:t>[Nom de l’établissement]</w:t></w:r></w:p>');
    const r = remplirLaPartie(xml, { eleve: 'Sami ADIB' });
    expect(r.remplis).toBe(0);
    expect(r.xml).toBe(xml);
  });

  it('échappe la valeur', () => {
    const r = remplirLaPartie(corps('<w:p><w:r><w:t>[Classe]</w:t></w:r></w:p>'), { classe: 'MP* <A&B>' });
    expect(texteDe(r.xml)).toBe('MP* &lt;A&amp;B&gt;');
  });
});

describe('deriverLeModele', () => {
  it('remplit le corps et le pied de page, et laisse le reste du paquet intact', async () => {
    const zip = new JSZip();
    zip.file('[Content_Types].xml', '<Types/>');
    zip.file('word/document.xml', corps('<w:p><w:r><w:t>Objet : soutien à [Prénom NOM élève]</w:t></w:r></w:p>'));
    zip.file('word/footer1.xml', corps('<w:p><w:r><w:t>[Nom de l’établissement]</w:t></w:r></w:p>'));
    zip.file('word/styles.xml', '<w:styles>[Prénom NOM élève]</w:styles>');
    const modele = await zip.generateAsync({ type: 'uint8array' });

    expect(await champsDuModele(modele)).toEqual({ connus: ['eleve', 'etablissement'], inconnus: [] });

    const { docx, remplis } = await deriverLeModele(modele, valeurs);
    expect(remplis).toBe(2);
    const relu = await JSZip.loadAsync(docx);
    expect(texteDe(await relu.file('word/document.xml')!.async('string'))).toBe('Objet : soutien à Sami ADIB');
    expect(texteDe(await relu.file('word/footer1.xml')!.async('string'))).toBe('MPSTAR');
    expect(await relu.file('word/styles.xml')!.async('string')).toBe('<w:styles>[Prénom NOM élève]</w:styles>');
    expect(await relu.file('[Content_Types].xml')!.async('string')).toBe('<Types/>');
  });
});
