/**
 * GET /api/lms/annuaire?q=<deux lettres au moins> | ?adresses=a,b — **les
 * personnes que l'on peut nommer dans les droits d'une publication**
 * (0.02.7, D2) : toute personne inscrite au centre. Le champ propose à la
 * frappe et montre le nom sous l'adresse. À qui publie seulement ; la
 * démonstration ne se mêle pas au centre, ni le centre à elle.
 */
import { NextRequest, NextResponse } from 'next/server';
import { and, asc, eq, ilike, inArray, or } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { personnes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { nomAffiche } from '@/lib/sis/noms';
import { logger } from '@/lib/logger';

const LIMITE = 8;

export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'publier');
  if (!verdict.ok) return verdict.reponse;
  const p = request.nextUrl.searchParams;
  const q = (p.get('q') ?? '').trim();
  const adresses = (p.get('adresses') ?? '').split(',').map((a) => a.trim().toLowerCase()).filter(Boolean).slice(0, 50);
  if (q.length < 2 && !adresses.length) return NextResponse.json({ personnes: [] });
  try {
    const base = baseSis();
    const [moi] = await base.select({ demo: personnes.demonstration }).from(personnes).where(eq(personnes.email, verdict.garde.adresse)).limit(1);
    const motif = `%${q}%`;
    const lignes = await base
      .select({ email: personnes.email, prenom: personnes.prenom, nom: personnes.nom })
      .from(personnes)
      .where(
        and(
          eq(personnes.demonstration, !!moi?.demo),
          adresses.length ? inArray(personnes.email, adresses) : or(ilike(personnes.nom, motif), ilike(personnes.prenom, motif), ilike(personnes.email, motif))
        )
      )
      .orderBy(asc(personnes.nom), asc(personnes.prenom))
      .limit(adresses.length ? adresses.length : LIMITE);
    return NextResponse.json({ personnes: lignes.map((l) => ({ email: l.email.toLowerCase(), nom: nomAffiche(l.prenom, l.nom) })) });
  } catch (error) {
    logger.error('LMS : l’annuaire ne s’est pas lu', { error: error instanceof Error ? error.message : 'inconnu' });
    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
