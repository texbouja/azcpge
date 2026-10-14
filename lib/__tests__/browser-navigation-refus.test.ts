import { describe, expect, it } from 'vitest';
import { doitSignalerUnRefus } from '@/lib/browser-navigation';

/** Un refus du socle se signale (0.15.6) — sauf des routes d'identité, qui répondent à la question. */
describe('doitSignalerUnRefus', () => {
  it('les routes du socle', () => {
    expect(doitSignalerUnRefus('/api/lms/contenu')).toBe(true);
    expect(doitSignalerUnRefus('/api/sis/classes?x=1')).toBe(true);
  });
  it('ni l’identité, ni la session de Bulwark, ni ce qui n’est pas une route', () => {
    expect(doitSignalerUnRefus('/api/identite/get-session')).toBe(false);
    expect(doitSignalerUnRefus('/api/identite/voir-comme/etat')).toBe(false);
    expect(doitSignalerUnRefus('/api/auth/session?slot=0')).toBe(false);
    expect(doitSignalerUnRefus('/fr/lms')).toBe(false);
    expect(doitSignalerUnRefus('/apiculture')).toBe(false);
  });
});
