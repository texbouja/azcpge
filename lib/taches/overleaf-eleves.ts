import type { ContexteDeTache } from '@/lib/taches/contexte';
import { envoyerLeCourrier, origineDuRetour } from '@/lib/identite/overleaf-eleves';

/**
 * **Overleaf pour les élèves — les tâches** (chantier 0.07.1, lot 4).
 *
 * Overleaf ne crée aucun compte de lui-même (0.15 § 7) ; le socle ne peut
 * pas en créer dans Overleaf (un autre conteneur). La machine fait le pont,
 * chaque minute (`scripts/overleaf-comptes-des-eleves.sh`) :
 *
 * - `overleaf-a-creer` — les élèves accordés dont le compte manque, une ligne
 *   chacun : `adresse<TAB>prénom<TAB>nom` ;
 * - `overleaf-cree?adresse=…` — le compte est fait : le socle le note, puis
 *   écrit à l'élève au nom de sisadmin@, si ce n'est déjà fait.
 */

const LIGNES = `
  FROM identite.acces_accordes a
  JOIN identite.oauth_client c ON c.client_id = a.client_id AND c.name = 'Overleaf'
`;

const DU_CLIENT = `client_id IN (SELECT client_id FROM identite.oauth_client WHERE name = 'Overleaf')`;

export async function overleafACreer(ctx: ContexteDeTache): Promise<number> {
  const lignes = await ctx.sql.unsafe<Array<{ adresse: string; prenom: string | null; nom: string | null }>>(`
    SELECT a.adresse, p.prenom, p.nom ${LIGNES}
    LEFT JOIN personnes p ON lower(p.email) = a.adresse
    WHERE a.compte_cree_le IS NULL
    ORDER BY a.accorde_le
  `);
  for (const l of lignes) ctx.journal([l.adresse, l.prenom ?? '', l.nom ?? ''].map((x) => x.replace(/[\t\n]/g, ' ')).join('\t'));
  return lignes.length;
}

export async function overleafCree(ctx: ContexteDeTache): Promise<number> {
  const adresse = (ctx.parametres?.get('adresse') ?? '').trim().toLowerCase();
  if (!adresse) {
    ctx.journal('✗ adresse manquante');
    return 0;
  }
  const [l] = await ctx.sql.unsafe<Array<{ avise_le: Date | null; prenom: string | null; retours: string[] | null }>>(
    `SELECT a.avise_le, p.prenom, c.redirect_uris AS retours ${LIGNES}
     LEFT JOIN personnes p ON lower(p.email) = a.adresse
     WHERE a.adresse = $1`,
    [adresse]
  );
  if (!l) {
    ctx.journal(`✗ ${adresse} : accès non accordé`);
    return 0;
  }
  if (!ctx.pourDeVrai) {
    ctx.journal(`${adresse} : compte noté${l.avise_le ? '' : ', courrier à envoyer'} (à blanc)`);
    return 0;
  }
  await ctx.sql.unsafe(`UPDATE identite.acces_accordes SET compte_cree_le = coalesce(compte_cree_le, now()) WHERE adresse = $1 AND ${DU_CLIENT}`, [adresse]);
  if (l.avise_le) {
    ctx.journal(`${adresse} : compte noté`);
    return 0;
  }
  const atelier = origineDuRetour(l.retours?.[0]);
  if (!atelier) throw new Error("l'adresse de l'atelier est introuvable (client OIDC)");
  await envoyerLeCourrier(ctx.creds, adresse, l.prenom ?? '', atelier);
  await ctx.sql.unsafe(`UPDATE identite.acces_accordes SET avise_le = now() WHERE adresse = $1 AND ${DU_CLIENT}`, [adresse]);
  ctx.journal(`${adresse} : compte noté, courrier envoyé`);
  return 1;
}
