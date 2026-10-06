import { NextRequest, NextResponse } from 'next/server';
import { asc, eq } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { trimestres } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';
import { acteurDe } from '@/lib/lms/acces';
import { lireNoeuds } from '@/lib/lms/fichiers';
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
    // L'énoncé déposé se lit avec les droits de l'élève : Stalwart ne rend
    // que le fichier qui lui est partagé (0.22.2, lot 4).
    // Le fichier d'avant 0.22.9, et ceux du dépôt que l'énoncé inclut.
    const deposes = rapports.flatMap((r) => [...(r.enonce?.fichier ? [r.enonce.fichier] : []), ...(r.enonce?.inclus ?? []).map((f) => f.noeud)]);
    const acteur = deposes.length ? await acteurDe(request, verdict.garde) : null;
    const noeuds = acteur?.lmsId ? await lireNoeuds(acteur.creds, acteur.lmsId, deposes).catch(() => []) : [];
    return NextResponse.json({
      lmsId: acteur?.lmsId ?? null,
      trimestres: bornes.map((b) => ({ rang: b.rang, debut: String(b.debut).slice(0, 10), fin: String(b.fin).slice(0, 10) })),
      rapports: rapports.map((r) => {
        const n = r.enonce?.fichier ? noeuds.find((x) => x.id === r.enonce?.fichier) : undefined;
        // Les nœuds ne sortent pas : un blob lisible par qui regarde, ou rien.
        const inclus = (r.enonce?.inclus ?? []).map((f) => ({ nom: f.nom, type: f.type, blobId: noeuds.find((x) => x.id === f.noeud)?.blobId ?? null }));
        return { ...r, enonce: r.enonce && { ...r.enonce, fichier: null, blobId: n?.blobId ?? null, type: n?.type ?? null, inclus } };
      })
    });
  } catch (error) {
    return echec(error);
  }
}
