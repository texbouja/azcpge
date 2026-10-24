# 0.02.9 — Supprimer se confirme

> « TOUS les boutons 'Supprimer' doivent demander confirmation. »
> — Sadik, 25 oct. 2026

## 1. Pourquoi

La plupart des incidents viennent d'une maladresse : un clic de trop, sur
le mauvais bouton, sur un téléphone. Un geste qui efface ne part pas d'un
seul clic.

## 2. Comment

**Une seule confirmation**, celle qui existe déjà : `useConfirmDialog()` et
`<ConfirmDialog />` (`hooks/use-confirm-dialog.ts`). Le titre est le geste
(« Supprimer », « Retirer »), le message nomme l'objet — une donnée, pas
une phrase. Les `window.confirm` des modules maison (simulations, banque,
dépôt d'une planche) passent par elle : au téléphone, la boîte native
s'affiche hors de l'écran de la plateforme.

Un geste qui a déjà son **aperçu** (`useApercuDuTemps`) confirme par lui ;
pour une suppression, il demande toujours, même quand rien ne se retire.

## 3. Relevé (25 oct.) — ce qui part d'un seul clic

| écran | geste |
| --- | --- |
| Agenda | supprimer un événement |
| Emploi du temps | retirer une règle (aperçu : seulement s'il retire des séances) |
| Cohortes | retirer une cohorte |
| Barèmes | retirer une matière d'un barème |
| TIPE | retirer un encadrement ; retirer une pièce ; retirer une demande |
| Cahier de textes | retirer une pièce |
| Sécurité du socle | retirer une clé d'accès |
| Administration · plafonds | effacer le plafond d'une adresse (code maison, 0.10.4) |

Déjà confirmés : événements et calendriers, dossiers, modèles, identités,
applications du menu, groupes de contacts, contacts en lot, publications,
articles du mur et du blog, grilles, extensions, thèmes ; le courrier, pour
ce qui s'efface pour de bon.

## 4. Ce qui ne se confirme pas

- **Retirer une ligne d'un formulaire non enregistré** — un créneau dans la
  fenêtre d'une ligne de colle, une rubrique, une condition de filtre, un
  rappel, une ligne de tableau : rien n'est perdu avant *Enregistrer*, et
  *Annuler* rend tout.
- *Annuler* dans la barre de l'Emploi du temps : il défait un geste.
- Ôter un marque-page, terminer une session d'assistance : ni l'un ni
  l'autre n'efface de donnée. Ôter une page d'un scan pas encore envoyé :
  une ligne de formulaire.
- **Le code de Bulwark** (Sadik, 25 oct. : « on ne touche pas au code de
  Bulwark pour ce chantier ») : contacts, tâches, réglages du webmail,
  administration gardent leur comportement — supprimer un contact, une
  tâche, un mot-clé, un expéditeur de confiance, un partage, un fichier
  d'habillage y part encore d'un clic.

## 5. À trancher

1. **Les lignes d'un formulaire** (§ 4) : *recommandé* — sans confirmation.
2. **Un message mis à la Corbeille** : il se récupère, et l'on en supprime
   des dizaines par jour. *Recommandé* — sans confirmation ; la Corbeille,
   les indésirables et le vidage d'un dossier confirment déjà.

## 6. Les lots

| lot | |
| --- | --- |
| 1 | SIS : Agenda, Emploi du temps, cohortes, barèmes, TIPE, simulations |
| 2 | LMS, scan, sécurité du socle |
| 3 | bascule ; recette sur téléphone |
