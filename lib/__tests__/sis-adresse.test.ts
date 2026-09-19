import { describe, it, expect } from 'vitest';
import { adresseProposee, domaineDe } from '@/lib/sis/adresse';

// L'adresse du centre est l'identité d'une personne et la clé de liaison avec
// son compte. Sa forme n'est pas un détail de présentation : elle doit
// reproduire celle des ~245 comptes hérités, sans quoi la reprise ne relie
// plus personne.

describe('adresse du centre', () => {
  it('se forme nom.prenom, comme les comptes hérités', () => {
    // `boujaida.sadik`, `elhaddad.rim` — le nom d'abord.
    expect(adresseProposee('Sadik', 'Boujaida', 'mpstar.ma')).toBe('boujaida.sadik@mpstar.ma');
  });

  it('retire les accents plutôt que de les laisser passer', () => {
    // Une partie locale accentuée existe en théorie ; l'annuaire du centre n'en
    // porte aucune, et en introduire une casserait la liaison en silence.
    expect(adresseProposee('Zoé', 'Lefèvre', 'mpstar.ma')).toBe('lefevre.zoe@mpstar.ma');
  });

  it('supprime espaces et ponctuation, sans les remplacer', () => {
    // Vérifié sur les 229 adresses réelles du centre : la suppression les
    // reproduit toutes, le tiret n'en reproduit que 165. Les prénoms composés
    // et les noms en deux mots sont la moitié du centre.
    expect(adresseProposee('Mohamed taha', 'BANGRI', 'mpstar.ma')).toBe('bangri.mohamedtaha@mpstar.ma');
    expect(adresseProposee('Anass', 'EL AMRANI', 'mpstar.ma')).toBe('elamrani.anass@mpstar.ma');
    expect(adresseProposee('Jean Pierre', "D'Arc", 'mpstar.ma')).toBe('darc.jeanpierre@mpstar.ma');
  });

  it('ne propose rien quand un nom manque', () => {
    // Mieux vaut un champ vide qu'une adresse inventée à moitié.
    expect(adresseProposee('', 'Boujaida', 'mpstar.ma')).toBe('');
    expect(adresseProposee('Sadik', '', 'mpstar.ma')).toBe('');
  });

  it('constate le domaine sur l’adresse de qui inscrit', () => {
    // Le domaine est une propriété du centre, jamais une constante du code.
    expect(domaineDe('SisAdmin@MpStar.ma')).toBe('mpstar.ma');
    expect(domaineDe('pas-une-adresse')).toBeNull();
    expect(domaineDe('sans@domaine')).toBeNull();
  });
});
