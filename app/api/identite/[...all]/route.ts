import { toNextJsHandler } from 'better-auth/next-js';
import { NextResponse } from 'next/server';
import { identite } from '@/lib/identite/auth';
import { identiteDuSocle } from '@/lib/identite/mode';

/**
 * Les routes de Better Auth (chantier 0.15) : connexion, TOTP, clés d'accès,
 * Google, et le fournisseur OIDC (découverte, clés, autorisation, jeton).
 * Absentes — 404 — tant que le déploiement n'a pas basculé sur l'identité du
 * socle : basculement, pas coexistence.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const absente = () => new NextResponse(null, { status: 404 });

async function traiter(request: Request, methode: 'GET' | 'POST') {
  if (!identiteDuSocle()) return absente();
  return toNextJsHandler(identite())[methode](request);
}

export const GET = (request: Request) => traiter(request, 'GET');
export const POST = (request: Request) => traiter(request, 'POST');
