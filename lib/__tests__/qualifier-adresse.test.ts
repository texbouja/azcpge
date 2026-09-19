import { describe, it, expect } from 'vitest';
import { qualifierAdresse } from '@/lib/auth/qualifier-adresse';

// Le nom de connexion du centre est l'adresse qualifiée. Le seul raccourci
// toléré est la partie locale, et il est posé par le socle parce que Stalwart
// refuse `nom.prenom` tout court (401, constaté sur l'instance).

describe('qualifier une saisie de connexion', () => {
  it('complète la partie locale du domaine du centre', () => {
    expect(qualifierAdresse('boujaida.sadik', 'mpstar.ma')).toBe('boujaida.sadik@mpstar.ma');
  });

  it('ne touche pas une adresse déjà qualifiée', () => {
    expect(qualifierAdresse('boujaida.sadik@mpstar.ma', 'mpstar.ma')).toBe('boujaida.sadik@mpstar.ma');
    // Une adresse d'un autre domaine reste telle quelle : c'est au serveur de
    // la refuser, pas au formulaire de la réécrire.
    expect(qualifierAdresse('quelquun@ailleurs.fr', 'mpstar.ma')).toBe('quelquun@ailleurs.fr');
  });

  it('laisse passer la forme d’usurpation de Stalwart', () => {
    // `cible%maitre` porte son propre `@` une fois qualifié ; la règle du `@`
    // suffit à ne pas la casser.
    expect(qualifierAdresse('eleve%admin@mpstar.ma', 'mpstar.ma')).toBe('eleve%admin@mpstar.ma');
  });

  it('ne devine rien sans domaine configuré', () => {
    // Inventer un domaine ferait échouer la connexion avec un message qui
    // parlerait d'autre chose.
    expect(qualifierAdresse('boujaida.sadik', '')).toBe('boujaida.sadik');
  });

  it('tolère un domaine écrit avec l’arobase ou en capitales', () => {
    expect(qualifierAdresse('boujaida.sadik', '@MpStar.ma')).toBe('boujaida.sadik@mpstar.ma');
  });

  it('ne fabrique rien à partir du vide', () => {
    expect(qualifierAdresse('  ', 'mpstar.ma')).toBe('');
  });
});
