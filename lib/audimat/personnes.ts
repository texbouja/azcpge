/**
 * **Nommer les identifiants de l'audimat** (chantier 0.80, lot 4). Umami ne
 * connaît d'une personne que l'identifiant opaque de son compte ; le nom, le
 * statut et la classe viennent d'ici, et ne quittent la plateforme que pour
 * l'écran Audimat.
 */
import { sql } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { nomAffiche } from '@/lib/sis/noms';

type Base = ReturnType<typeof baseSis>;

export interface Personne {
  id: string;
  nom: string;
  /** Le statut de la fiche (`eleve`, `enseignant`…), `autre` sans fiche. */
  role: string;
  /** La classe de la dernière inscription, ou rien. */
  classe: string | null;
}

/** Tous les comptes du socle, nommés : quelques centaines de lignes. */
export async function annuaire(base: Base): Promise<Map<string, Personne>> {
  const lignes = (await base.execute(sql`
    SELECT u.id, u.email, u.name, p.prenom, p.nom, p.statut, c.nom AS classe
    FROM identite."user" u
    LEFT JOIN personnes p ON lower(p.email) = lower(u.email) AND NOT p.demonstration
    LEFT JOIN LATERAL (
      SELECT i.classe_id FROM inscriptions i WHERE i.personne_id = p.id ORDER BY i.annee DESC LIMIT 1
    ) i ON true
    LEFT JOIN classes c ON c.id = i.classe_id
  `)) as unknown as Array<{ id: string; email: string; name: string; prenom: string | null; nom: string | null; statut: string | null; classe: string | null }>;

  return new Map(
    lignes.map((l) => [
      l.id,
      {
        id: l.id,
        nom: l.prenom !== null && l.nom !== null ? nomAffiche(l.prenom, l.nom) : l.name || l.email,
        role: l.statut ?? 'autre',
        classe: l.classe,
      },
    ])
  );
}
