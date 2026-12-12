# 0.97 — Les lettres de recommandation

Sadik, 12 déc. 2026 :

> « Les lettres de recommandation des élèves de la part des enseignants.
> Sa place naturelle me semble être SIS › Scolarité › Recommandations. La
> direction mettra à la disposition des enseignants des modèles de lettres
> de recommandation avec les informations du centre auquel devrait être
> adressée la lettre, en général sous format .docx. L'enseignant peut
> éditer le .docx et l'élève peut le télécharger sous format PDF figé pour
> l'adjoindre à son dossier de candidature (hors périmètre de la
> plateforme). La direction devrait donc être capable de créer
> l'association enseignant/élève et y déposer le modèle .docx, le processus
> se poursuit ensuite comme décrit ci-dessus. »

Un domaine à lui, comme le TIPE : il prend le numéro suivant de la suite
`0.9x`.

## 1. Le déroulé

1. **La direction dépose les modèles.** Un modèle est un fichier Word
   (`.docx`) : la lettre type d'un établissement destinataire (une école,
   un programme), avec son nom et son adresse. Les modèles forment une
   **bibliothèque** : un modèle déposé une fois sert à toutes les lettres
   adressées au même établissement.
2. **La direction demande une lettre.** Elle choisit **un élève, un
   enseignant, un modèle**, et, si elle le veut, une **date limite**. La
   plateforme copie le modèle : c'est désormais **la lettre**, à l'enseignant.
3. **L'enseignant écrit la lettre.** Il la retrouve dans
   *Recommandations*, l'ouvre dans l'éditeur de documents (OnlyOffice, déjà
   en place) et la rédige comme dans Word. Il peut y revenir autant qu'il
   veut.
4. **L'enseignant remet la lettre.** Un bouton *Remettre* fige la lettre :
   la plateforme en fait un **PDF**, avec le moteur de l'éditeur, pour que
   le PDF reproduise fidèlement le document.
5. **L'élève télécharge le PDF.** Dans *Recommandations*, il voit ses
   lettres remises (l'établissement, l'enseignant, la date) et télécharge
   chacune en PDF. Le reste, le dossier de candidature, se fait hors de la
   plateforme.

Un élève peut avoir plusieurs lettres : plusieurs établissements, plusieurs
enseignants.

## 2. Qui fait quoi

| | modèles | demander une lettre | écrire, remettre | lire la lettre (Word) | télécharger le PDF |
| --- | --- | --- | --- | --- | --- |
| la direction (et `sisadmin@`) | déposer, retirer | oui | — | toutes | toutes |
| l'enseignant | — | — | **les siennes** | les siennes | les siennes |
| l'élève | — | — | — | **jamais** | **les siennes, une fois remises** |

L'élève ne voit jamais la lettre en cours d'écriture ni le fichier Word :
seulement le PDF remis. Un autre enseignant ne voit rien des lettres de ses
collègues.

## 3. Les écrans

*SIS › Scolarité › Recommandations*, un seul écran, qui montre à chacun ce
qui le concerne :

- **la direction** : la liste des lettres (élève, classe, enseignant,
  établissement, date limite, état : *à écrire*, *remise*), filtrable par
  classe, enseignant et état ; *Demander une lettre* ; un onglet *Modèles*
  pour la bibliothèque ;
- **l'enseignant** : ses lettres, *Écrire* (ouvre l'éditeur) et *Remettre* ;
- **l'élève** : ses lettres remises, *Télécharger (PDF)*.

## 4. Où vivent les fichiers

Dans le **Drive du centre** (0.21), comme les pièces des publications et
du TIPE, et non dans le *Files* personnel de chacun :

- les modèles : un dossier nouveau, à la direction, `direction/Recommandations/Modèles/` ;
- les lettres : le dossier de l'enseignant,
  `professeurs/<lui>/Recommandations/<année>/`, un fichier par lettre,
  nommé `NOM Prénom — Établissement.docx`, et son PDF à côté une fois remise.

L'enseignant retrouve donc aussi ses lettres dans *Files*. La direction les
lit. L'élève n'entre pas dans ces dossiers : le PDF lui est servi par
l'écran, sous son nom seul.

## 5. Ce qu'on ne fait pas

- **L'élève ne demande pas de lettre** sur la plateforme : la direction
  crée la demande.
- **Pas d'envoi à l'établissement** : l'élève joint le PDF à son dossier,
  hors de la plateforme.
- **Pas de signature électronique** : la lettre porte ce que l'enseignant
  y met (une signature scannée qu'il colle dans le document, par exemple).
- **Pas d'éditeur de modèles** sur la plateforme : un modèle se prépare
  dans Word et se dépose.

## 6. À trancher

1. **Une lettre remise peut-elle être reprise ?** Proposition : oui,
   l'enseignant la *rouvre*, la corrige et la remet de nouveau ; le nouveau
   PDF remplace l'ancien, et l'élève est averti. Sinon, une lettre remise
   reste figée, et seule la direction peut la rouvrir.
2. **Remplir le modèle à l'avance ?** Proposition : le modèle peut porter
   des champs, `{{eleve}}`, `{{classe}}`, `{{enseignant}}`,
   `{{matiere}}`, `{{date}}`, que la plateforme remplit en copiant le
   modèle ; l'enseignant n'a plus qu'à écrire le corps. Sans champs, le
   modèle est copié tel quel.
3. **La scolarité** (rôle distinct de la direction) : lit-elle les lettres,
   en demande-t-elle ? Proposition : comme la direction, si elle aide aux
   candidatures, sinon rien.
4. **Les avis** : proposition, l'enseignant reçoit une tâche dans *Mes
   tâches* à la demande (échéance : la date limite), et l'élève est averti
   à la remise, sur la cloche et par courrier.

## 7. Lots

1. **La bibliothèque des modèles** : déposer un `.docx`, le nommer
   (l'établissement), le retirer, avec confirmation. Direction seule.
2. **La demande** : choisir l'élève, l'enseignant, le modèle, la date
   limite ; la copie dans le dossier de l'enseignant ; la liste de la
   direction. Les droits de l'écran.
3. **L'écriture** : la liste de l'enseignant, *Écrire* ouvre la lettre dans
   l'éditeur.
4. **La remise** : *Remettre*, le PDF figé par OnlyOffice ; la liste de
   l'élève et son téléchargement.
5. **Les avis** (selon § 6.4) et la reprise d'une lettre (selon § 6.1).
6. **Le tutoriel** : « Demander une lettre de recommandation », « Écrire
   une lettre de recommandation », « Télécharger ses lettres ».

Chaque lot se vérifie sur téléphone avant d'être dit livré.
