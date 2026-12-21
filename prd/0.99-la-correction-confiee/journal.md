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

**Réponse (Sadik) — le sujet.** Publié dans l'espace commun des professeurs
de maths MP (« DS 6 ») ; une copie du dossier dans `~/DS6`. Sadik préfère que
la procédure lise la publication d'elle-même : c'est `sujet.ts`. Le document
et le PDF qu'elle recopie sont identiques à ceux de `~/DS6`.

**Contradiction — le barème.** Le guide le relève dans les `\sc{…}` du
`.tex` ; la publication n'a pas le `.tex` mais le Markdown, où le barème est
dans le titre de chaque solution, détail compris. C'est lui qu'on lit : même
total (80).

**Contradiction — le dossier du document.** Le document lié vit dans un
dossier de Contenu qui porte d'autres sujets (ccs2025psi1, xens2017pc…) :
recopier tout le dossier les emportait. Seuls les fichiers que le document
appelle sont recopiés.

**Question (en attente).** Le DS 6 vise MP*, MP1 et MP2. Les MPSI ont-ils
composé un DS de maths le même jour, à corriger de la même façon, et où est
leur publication ?

**Réponse (Sadik) — les correcteurs.** Les trois professeurs de maths des
MP : TAIBI (MP\*), HRITINE (MP1), BOUJAIDA (MP2). **Un professeur ne reçoit
pas les copies de ses élèves : elles sont mélangées.** Le nom lu sur une
copie se cherche donc parmi les 88 élèves des trois classes, et la note
porte comme correcteur le professeur du paquet, quelle que soit la classe
de l'élève — la règle 26 le permet déjà.

**Chemin écarté — un dossier du Drive du centre partagé à chaque
correcteur.** Ce qui est à l'enseignant vit dans son compte depuis 0.42
(lot 10.4), et les lettres de recommandation s'y écrivent déjà à son nom :
le dossier `Corrections/<devoir>/` y est posé de même, sans partage.
