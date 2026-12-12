/**
 * **Les avis des lettres de recommandation** (chantier 0.97, lot 6) — la
 * réponse à sa demande et la remise de sa lettre, que l'élève reçoit. Des
 * données, pas de prose. Purs.
 */
interface Lettre {
  enseignant: string;
  organisme: string;
  precision: string | null;
}

const lignes = (a: Lettre) => [`Enseignant : ${a.enseignant}`, `Organisme : ${a.organisme}`, ...(a.precision ? [`Précision : ${a.precision}`] : [])];

export function avisDeReponse(a: Lettre & { issue: 'acceptee' | 'declinee' }): { sujet: string; corps: string } {
  const dit = a.issue === 'acceptee' ? 'acceptée' : 'déclinée';
  return { sujet: `Lettre de recommandation — demande ${dit}`, corps: [...lignes(a), `Demande : ${dit}`].join('\n') };
}

export function avisDeRemise(a: Lettre): { sujet: string; corps: string } {
  return { sujet: `Lettre de recommandation remise — ${a.organisme}`, corps: [...lignes(a), 'Lettre : remise, en PDF'].join('\n') };
}
