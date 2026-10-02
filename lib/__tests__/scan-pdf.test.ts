import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { formatDeLaPage, sourceDuScan } from '@/lib/scan/pdf';

describe('scanner (0.27) — le PDF', () => {
  it('une page par image, séparées par un saut de page', () => {
    const source = sourceDuScan(['p1.png', 'p2.jpg', 'p3.png']);
    expect(source.match(/image\("\/p\d\.(jpg|png)"/g)).toHaveLength(3);
    expect(source.match(/#pagebreak\(\)/g)).toHaveLength(2);
    expect(source).toContain('margin: 0pt');
  });

  it('une page se reconnaît à ses octets, non à son nom', () => {
    expect(formatDeLaPage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0]))).toBe('jpg');
    expect(formatDeLaPage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('png');
    expect(formatDeLaPage(Buffer.from('%PDF-1.7'))).toBeNull();
  });

  it.skipIf(!existsSync(process.env.TYPST_BIN ?? '/usr/local/bin/typst'))('Typst compose trois pages', async () => {
    const { composerLeScan } = await import('@/lib/scan/pdf');
    // Un JPEG blanc de 4×4 pixels.
    const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAAEAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD6pooooA//2Q==', 'base64');
    const pdf = await composerLeScan([jpeg, jpeg, jpeg].map((octets) => ({ octets, format: 'jpg' as const })));
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)).toHaveLength(3);
  });
});

describe('le PDF ajusté aux captures (0.27)', () => {
  it('la page garde la largeur d’une A4 et prend la hauteur de sa capture', () => {
    const source = sourceDuScan(['p1.png', 'p2.jpg'], true);
    expect(source).toContain('#set page(width: 210mm, height: auto, margin: 0pt)');
    expect(source).toContain('#image("/p1.png", width: 100%)');
    expect(source).not.toContain('a4');
    expect(source.match(/#pagebreak\(\)/g)).toHaveLength(1);
  });
});
