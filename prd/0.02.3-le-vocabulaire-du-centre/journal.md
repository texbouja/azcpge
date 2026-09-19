# 0.02.3 — journal

**Contradiction (19 sept.) — deux icônes demandées n'existent pas en 1.8.0.**
`user-shield` s'appelle `ShieldUser` dans la version posée de `lucide-react`
(même dessin, nom inversé) : repris tel quel. Mais **`user-round-arrow-left`
n'existe pas** — elle est postérieure. `UserRoundPlus` la remplace
provisoirement. Relever la version de `lucide-react` fournirait toutes les
icônes de l'application : ce n'est pas un geste anodin en fin de chantier.
**Question posée à Sadik** (plan § 4).

**Chemin écarté — retirer la classe de la fiche d'un enseignant.** Écrit,
puis abandonné avant d'être posé, sur correction de Sadik : **un professeur
tient à des classes, et à plusieurs** — celles où il enseigne. C'est déjà le
modèle : `affectations` porte `personne × classe × matière × année`, et
EL HOSAINY y a cinq lignes pour une seule matière. C'est ce lien qui
permettra à l'emploi du temps de ne citer que la matière. La fiche les
**montre**, sans les modifier : les éditer touche à l'emploi du temps, repris
en entier par 0.03 (arbitrage Sadik).

**Contradiction — `rang_concours` ne portait pas un rang.** Son vocabulaire
(`3/2|5/2|7/2`) qualifie la **deuxième année** : première, deuxième ou
troisième fois qu'on la fait. La colonne était vide sur les 195 inscriptions.
Le centre fait par ailleurs passer un **concours d'accès**, dont le rang
appartient à la **personne** — un candidat en porte un sans avoir
d'inscription. Deux champs, deux sens, deux durées de vie (arbitrage Sadik) :

- `rang_admission` entre comme **champ du centre** (type `nombre`, portée
  `eleve`), au même titre que la moyenne du bac — extensible sans
  redéploiement, ce qu'une colonne ne serait pas ;
- `inscriptions.rang_concours` est **renommée** `statut_cursus` (migration
  0005) : son vocabulaire était juste, seul son nom mentait.

**Décision — `1/2` ne se stocke pas.** Les classes portent leur année de
cycle (MPSI/ECS1 en 1, MP/ECS2 en 2), et **on ne double pas la première année
en CPGE** : on passe ou l'on s'en va. Un élève de première année est donc
`1/2` par construction. Le stocker serait une seconde vérité, qui divergerait
de la classe à la première réaffectation. `lib/sis/cursus.ts` déduit
l'affichage et refuse l'écriture hors deuxième année ; 8 épreuves.

**Décision — le titre officiel se déduit de la fonction.** `staff` porte
« Administration », `superStaff` « Direction pédagogique ». Le centre
enregistre déjà les fonctions (`parametres.fonctions`) : une fonction qui
change emporte le titre avec elle, ce qu'une saisie à côté ne ferait pas.
Même raisonnement que pour le statut d'un élève en 0.02.2.

**Contradiction (outillage) — un remplacement a porté à côté.** L'édition de
`Ligne` dans `grille.tsx` visait un bloc déjà modifié : elle a échoué en
silence pendant que les autres passaient, et seul `tsc` l'a dit. Relire le
fichier avant d'y viser un ancrage, plutôt que de se fier à son état supposé.
