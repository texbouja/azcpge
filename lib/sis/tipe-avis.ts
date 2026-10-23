/**
 * **Les avis du TIPE** (chantier 0.90, lot 9) — la demande de changement de
 * matière, que la direction reçoit, et sa réponse, que l'élève reçoit. Des
 * données, pas de prose.
 */
export function avisDeDemande(a: { eleve: string; classe: string; de: string | null; vers: string }): { sujet: string; corps: string } {
  return {
    sujet: `TIPE — changement de matière : ${a.eleve}`,
    corps: [`Élève : ${a.eleve}`, `Classe : ${a.classe}`, `Matière : ${a.de ?? '—'} → ${a.vers}`].join('\n')
  };
}

export function avisDeReponse(a: { vers: string; issue: 'acceptee' | 'refusee'; encadrant: string | null }): { sujet: string; corps: string } {
  const dit = a.issue === 'acceptee' ? 'acceptée' : 'refusée';
  return {
    sujet: `TIPE — changement de matière ${dit}`,
    corps: [`Matière demandée : ${a.vers}`, `Demande : ${dit}`, ...(a.issue === 'acceptee' && a.encadrant ? [`Encadrant : ${a.encadrant}`] : [])].join('\n')
  };
}
