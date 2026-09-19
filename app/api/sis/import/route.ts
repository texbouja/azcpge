import { NextRequest, NextResponse } from 'next/server';
import { baseSis } from '@/db/client';
import { personnes, inscriptions, classes } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { lireImport, normaliserClasse } from '@/lib/sis/import-csv';
import { domaineDe } from '@/lib/sis/adresse';
import { tracer } from '@/lib/sis/trace';
import { logger } from '@/lib/logger';

/**
 * POST /api/sis/import — la rentrée, simulée puis écrite.
 *
 * **Deux appels, jamais un seul.** Le premier rend le fichier ligne à ligne
 * avec ce qui cloche ; le second, et lui seul, écrit — et il n'écrit que les
 * lignes sans reproche. Un import qui écrit d'abord et rend compte ensuite
 * laisse quelqu'un devant une base à moitié juste.
 *
 * Rien ne se détruit : une personne absente du fichier reste inscrite. Un
 * fichier n'est pas l'état du monde, c'est un ajout.
 */
export async function POST(request: NextRequest) {
  const verdict = await exigerEcran(request, 'import', 'ecrire', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  const { garde } = verdict;
  const corps = (await request.json().catch(() => ({}))) as { contenu?: unknown; executer?: unknown };
  const contenu = typeof corps.contenu === 'string' ? corps.contenu : '';

  if (!contenu.trim()) return NextResponse.json({ error: 'fichier_vide' }, { status: 400 });

  const domaine = domaineDe(garde.adresse);
  if (!domaine) return NextResponse.json({ error: 'domaine_inconnu' }, { status: 400 });

  try {
    const base = baseSis();

    const [classesOuvertes, dejaPrises] = await Promise.all([
      base.select({ id: classes.id, nom: classes.nom, annee: classes.annee, anneeDeCycle: classes.anneeDeCycle }).from(classes),
      base.select({ email: personnes.email }).from(personnes)
    ]);

    const lignes = lireImport(contenu, {
      domaine,
      classes: new Map(
        classesOuvertes.map((c) => [normaliserClasse(c.nom), { id: c.id, annee: c.annee, anneeDeCycle: c.anneeDeCycle }])
      ),
      adressesPrises: new Set(dejaPrises.map((p) => p.email.toLowerCase()))
    });

    const bonnes = lignes.filter((l) => l.motif === null);

    if (corps.executer !== true) {
      // La simulation ne touche à rien, et le dit.
      return NextResponse.json({ lignes, bonnes: bonnes.length, simulation: true });
    }

    const classesParNom = new Map(
      classesOuvertes.map((c) => [normaliserClasse(c.nom), c])
    );

    await base.transaction(async (tx) => {
      for (const ligne of bonnes) {
        const id = crypto.randomUUID();

        await tx.insert(personnes).values({
          id,
          email: ligne.email,
          prenom: ligne.prenom,
          nom: ligne.nom,
          mailSecondaire: ligne.mailSecondaire || null,
          statut: 'eleve'
        });

        const classe = ligne.classe ? classesParNom.get(normaliserClasse(ligne.classe)) : undefined;

        if (classe) {
          await tx.insert(inscriptions).values({
            id: crypto.randomUUID(),
            personneId: id,
            classeId: classe.id,
            annee: classe.annee,
            anneeDeCycle: classe.anneeDeCycle
          });
        }
      }
    });

    await tracer({
      sujet: garde.adresse,
      role: garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'import',
      detail: `${bonnes.length}/${lignes.length} lignes inscrites`
    });

    return NextResponse.json({ lignes, bonnes: bonnes.length, simulation: false });
  } catch (error) {
    logger.error('SIS : l’import a échoué', {
      error: error instanceof Error ? error.message : 'inconnu'
    });

    return NextResponse.json({ error: 'indisponible' }, { status: 503 });
  }
}
