import { describe, expect, it } from 'vitest';
import { avisDu, lireLeTexte, LONGUEUR_MAXIMALE, peutCorriger, peutMasquer, texteMontre, type MessageDeFil } from '@/lib/fils/regles';

const m = (id: string, auteur: string, minute: number, masque = false): MessageDeFil => ({
  id,
  auteur,
  texte: `texte ${id}`,
  ecritLe: new Date(Date.UTC(2026, 8, 30, 10, minute)),
  corrigeLe: null,
  masqueLe: masque ? new Date() : null
});

describe('le texte d’un message', () => {
  it('se garde tel qu’écrit, blancs de bord élagués', () => {
    expect(lireLeTexte('  $x^2$ **gras**\r\n')).toEqual({ texte: '$x^2$ **gras**' });
  });
  it('refuse le vide et le trop long', () => {
    expect(lireLeTexte('   ')).toEqual({ raison: 'texte_vide' });
    expect(lireLeTexte(42)).toEqual({ raison: 'texte_vide' });
    expect(lireLeTexte('a'.repeat(LONGUEUR_MAXIMALE + 1))).toEqual({ raison: 'texte_trop_long' });
    expect(lireLeTexte('a'.repeat(LONGUEUR_MAXIMALE))).toHaveProperty('texte');
  });
});

describe('la correction', () => {
  const a = m('a', 'eleve@', 0);
  it('est à l’auteur, tant que personne n’a écrit après lui', () => {
    expect(peutCorriger(a, [a], 'eleve@')).toBe(true);
    expect(peutCorriger(a, [a], 'prof@')).toBe(false);
    expect(peutCorriger(a, [a, m('b', 'prof@', 5)], 'eleve@')).toBe(false);
  });
  it('survit à un second message du même auteur', () => {
    expect(peutCorriger(a, [a, m('b', 'eleve@', 5)], 'eleve@')).toBe(true);
  });
  it('se ferme sur un message masqué', () => {
    const masque = m('a', 'eleve@', 0, true);
    expect(peutCorriger(masque, [masque], 'eleve@')).toBe(false);
  });
});

describe('le masquage', () => {
  it('est à l’auteur et à qui modère, une fois', () => {
    const a = m('a', 'eleve@', 0);
    expect(peutMasquer(a, 'eleve@', false)).toBe(true);
    expect(peutMasquer(a, 'prof@', true)).toBe(true);
    expect(peutMasquer(a, 'autre@', false)).toBe(false);
    expect(peutMasquer(m('a', 'eleve@', 0, true), 'prof@', true)).toBe(false);
  });
  it('vide le texte à la lecture, jamais en base', () => {
    const masque = m('a', 'eleve@', 0, true);
    expect(texteMontre(masque)).toBe('');
    expect(masque.texte).toBe('texte a');
  });
});

describe('la cadence des avis', () => {
  const t0 = new Date(Date.UTC(2026, 8, 30, 10, 0));
  it('un par heure et par destinataire', () => {
    expect(avisDu(null, t0)).toBe(true);
    expect(avisDu(t0, new Date(t0.getTime() + 59 * 60_000))).toBe(false);
    expect(avisDu(t0, new Date(t0.getTime() + 60 * 60_000))).toBe(true);
  });
});
