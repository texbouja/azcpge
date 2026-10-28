import { describe, expect, it } from 'vitest';
import { adresseDuLecteur, lireLaVideo } from '@/lib/medias/video';
import { rendreMarkdown } from '@/lib/lms/rendu-markdown';

/** Les vidéos (0.67) : une URL YouTube seule sur sa ligne devient un cadre ; le lecteur ne vient qu'au clic. */
describe('lireLaVideo', () => {
  it('lit les formes d’adresse de YouTube, et le départ', () => {
    expect(lireLaVideo('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toMatchObject({ id: 'dQw4w9WgXcQ', debut: 0 });
    expect(lireLaVideo('https://youtu.be/dQw4w9WgXcQ?t=90')).toMatchObject({ id: 'dQw4w9WgXcQ', debut: 90 });
    expect(lireLaVideo('https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')?.debut).toBe(90);
    expect(lireLaVideo('https://www.youtube.com/shorts/dQw4w9WgXcQ')?.id).toBe('dQw4w9WgXcQ');
    expect(lireLaVideo('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=12')?.debut).toBe(12);
  });

  it('refuse ce qui n’est pas une vidéo YouTube', () => {
    expect(lireLaVideo('https://vimeo.com/123456')).toBeNull();
    expect(lireLaVideo('https://www.youtube.com/watch?v=court')).toBeNull();
    expect(lireLaVideo('https://www.youtube.com/@chaine')).toBeNull();
    expect(lireLaVideo('https://youtube.com.exemple.org/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(lireLaVideo('javascript:alert(1)')).toBeNull();
  });

  it('le lecteur : confidentialité renforcée, sans API, au départ demandé', () => {
    const a = adresseDuLecteur({ id: 'dQw4w9WgXcQ', debut: 90 });
    expect(a.startsWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?')).toBe(true);
    expect(a).toContain('start=90');
    expect(a).not.toContain('enablejsapi');
  });
});

describe('le rendu', () => {
  it('une URL seule sur sa ligne : un cadre, sans rien de YouTube à charger', () => {
    const html = rendreMarkdown('Avant.\n\nhttps://youtu.be/dQw4w9WgXcQ\n\nAprès.');
    expect(html).toContain('<figure class="md-video" data-video="dQw4w9WgXcQ"');
    expect(html).toContain('/api/medias/videos/dQw4w9WgXcQ/vignette');
    expect(html).not.toMatch(/<iframe|ytimg|youtube-nocookie/);
    expect(html).toContain('target="_blank"');
  });

  it('dans une phrase, ou vers un autre site : un lien', () => {
    expect(rendreMarkdown('Voir https://youtu.be/dQw4w9WgXcQ ici.')).not.toContain('md-video');
    expect(rendreMarkdown('https://vimeo.com/123456')).not.toContain('md-video');
    expect(rendreMarkdown('[la vidéo](https://youtu.be/dQw4w9WgXcQ)')).not.toContain('md-video');
  });
});
