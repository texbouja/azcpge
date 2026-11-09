import { afterEach, describe, expect, it } from 'vitest';
import { rebaserLaSession } from '@/lib/identite/relais-jmap';

describe('la session que le relais rend au navigateur (0.42.2)', () => {
  const avant = process.env.IDENTITE_URL;
  afterEach(() => {
    process.env.IDENTITE_URL = avant;
  });

  it('rebasée sur le socle, sans la barre finale que Next redirige', () => {
    process.env.IDENTITE_URL = 'https://az.mpstar.ma';
    const s = rebaserLaSession({
      apiUrl: 'https://mail.mpstar.ma/jmap/',
      uploadUrl: 'https://mail.mpstar.ma/jmap/upload/{accountId}/',
      downloadUrl: 'https://mail.mpstar.ma/jmap/download/{accountId}/{blobId}/{name}?accept={type}',
      eventSourceUrl: 'https://mail.mpstar.ma/jmap/eventsource/?types={types}&closeafter={closeafter}&ping={ping}',
      capabilities: { 'urn:ietf:params:jmap:core': {}, 'urn:ietf:params:jmap:websocket': {} }
    });
    expect(s.apiUrl).toBe('https://az.mpstar.ma/jmap');
    expect(s.uploadUrl).toBe('https://az.mpstar.ma/jmap/upload/{accountId}');
    expect(s.downloadUrl).toBe('https://az.mpstar.ma/jmap/download/{accountId}/{blobId}/{name}?accept={type}');
    expect(s.eventSourceUrl).toBe('https://az.mpstar.ma/jmap/eventsource?types={types}&closeafter={closeafter}&ping={ping}');
    expect(s.capabilities).toEqual({ 'urn:ietf:params:jmap:core': {} });
  });
});
