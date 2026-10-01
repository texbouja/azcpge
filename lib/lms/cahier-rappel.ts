/**
 * **Le rappel du cahier de textes** (chantier 0.25, lot 5) — qui le reçoit,
 * et pour quelles séances.
 *
 * Le soir, à l'heure dite, le professeur reçoit **un** courrier qui nomme les
 * séances du jour qu'il a tenues et laissées sans entrée (Sadik, 1ᵉʳ oct.).
 * Une fois par séance : la marque `cahier_rappels` s'en charge.
 *
 * **Pur** : `maintenant` et `fuseau` se passent en argument, comme le rappel
 * d'appel (0.04.2) — aucune horloge de machine, aucun fuseau emprunté.
 */
import { heureMuraleDuCentre, jourDuCentre } from '@/lib/sis/horloge';

export interface SeanceDuSoir {
  id: string;
  /** Heures murales, `AAAA-MM-JJ HH:MM:SS`. */
  debut: string;
  fin: string;
  classe: string;
  matiere: string | null;
  aUneEntree: boolean;
  rappelLe: Date | null;
  destinataireEmail: string | null;
}

export type EcartDuSoir = 'entree_ecrite' | 'rappel_deja_parti' | 'pas_aujourdhui' | 'pas_finie' | 'sans_destinataire';

export interface VerdictDuSoir {
  /** Un courrier par professeur, ses séances dans l'ordre du jour. */
  parDestinataire: Array<{ email: string; seances: SeanceDuSoir[] }>;
  ecartees: Array<{ id: string; motif: EcartDuSoir }>;
  /** Faux avant l'heure du rappel : rien ne part. */
  heureVenue: boolean;
}

/**
 * **Les rappels du soir, à cet instant.** Les séances d'un autre jour sont
 * écartées : un rappel ne remonte pas le temps, et la première exécution
 * après une panne ne réveille pas l'année.
 */
export function rappelsDuSoir(
  seances: SeanceDuSoir[],
  { fuseau, maintenant, heure }: { fuseau: string; maintenant: Date; heure: string }
): VerdictDuSoir {
  const aujourdhui = jourDuCentre(maintenant, fuseau);
  const mural = heureMuraleDuCentre(maintenant, fuseau).replace('T', ' ');
  const heureVenue = mural.slice(11, 16) >= heure;
  const ecartees: VerdictDuSoir['ecartees'] = [];
  const retenues: SeanceDuSoir[] = [];

  for (const s of seances) {
    const motif: EcartDuSoir | null = s.aUneEntree
      ? 'entree_ecrite'
      : s.rappelLe
        ? 'rappel_deja_parti'
        : s.debut.slice(0, 10) !== aujourdhui
          ? 'pas_aujourdhui'
          : s.fin.slice(0, 16) > mural
            ? 'pas_finie'
            : !s.destinataireEmail
              ? 'sans_destinataire'
              : null;
    if (motif) ecartees.push({ id: s.id, motif });
    else retenues.push(s);
  }

  const parDestinataire = new Map<string, SeanceDuSoir[]>();
  if (heureVenue) {
    for (const s of retenues.sort((a, b) => a.debut.localeCompare(b.debut))) {
      const email = s.destinataireEmail as string;
      parDestinataire.set(email, [...(parDestinataire.get(email) ?? []), s]);
    }
  }
  return { parDestinataire: [...parDestinataire].map(([email, ss]) => ({ email, seances: ss })), ecartees, heureVenue };
}

/** Le courrier : court, factuel — il se lit sur l'écran verrouillé d'un téléphone. */
export function courrierDuSoir(seances: SeanceDuSoir[], lien: string): { sujet: string; corps: string } {
  const ligne = (s: SeanceDuSoir) => `${[s.classe, s.matiere].filter(Boolean).join(' — ')}  ${s.debut.slice(11, 16)}–${s.fin.slice(11, 16)}`;
  const jour = seances[0]?.debut.slice(0, 10) ?? '';
  return {
    sujet: `Cahier de textes : ${seances.length} séance${seances.length > 1 ? 's' : ''} sans entrée (${jour.slice(8, 10)}/${jour.slice(5, 7)})`,
    corps: `${seances.map(ligne).join('\n')}\n\n${lien}\n`
  };
}
