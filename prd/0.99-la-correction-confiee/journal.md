# Journal — 0.99 La correction confiée

## 22 déc. 2026

**Question → réponse (Sadik).** Le traitement : sur le VPS, par Claude Code
sans interface, une instance par copie. L'élève : son nom figure sur la
copie, et le scan porte le nom de l'élève. L'annotation : d'après un exemple
que Sadik a fait traiter par Claude sur sa machine, à fournir. La livraison :
copie et note par le DS, la note proposée par Claude et validée par le
correcteur.

**Chemin écarté — l'extension Chrome.** Sadik penchait pour le VPS : une
tâche en tmux se reprend et se surveille, une session de navigateur non.

**Question (en attente).** L'énoncé, le corrigé et le barème du DS de maths
du 21 déc. (MP et MPSI) ; l'exemple de correction ; la police Fontin et sa
licence.

**Réponse (Sadik) — l'exemple.** Une copie de MP corrigée par Claude sur sa
machine : la fiche en tête, puis chaque page du scan avec sa marge de
correction (plan § 3). Le PDF est un document d'élève : il ne s'archive ni
au dépôt ni au journal, seule sa forme y est décrite.

**Question (en attente).** La source Typst de l'exemple ; l'énoncé, le
corrigé et le barème du DS du 21 déc. (MP et MPSI) ; Fontin et sa licence.

**Réponse (Sadik) — les polices et le guide.** Fontin et Euler Math dans
`~/fonts` ; le guide, le gabarit, le script et deux copies traitées dans
`~/outils_correction`. Les deux copies traitées sont des documents d'élèves :
elles restent où Sadik les a posées.

**Contradiction — Fontin-BookSC.** Le dossier Fontin porte aussi
`Fontin-BookSC.otf`, que Typst voit sous le même nom, la même graisse et le
même style que `Fontin-Book` : à la première compilation sur le VPS, tout le
texte est sorti en petites capitales. Le guide n'en dit rien (la machine de
bureau ne l'avait sans doute pas). Les polices de la correction ont donc leur
propre dossier, sans elle.

**Chemin écarté — Typst dans Docker** (guide, § 5 d'origine). Typst 0.15.1
est déjà sur l'hôte, la même version que sur la machine de bureau : rien à
monter, ni dossier, ni polices.
