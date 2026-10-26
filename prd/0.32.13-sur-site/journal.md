# 0.32.13 — Journal

## 26 oct. 2026

**Question → réponse (Sadik).** La demande, citée au plan ; puis : le Markdown s'attache depuis Files ou les Éditeurs, jamais écrit dans la modale ; *Éditer* à l'auteur seul.

**Question → réponse (Sadik).** Le `.md` s'importe aussi depuis la machine ; *Depuis Fichiers* ne le citait pas. **Chemin écarté — le `.md` en pièce** (copie dans le compte `lms`) : figé, il ne s'éditerait pas dans les Éditeurs. Il naît dans `Contenu/` et se lie.

**Recette.** Le compte de recette (`staff`) ne publie pas dans le LMS et ne lit pas la seule publication qui lie un document (une activité de Sadik) : le geste n'a pas été vu en ligne. Éprouvé par un test de composant (`lms-publication.test.tsx`) : *Sur site* mène à la lecture rendue ; *Éditer* à l'éditeur Markdown, chez l'auteur seul — la route ne donne le document source qu'à lui. Le `.md` venu de la machine (né dans `Contenu/`, puis lié) reste à voir par un auteur.
