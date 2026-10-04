import { describe, expect, it } from 'vitest';
import { adresseInconnue } from '@/lib/lms/droits-nommes';

// 0.02.7, D1 : seules les personnes inscrites se nomment ; un groupe, une
// faute de frappe se refusent.
const base = (inscrites: string[]) => {
  const chaine: Record<string, unknown> = {};
  chaine.select = () => chaine;
  chaine.from = () => chaine;
  chaine.where = async () => inscrites.map((email) => ({ email }));
  return chaine as never;
};

describe('adresseInconnue', () => {
  it('toute personne inscrite se nomme, élève compris', async () => {
    expect(await adresseInconnue(base(['prof@mpstar.ma', 'eleve@mpstar.ma']), ['Prof@mpstar.ma', 'eleve@mpstar.ma'])).toBeNull();
  });
  it('une adresse de groupe ou une faute de frappe se refuse', async () => {
    expect(await adresseInconnue(base(['prof@mpstar.ma']), ['prof@mpstar.ma', 'profs@mpstar.ma'])).toBe('profs@mpstar.ma');
  });
  it('sans droits nommés, rien à vérifier', async () => {
    expect(await adresseInconnue(base([]), [])).toBeNull();
  });
});
