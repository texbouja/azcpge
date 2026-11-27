/**
 * **La portée sur les notes** (Sadik, 27 nov. 2026 : « La portée d'un prof doit
 * normalement être calée sur toutes les classes où il intervient (colles
 * comprises) […] implémenter ces droits à un niveau central pour qu'ils
 * soient acquis partout où un prof voit des notes »).
 *
 * La portée générale (`portee.ts`) — emploi du temps, absences — ne connaît
 * que les affectations. Celle-ci y ajoute, pour **qui enseigne**, les classes
 * où il intervient par ses colles et ses simulations (tenues, ou confiées par
 * le colloscope) : la même règle que les relevés (`portee-des-releves.ts`,
 * 0.04.10), d'où elle tire ces classes. Elles s'y tiennent par le lien
 * `enseigne_anterieur` — toute la grille, sans borne de prise de charge,
 * comme les relevés la montrent.
 *
 * **Pour lire, jamais pour écrire** : un écran qui saisit ou rend des notes
 * (*Devoirs*, *Saisie*) garde la portée générale — voir un DS d'une classe où
 * l'on colle ne donne pas la main sur ses copies. Un colleur sans
 * affectation garde ses seules matières, que seuls les relevés savent
 * borner.
 */
import type { baseSis } from '@/db/client';
import { porteeDeLaPersonne, type Portee } from '@/lib/sis/portee';
import { porteeDesReleves } from '@/lib/sis/portee-des-releves';
import { lireLaConfiguration } from '@/lib/sis/configuration';
import { anneeScolaire, jourDuCentre } from '@/lib/sis/horloge';

type Base = ReturnType<typeof baseSis>;

export async function porteeSurLesNotes(base: Base, adresse: string, tientLeTemps: boolean, annee?: string): Promise<Portee> {
  const portee = await porteeDeLaPersonne(base, adresse, tientLeTemps);
  if (portee.toutes || !portee.enseigne || !portee.personneId) return portee;
  const an = annee ?? anneeScolaire(jourDuCentre(new Date(), (await lireLaConfiguration(base)).fuseau));
  const releves = await porteeDesReleves(base, adresse, false, an);
  const deja = new Set(portee.classes.map((c) => c.id));
  const enPlus = releves.classes.filter((c) => !deja.has(c.id));
  if (!enPlus.length) return portee;
  return {
    ...portee,
    classes: [...portee.classes, ...enPlus.map(({ id, nom }) => ({ id, nom }))].sort((a, b) => a.nom.localeCompare(b.nom, 'fr', { numeric: true })),
    liens: [...portee.liens, ...enPlus.map((c) => ({ classeId: c.id, nature: 'enseigne_anterieur' as const, depuis: null }))]
  };
}
