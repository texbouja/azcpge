import type { NextRequest } from 'next/server';

/**
 * L'adresse publique du socle, telle que le navigateur l'a demandée — celle
 * qu'un lien dans un courrier doit porter. Derrière nginx, l'origine vue par
 * le serveur est interne ; les en-têtes transmis disent la vraie.
 */
export function origineDe(request: NextRequest): string {
  const hote = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  const protocole = request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '');
  return hote ? `${protocole}://${hote.split(',')[0].trim()}` : request.nextUrl.origin;
}
