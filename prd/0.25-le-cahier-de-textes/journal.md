# Journal — 0.25, le cahier de textes

## 1ᵉʳ oct. 2026 — l'ouverture

**Contradiction — le numéro.** Sadik ouvre « 0.24 » ; 0.24 est l'heure du
centre, ouvert et clos le 30 sept. Un numéro ne se redistribue pas : 0.25.

**Question → réponse (Sadik)**, sur les cinq points du plan : « Non les
élèves ne lisent pas. Oui Tiptap ou CodeMirror dans la même interface.
Visibilité d'un commentaire, immédiate, reste éditable. Cours et TP, sans
rien d'autre. Oui le prof doit recevoir un rappel. »

**Contradiction — le rappel d'appel n'a jamais tourné.** Le rappel du
cahier devait prendre son chemin (0.04.2) ; or sa ligne de `cron` n'a pas
été posée — « elle attend un accord » (journal 0.04.2) — et aucune tâche ne
l'appelle. Le chemin existe et a été éprouvé ; il n'est pas en service.

## 1ᵉʳ oct. 2026 — lot 1

**Contradiction — une séance se régénère.** Modifier une règle d'emploi du
temps efface ses séances ni appelées ni détachées, puis les repose ; une
entrée attachée à l'une d'elles partirait avec elle. La première entrée
**détache** la séance de sa règle — la règle de la maison : « ce qui porte
une trace se détache de sa règle et lui survit » — et la clé étrangère
refuse d'effacer une séance sous son entrée (`RESTRICT`), pour qu'un oubli
casse au lieu de perdre.

**Contradiction — la régénération redoublait une séance détachée.** En
modifiant une règle, les jours à ne pas repeupler étaient ceux des séances
appelées seulement : une séance détachée sans appel survivait, et une
autre naissait le même jour. Les jours épargnés sont désormais ceux de
toutes les séances qui restent.

**Chemin écarté — une colonne « a une entrée » dans chaque effacement de
séance.** Quatre conditions à tenir à jour (deux routes de règles, la
période, un script), qu'un cinquième effacement oublierait. Le
détachement passe par celles qui existent.

**Chemin écarté — un écran *Cahiers* à part pour la direction.** Le plan en
prévoyait un, classe par classe. Or la direction a déjà, dans le LMS,
l'écran d'une classe : une carte par cours, son professeur, sa dernière
publication (28 sept.). Le contrôle s'y ajoute — les séances faites, celles
sans entrée, et le lien vers la frise — au lieu d'un second écran qui
répéterait les mêmes classes et les mêmes cours.

## 1ᵉʳ oct. 2026 — lot 6

**Contradiction — le ménage de la recette a détruit un compte qui n'était
pas le sien.** Le nettoyage de la recette s'est arrêté à mi-chemin : la
visite de l'élève jetable (`lms_visites`) pointait encore sur la classe de
recette, et la classe ne s'effaçait pas. Pour finir à la main, j'ai détruit
les comptes « dont le nom commence par `recette-` » : trois étaient les
miens, le quatrième était `recette-totp@`, compte de recette (TOTP actif,
`tutor`) posé en 0.00 et gardé par 0.02. Il est détruit ; son secret TOTP ne
se reconstitue pas. Annuaire : 292. Dit à Sadik. Désormais : détruire par
identifiant, jamais par motif.

**Question à Sadik — les pièces jointes.** Le plan (§ 3.3) les prévoyait,
comme aux publications ; la réponse du 1ᵉʳ oct. a retenu l'éditeur (Tiptap
ou CodeMirror) sans les nommer. Le cahier est livré sans elles.

**Question à Sadik — le remplaçant.** Il écrit l'entrée de la séance qu'il
tient (la route le permet), mais l'onglet *Cahier* ne s'ouvre que dans un
cours qu'on enseigne : sans affectation, le cours n'est pas dans sa barre.
Aucun remplacement n'est posé aujourd'hui (`remplacant_id` vide partout).

**Question → réponse (Sadik)**, sur les trois points laissés ouverts :
1. « Oui installe les rappels cron pour les deux » — le cahier, et l'appel
   (0.04.2) qui attendait le même accord.
2. « OK pour les attachements ; sur téléphone le prof peut aussi écrire un
   manuscrit et photographier (déjà fonctionnel dans les planches de
   colle). »
3. « Chaque prof a son propre flux, comme pour le reste dans la plateforme.
   Pas de mesure particulière en cas de remplacement de prof. » Le cahier
   est au professeur du cours ; le remplaçant n'y écrit plus, le rappel va
   au titulaire.

**Contradiction — sous cron, Node n'existe pas.** Node est installé par
nvm ; le PATH de cron ne le connaît pas, et les deux rappels auraient
échoué en silence (`npx: not found`). Les enveloppes prennent le Node de
nvm. `nvm.sh` lui-même ne se charge pas sous `set -u` : écarté.
