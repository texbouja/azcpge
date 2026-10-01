import { NextRequest } from 'next/server';
import { relayer } from '@/lib/identite/relais-jmap';

/** La découverte JMAP, relayée par le socle (chantier 0.15). */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = (request: NextRequest) => relayer(request, '/.well-known/jmap');
