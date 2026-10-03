/**
 * **La porte de Bulwark, fermée en mode socle** (chantier 0.15.1, lot 2).
 *
 * Depuis 0.15, le socle atteste seul. Les routes héritées de Bulwark qui
 * connectent par mot de passe Stalwart — ou transmettent une session de
 * Bulwark — laissaient coexister une seconde identité : un mot de passe
 * d'application ouvrait le webmail sans TOTP ni bannissement du socle, et,
 * vérifiés depuis le socle sans l'adresse du client, cent échecs auraient
 * banni le socle auprès de Stalwart (plan, B1 et B2). Basculement, pas
 * coexistence (AGENTS.md).
 */
import { NextResponse } from 'next/server';
import { identiteDuSocle } from '@/lib/identite/mode';

/** Un 404 en mode socle ; `null` hors du socle, où la route sert encore. */
export function porteFermee(): NextResponse | null {
  return identiteDuSocle() ? new NextResponse(null, { status: 404 }) : null;
}
