/**
 * **Les droits nommés d'une publication ne visent que des personnes**
 * (0.02.7, D1). Une adresse de groupe (`profs@`, `mpsi2026@`…) passait au
 * Drive telle quelle et ouvrait les pièces à chaque membre, sans que l'écran
 * le dise ; une faute de frappe pouvait viser quelqu'un d'autre. Toute
 * personne inscrite au centre se nomme (Sadik, 4 oct.) ; le reste se refuse.
 */
import { inArray } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';

type Base = ReturnType<typeof baseSis>;

/** La première adresse qui n'est pas celle d'une personne inscrite, ou rien. */
export async function adresseInconnue(base: Base, adresses: string[]): Promise<string | null> {
  const voulues = [...new Set(adresses.map((a) => a.trim().toLowerCase()))];
  if (!voulues.length) return null;
  const connues = new Set(
    (await base.select({ email: personnes.email }).from(personnes).where(inArray(personnes.email, voulues))).map((p) => p.email.toLowerCase())
  );
  return voulues.find((a) => !connues.has(a)) ?? null;
}
