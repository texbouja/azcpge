import { describe, expect, it } from 'vitest';
import { cheminJmap } from '@/lib/identite/relais-jmap';

describe('identité (0.15) — les chemins que le relais laisse passer vers Stalwart', () => {
  it('ceux de JMAP', () => {
    for (const c of ['/.well-known/jmap', '/jmap', '/jmap/', '/jmap/session', '/jmap/upload/h/', '/jmap/eventsource/', '/jmap/download/h/Gabc/rapport.pdf']) {
      expect(cheminJmap(c), c).toBe(true);
    }
  });
  it('aucun autre — une sonde bannirait l’adresse de tout le centre', () => {
    for (const c of ['/jmap/wp-login.php', '/jmap/admin', '/jmap/download/../../wp-admin', '/jmap/upload/a/b/c', '/api/jmap', '/jmapx']) {
      expect(cheminJmap(c), c).toBe(false);
    }
  });
});
