import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { personneParAdresse } from '@/lib/lms/groupes-en-base';
import { lesRapportsDeLEleve } from '@/lib/lms/rapports-eleve';
import { echec } from '@/lib/lms/reponses';

/**
 * GET /api/lms/colles/mes-rapports — **les rapports de colle de l'élève**
 * (0.22.2, lot 2), ceux de l'année que ses colleurs ont publiés. La personne
 * se lit dans la session : on ne lit jamais que les siens.
 */
export async function GET(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'consulter');
  if (!verdict.ok) return verdict.reponse;
  try {
    const base = baseSis();
    const personneId = await personneParAdresse(base, verdict.garde.adresse);
    if (!personneId) return NextResponse.json({ error: 'Introuvable' }, { status: 404 });
    const { fuseau } = await lireLaConfiguration(base);
    const maintenant = new Date();
    const annee = anneeScolaire(jourDuCentre(maintenant, fuseau));
    const [rapports, bornes] = await Promise.all([
      lesRapportsDeLEleve(base, personneId, annee, heureMuraleDuCentre(maintenant, fuseau)),
      base.select({ rang: trimestres.rang, debut: trimestres.debut, fin: trimestres.fin }).from(trimestres).where(eq(trimestres.annee, annee)).orderBy(asc(trimestres.rang))
    ]);
    // Les fichiers de l'énoncé se lisent par le socle, tels que l'élève les
    // a reçus : ses pages, jamais le dépôt entier (0.22.13).
    const adresse = (r: { id: string }, nom: string) => `/api/lms/colles/mes-rapports/enonce?rapport=${encodeURIComponent(r.id)}&nom=${encodeURIComponent(nom)}`;
    return NextResponse.json({
      trimestres: bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) })),
      rapports: rapports.map((r) => {
        // Les nœuds ne sortent pas : une adresse du socle, rien d'autre.
        const inclus = (r.enonce?.inclus ?? []).map((f) => ({ nom: f.nom, type: f.type, adresse: adresse(r, f.nom) }));
        return { ...r, enonce: r.enonce && { ...r.enonce, inclus } };
      })
    });
  } catch (error) {
    return echec(error);
  }
}
