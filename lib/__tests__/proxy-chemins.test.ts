import { describe, expect, it } from 'vitest';
import { ignoreParLeProxy } from '@/lib/proxy-chemins';

describe('ignoreParLeProxy', () => {
  it('laisse passer les internes et les fichiers statiques', () => {
    for (const chemin of ['/api/health', '/_next/static/x.js', '/sw.js', '/icon-192x192.png', '/katex/katex.min.css', '/fr/manifest.json']) {
      expect(ignoreParLeProxy(chemin), chemin).toBe(true);
    }
  });

  it('traite un chemin de Files, même quand un dossier porte un point', () => {
    for (const chemin of ['/files/boujaida.sadik', '/fr/files/boujaida.sadik/Maths', '/zh-TW/files/v1.2', '/files', '/files/maths-mp']) {
      expect(ignoreParLeProxy(chemin), chemin).toBe(false);
    }
  });

  it('traite les pages ordinaires', () => {
    for (const chemin of ['/', '/fr', '/lms/cours/a/b', '/fr/sis']) {
      expect(ignoreParLeProxy(chemin), chemin).toBe(false);
    }
  });
});
