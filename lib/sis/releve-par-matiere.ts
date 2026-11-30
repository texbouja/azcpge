/**
 * **Le relevé de l'écrit, par matière** (0.04.10, 0.04.11) — les grilles
 * (classe, matière) qu'une personne lit, et les rangs de ses élèves. L'onglet
 * *Par matière* et l'export les lisent ici, pour ne pas donner deux chiffres.
 */
import { and, eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { classes, inscriptions } from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import { porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { cleDeLaGrille, rangsDesMoyennes, type RangsDeLaGrille } from '@/lib/sis/rangs-des-moyennes';
import { porteeDesReleves } from '@/lib/sis/portee-des-releves';
import type { Grille } from '@/lib/sis/moyennes';
import { grillesDesMoyennes } from '@/lib/sis/moyennes-en-base';
import { lesRendus } from '@/lib/sis/suivi';

type Base = ReturnType<typeof baseSis>;

/** Une grille, son niveau, et les rangs de ses élèves, par période. */
export type GrilleRangee = Grille & { niveau: string; rangs: RangsDeLaGrille };

export async function grillesDuReleve(base: Base, garde: Garde, annee: string): Promise<GrilleRangee[]> {
  const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
  const tableau = await liensDeLEcran(base, 'notes');
  const eleve = garde.session.roles.includes('eleve') && !garde.peut('notes', 'saisir');
  const toutes = await grillesDesMoyennes(base, { annee, portee: { ...portee, toutes: true }, tableau });
  const grilles = eleve ? await lesSiennes(base, annee, portee, tableau) : portee.toutes ? toutes : await grillesDuProfesseur(base, garde.adresse, annee, portee, tableau, toutes);

  // Les rangs (16 nov. 2026) : sur les grilles du niveau entier — rendues
  // seules pour l'élève, comme sa moyenne —, puis ceux de la grille seule.
  const niveaux = await base.select({ id: classes.id, niveau: classes.niveau }).from(classes).where(eq(classes.annee, annee));
  const niveauDe = new Map(niveaux.map((c) => [c.id, c.niveau]));
  const rangs = rangsDesMoyennes(eleve ? toutes.map(lesRendus) : toutes, niveauDe);
  const avecRangs = grilles.map((g) => {
    const visibles = new Set(g.eleves.map((e) => e.personneId));
    const siens = Object.fromEntries(
      Object.entries(rangs.get(cleDeLaGrille(g)) ?? {}).map(([periode, parEleve]) => [periode, Object.fromEntries(Object.entries(parEleve).filter(([id]) => visibles.has(id)))])
    );
    return { ...g, niveau: niveauDe.get(g.classeId) ?? g.classe, rangs: siens };
  });

  return avecRangs;
}

/**
 * **L'élève lit ses moyennes** (16 nov. 2026) — comme sur sa fiche : les
 * grilles de sa classe, lues à la portée de la classe (à la sienne, `soi`,
 * aucun devoir n'est retenu et l'écran restait vide), réduites aux épreuves
 * rendues et à sa seule ligne. Rien de ses camarades ne quitte le serveur.
 */
async function lesSiennes(
  base: Base,
  annee: string,
  portee: Awaited<ReturnType<typeof porteeDeLaPersonne>>,
  tableau: Awaited<ReturnType<typeof liensDeLEcran>>
) {
  const moi = portee.personneId;
  if (!moi) return [];
  const [inscription] = await base
    .select({ classeId: inscriptions.classeId })
    .from(inscriptions)
    .where(and(eq(inscriptions.personneId, moi), eq(inscriptions.annee, annee)))
    .limit(1);
  if (!inscription) return [];
  return (await grillesDesMoyennes(base, { annee, portee: { ...portee, toutes: true }, tableau, classeIds: [inscription.classeId] }))
    .filter((g) => g.classeId === inscription.classeId)
    .map(lesRendus)
    .map((g) => ({ ...g, eleves: g.eleves.filter((e) => e.personneId === moi) }))
    .filter((g) => g.devoirs.length > 0);
}

/**
 * **Les grilles d'un professeur** (0.04.10) : celles de ses classes, lues à sa
 * portée (un remplaçant ne voit pas ce qui précède sa prise de charge, règle
 * 23) ; et celles des classes où il n'intervient que par ses colles ou ses
 * simulations, prises entières — réduites à ses matières pour un colleur sans
 * classe.
 */
async function grillesDuProfesseur(
  base: Base,
  adresse: string,
  annee: string,
  portee: Awaited<ReturnType<typeof porteeDeLaPersonne>>,
  tableau: Awaited<ReturnType<typeof liensDeLEcran>>,
  toutes: Grille[]
): Promise<Grille[]> {
  const releves = await porteeDesReleves(base, adresse, false, annee);
  const siennes = (await grillesDesMoyennes(base, { annee, portee, tableau, classeIds: releves.classes.map((c) => c.id) })).filter((g) => releves.classes.some((c) => c.id === g.classeId));
  const tenues = new Set(siennes.map((g) => g.classeId));
  const ailleurs = toutes.filter((g) => {
    const c = releves.classes.find((x) => x.id === g.classeId);
    return c && !tenues.has(g.classeId) && (!c.matieres || c.matieres.includes(g.matiereId));
  });
  return [...siennes, ...ailleurs].sort((a, b) => a.classe.localeCompare(b.classe) || a.matiere.localeCompare(b.matiere));
}
