/**
 * **Les avis du TIPE** (chantier 0.90, lot 9 ; 0.90.2) — la demande
 * d'encadrement, que le professeur demandé reçoit, et sa réponse, que
 * l'élève reçoit. Des données, pas de prose.
 */
export function avisDeDemande(a: { eleve: string; classe: string; matiere: string; actuel: string | null }): { sujet: string; corps: string } {
  return {
    sujet: `TIPE — demande d'encadrement : ${a.eleve}`,
    corps: [`Élève : ${a.eleve}`, `Classe : ${a.classe}`, `Matière : ${a.matiere}`, ...(a.actuel ? [`Encadrant actuel : ${a.actuel}`] : [])].join('\n')
  };
}

export function avisDeReponse(a: { encadrant: string; matiere: string; issue: 'acceptee' | 'refusee' }): { sujet: string; corps: string } {
  const dit = a.issue === 'acceptee' ? 'acceptée' : 'refusée';
  return {
    sujet: `TIPE — demande d'encadrement ${dit}`,
    corps: [`Encadrant : ${a.encadrant}`, `Matière : ${a.matiere}`, `Demande : ${dit}`].join('\n')
  };
}
