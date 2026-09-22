/**
 * **Charger un conseil pour en tirer des bulletins** (chantier 0.04, lot 9).
 *
 * Commun à la route individuelle et à la route par lot : les deux partent du
 * même conseil, la même portée, les mêmes bulletins déjà calculés
 * (`bulletinsDuConseil`, règle 3 — rien de ce qui se calcule ne se stocke).
 * Ce qui diffère entre les deux routes, c'est **combien d'élèves elles en
 * tirent**, pas comment le conseil se charge.
 */
import { eq } from 'drizzle-orm';
import type { baseSis } from '@/db/client';
import { conseils, periodes } from '@/db/schema';
import type { Garde } from '@/lib/sis/garde';
import { dansLaPortee, porteeDeLaPersonne, tientLeTemps } from '@/lib/sis/portee';
import { liensDeLEcran } from '@/lib/sis/liens';
import { bulletinsDuConseil, classesDuConseil, enTeteDuConseil, type Bulletin } from '@/lib/sis/conseil-en-base';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import type { Entete } from '@/lib/sis/bulletin';

type Base = ReturnType<typeof baseSis>;

export interface ConseilPourBulletin {
  id: string;
  libelle: string;
  jour: string;
  annee: string;
  trimestre: number;
  etat: string;
}

export type ChargementDuConseil =
  | {
      ok: true;
      conseil: ConseilPourBulletin;
      bulletins: Bulletin[];
      entete: Entete;
    }
  | { ok: false };

/**
 * **Un conseil, ses classes vérifiées par la portée, tous ses bulletins.**
 *
 * 404 et non 403 pour tout ce qui échoue — introuvable, hors portée, ou hors
 * année scolaire — parce qu'un refus ne renseigne pas sur l'existence
 * (garde.ts). L'appelant n'a donc qu'un `if (!chargement.ok)` à écrire, la
 * même réponse déjà en place dans la route individuelle.
 */
export async function chargerLeConseilPourBulletin(
  base: Base,
  { id, garde }: { id: string; garde: Garde }
): Promise<ChargementDuConseil> {
  const configuration = await lireLaConfiguration(base);
  const maintenant = new Date();

  const [conseil] = await base
    .select({
      id: conseils.id,
      periodeId: conseils.periodeId,
      annee: conseils.annee,
      trimestre: conseils.trimestre,
      etat: conseils.etat,
      poidsAppele: conseils.poidsAppele,
      poidsAtteint: conseils.poidsAtteint,
      libelle: periodes.libelle,
      jour: periodes.debutLe
    })
    .from(conseils)
    .innerJoin(periodes, eq(periodes.id, conseils.periodeId))
    .where(eq(conseils.id, id))
    .limit(1);

  if (!conseil) return { ok: false };

  const portee = await porteeDeLaPersonne(base, garde.adresse, tientLeTemps(garde));
  const sesClasses = await classesDuConseil(base, conseil.periodeId);

  if (!portee.toutes && !sesClasses.some((c) => dansLaPortee(portee, c.id))) {
    return { ok: false };
  }

  const classeIds = sesClasses.map((c) => c.id);
  const enTete = await enTeteDuConseil(base, id);

  const bulletins = await bulletinsDuConseil(base, {
    conseilId: id,
    annee: conseil.annee,
    trimestre: conseil.trimestre,
    classeIds,
    enTete,
    portee,
    tableau: await liensDeLEcran(base, 'notes'),
    fuseau: configuration.fuseau,
    delaiHeures: configuration.delaiJustificationHeures,
    maintenant
  });

  /**
   * **L'effectif du conseil**, sur lequel les rangs se comptent — celui de
   * ses classes, pas de la classe d'un élève (règle 15). `bulletinsDuConseil`
   * les a déjà tous réunis : leur nombre est l'effectif.
   */
  const effectif = bulletins.length;

  const quorum =
    conseil.etat === 'clos' && conseil.poidsAppele && Number(conseil.poidsAppele) > 0
      ? (Number(conseil.poidsAtteint ?? 0) / Number(conseil.poidsAppele)) * 100
      : null;

  return {
    ok: true,
    conseil: {
      id: conseil.id,
      libelle: conseil.libelle,
      jour: conseil.jour,
      annee: conseil.annee,
      trimestre: conseil.trimestre,
      etat: conseil.etat
    },
    bulletins,
    entete: {
      libelle: conseil.libelle,
      annee: conseil.annee,
      trimestre: conseil.trimestre,
      jour: conseil.jour,
      effectif,
      quorum
    }
  };
}

/** Un nom de fichier sûr — sans accent, sans espace, jamais deux extensions. */
export function nomDeFichier(morceaux: string[], extension: string): string {
  return `${morceaux.join('-')}.${extension}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9.-]+/g, '-');
}
