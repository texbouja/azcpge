import { NextRequest, NextResponse } from 'next/server';
import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import { baseSis } from '@/db/client';
import { lmsCategories, lmsPublications } from '@/db/schema';
import { exigerEcran } from '@/lib/sis/garde';
import { tracer } from '@/lib/sis/trace';
import { partieLocale } from '@/lib/lms/groupes';
import { echec } from '@/lib/lms/reponses';

/**
 * PUT /api/lms/categories — **l'administration tient la liste** : renommer,
 * ordonner, ajouter. Une catégorie qui porte des publications ne se retire
 * pas : elle les laisserait sans rangement.
 */
export async function PUT(request: NextRequest) {
  const verdict = await exigerEcran(request, 'lms', 'administrer', 'ecriture');
  if (!verdict.ok) return verdict.reponse;

  try {
    const corps = (await request.json().catch(() => ({}))) as { categories?: unknown };
    const brutes = Array.isArray(corps.categories) ? (corps.categories as Array<Record<string, unknown>>) : [];
    const voulues = brutes.map((c, i) => {
      const nom = typeof c.nom === 'string' ? c.nom.trim().slice(0, 60) : '';
      const abrege = typeof c.abrege === 'string' && c.abrege.trim() ? c.abrege.trim().slice(0, 4) : nom.slice(0, 3);
      return {
        id: typeof c.id === 'string' && c.id ? c.id : partieLocale(nom),
        nom,
        abrege,
        couleur: typeof c.couleur === 'string' && /^[a-z]+$/.test(c.couleur) ? c.couleur : 'gray',
        rang: i + 1
      };
    });
    if (voulues.length === 0 || voulues.some((c) => !c.nom || !c.id) || new Set(voulues.map((c) => c.id)).size !== voulues.length) {
      return NextResponse.json({ error: 'categories_invalides', champs: ['categories'] }, { status: 400 });
    }

    const base = baseSis();
    const ids = voulues.map((c) => c.id);
    // Les catégories des natures (0.20.3) se règlent avec leur nature, dans Paramètres : jamais d'ici.
    const retirees = await base.select({ id: lmsCategories.id }).from(lmsCategories).where(and(notInArray(lmsCategories.id, ids), isNull(lmsCategories.nature)));
    if (retirees.length) {
      const portees = await base
        .select({ id: lmsPublications.categorieId })
        .from(lmsPublications)
        .where(inArray(lmsPublications.categorieId, retirees.map((r) => r.id)))
        .limit(1);
      if (portees.length) return NextResponse.json({ error: 'categorie_utilisee', id: portees[0].id }, { status: 409 });
    }

    await base.transaction(async (tx) => {
      // Les rangs sont uniques : on les écarte d'abord, pour qu'un échange de
      // places ne heurte pas la contrainte en chemin.
      const toutes = await tx.select({ id: lmsCategories.id }).from(lmsCategories).where(isNull(lmsCategories.nature));
      for (const [i, c] of toutes.entries()) await tx.update(lmsCategories).set({ rang: 1000 + i }).where(eq(lmsCategories.id, c.id));
      if (retirees.length) await tx.delete(lmsCategories).where(inArray(lmsCategories.id, retirees.map((r) => r.id)));
      for (const c of voulues) {
        await tx.insert(lmsCategories).values(c).onConflictDoUpdate({
          target: lmsCategories.id,
          set: { nom: c.nom, abrege: c.abrege, couleur: c.couleur, rang: c.rang }
        });
      }
    });

    await tracer({
      sujet: verdict.garde.adresse,
      role: verdict.garde.session.roles[0] ?? 'inconnu',
      genre: 'ecriture',
      objet: 'lms_categories',
      detail: voulues.map((c) => c.nom).join(', ')
    });
    return NextResponse.json({ categories: voulues });
  } catch (error) {
    return echec(error);
  }
}
