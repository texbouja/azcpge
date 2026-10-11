# 0.50 — OnlyOffice

Sadik, 11 oct. 2026 :

> OnlyOffice intègre la plateforme sur le modèle d'Overleaf, mais avec une
> interface WOPI vers Files. J'ai créé l'adresse `office.mpstar.ma`, même si
> je ne sais pas si c'est suffisant pour héberger OnlyOffice. On utilise
> l'image Docker officielle.

## 1. Ce que ça donne à l'usage

Dans *Files*, un document Word, Excel ou PowerPoint (`.docx`, `.xlsx`,
`.pptx`, et leurs cousins ouverts `.odt`, `.ods`, `.odp`) **s'ouvre dans la
page**, se modifie et s'enregistre à sa place, dans *Files*, sous le quota
de son propriétaire. Un document partagé en lecture s'ouvre en lecture. Les
anciens formats (`.doc`, `.xls`, `.ppt`) et les PDF s'ouvrent pour être lus.

Deux personnes qui ouvrent le même document partagé l'écrivent **ensemble**,
chacune voyant le curseur de l'autre.

## 2. Ce qui existe déjà

**Le socle sait déjà parler à un éditeur de documents.** Le webmail d'origine
(Bulwark, que le socle prolonge) porte une interface WOPI vers *Files*,
pensée pour Collabora, OnlyOffice et EuroOffice : le bouton *Ouvrir* de
*Files*, le passage du document à l'éditeur, l'enregistrement en retour, et
même le quota du socle (0.10.4). Elle n'a jamais servi : aucun éditeur n'est
branché.

Le chantier n'écrit donc pas l'interface. Il **pose OnlyOffice**, **ouvre sa
porte**, et **corrige ce que l'interface d'origine ne tient pas** chez nous.

**Sur le modèle d'Overleaf** : un service à part, sur sa propre adresse
(`office.mpstar.ma`), dans son conteneur, ses secrets au coffre. Une
différence : OnlyOffice **n'a pas de comptes**. On n'y entre jamais
directement ; le socle lui confie un document et dit qui le tient. Il n'y a
donc ni porte OIDC, ni mot de passe, ni liste de comptes à tenir.

## 3. Ce qu'il faut corriger avant d'ouvrir

1. **Un enregistrement après un quart d'heure échouerait.** Le laissez-passer
   que le socle remet à l'éditeur dure six heures, mais il porte la clé de
   *Files* du moment, qui expire au bout de quinze minutes depuis que le
   socle atteste les identités (0.15). Passé ce délai, l'éditeur ne pourrait
   plus enregistrer : le travail serait perdu. Le laissez-passer portera
   désormais *qui*, et le socle refera la clé à chaque enregistrement.
2. **Personne ne réserve le document.** L'interface d'origine ignore les
   « verrous » qu'OnlyOffice pose sur un document en cours d'édition. Sans
   eux, rien n'empêche deux sessions d'éditeur d'écraser l'une l'autre. Le
   socle les tiendra.
3. **Un administrateur en *voir comme*** (0.16) ouvre un document en
   lecture seulement : il regarde, il n'écrit pas au nom d'un autre.

## 4. La machine et l'adresse

*L'entrée nginx et la demande de certificat sont prêtes dans `nginx/`, en deux temps (le port 80 pour le défi, puis le vhost complet).*


- **L'adresse suffit-elle ?** Oui pour le nom : `office.mpstar.ma` pointe
  déjà sur la machine. Il manque **la porte** : l'entrée nginx de cette
  adresse et son certificat — comme pour `tex.mpstar.ma`. C'est une pose
  système : **Sadik l'exécute**, le chantier en prépare le contenu exact.
- **La machine suffit-elle ?** OnlyOffice demande 4 Go de mémoire, deux
  cœurs et 2 Go d'échange. La machine a 6 cœurs, 11 Go (7 Go libres
  aujourd'hui, Overleaf compris) et 4 Go d'échange : c'est suffisant, sans
  large marge. Le disque n'est pas en cause : OnlyOffice ne garde que des
  copies de travail, les documents restent dans *Files*.
- **L'image** : `onlyoffice/documentserver`, édition communautaire,
  **version 9.4.0.1** épinglée — jamais `latest`.
- **La sauvegarde de la nuit** n'a rien à prendre : OnlyOffice ne garde
  aucun document à lui.

## 5. Une limite à connaître

**L'édition communautaire tient vingt connexions d'édition simultanées.**
Au-delà, le document s'ouvre en lecture seule. Vingt personnes à la fois
dans des documents bureautiques, c'est beaucoup pour un centre ; l'édition
payante lève la limite, si un jour elle gêne.

## 6. Ce qu'on ne fait pas

- Pas de compte OnlyOffice, pas d'entrée directe sur `office.mpstar.ma` :
  l'adresse ne sert qu'à l'éditeur ouvert depuis *Files*.
- Pas d'ouverture depuis le courrier (une pièce jointe) : on l'enregistre
  dans *Files* d'abord.
- Pas de conversion (« Enregistrer sous… » vers un autre format, un autre
  dossier) dans ce chantier.

## 7. Tranché (Sadik, 11 oct.)

1. **Qui l'a : les professeurs, le staff et le superStaff**, pour
   l'instant — les documents bureautiques pèsent sur le stockage. Les
   élèves ne voient pas *Ouvrir* ni *Nouveau › Document* ; un élève qui
   force l'adresse est refusé par le socle.
2. **Créer un document neuf** depuis *Files* : oui.
3. **L'écriture à plusieurs** sur un document partagé : oui.

Rien ne reste à trancher : le plan s'exécute.

## 8. Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | le laissez-passer | il porte qui écrit ; le socle refait la clé à chaque appel ; *voir comme* en lecture ; réservé aux professeurs, au staff, au superStaff ; épreuves |
| 2 | les verrous | réserver, prolonger, rendre un document ; un enregistrement refusé à qui ne le tient pas ; épreuves |
| 3 | le conteneur | OnlyOffice 9.4.0.1, son secret au coffre, sur le réseau du socle ; il répond à la machine seule |
| 4 | la porte | l'entrée nginx et le certificat de `office.mpstar.ma` — **Sadik, `root`**, sur le contenu préparé |
| 5 | le branchement | le socle connaît son éditeur ; *Ouvrir* paraît dans *Files* ; un `.docx` s'ouvre, s'écrit, s'enregistre |
| 6 | le document neuf | *Nouveau › Document, Classeur, Présentation* |
| 7 | recette | Word, Excel, PowerPoint ; un enregistrement après vingt minutes ; deux personnes sur un document partagé ; le quota ; un élève refusé ; téléphone et poste |

Les lots 1 et 2 sont du code du socle : ils passent par la bascule
ordinaire, avant que l'éditeur ne soit branché. Rien ne paraît dans *Files*
avant le lot 5.

## 9. Amendement — Sadik, 11 oct.

> `https://office.mpstar.ma/welcome/` doit pointer vers une page du centre :
> une présentation d'OnlyOffice et de la manière dont il est intégré à la
> plateforme. Les métriques doivent être désactivées, et toute connexion
> abusive vers la maison annulée.

**Ce qui partait du centre.** Au premier démarrage, OnlyOffice
**téléchargeait onze extensions** depuis Internet — IA, traducteur,
YouTube, Zotero, Mendeley, synonymes, voix, dictée, retouche photo (qui
charge Google Analytics), reconnaissance de texte (qui tire ses données
d'un site tiers) — et sa boutique en proposait d'autres. Ses métriques,
elles, étaient déjà éteintes.

**Ce qui change.**

- **Aucune extension** : ni téléchargée, ni proposée. L'éditeur n'en perd
  rien d'essentiel au centre.
- **Les métriques** restent éteintes, désormais dites explicitement.
- **La page d'accueil** de `office.mpstar.ma` est celle du centre : ce
  qu'est l'éditeur, qui l'a, les formats, comment il s'intègre à Files, ce
  qui ne sort pas du centre, la limite des vingt éditions.
- **Rien ne sort, deux verrous** — posés par Sadik (`root`) :
  - côté machine, un **pare-feu** : OnlyOffice ne peut ouvrir aucune
    connexion hors de son réseau, sauf vers la plateforme elle-même ;
  - côté navigateur, une **politique de contenu** : la page de l'éditeur ne
    joint qu'`office.mpstar.ma`, et seule la plateforme peut l'afficher.

| lot | | ce qui se montre |
| --- | --- | --- |
| 8 | rien ne sort | ni extension, ni boutique, ni métriques ; OnlyOffice sur son réseau à lui ; ses secrets renouvelés |
| 9 | la page du centre | `office.mpstar.ma/welcome/` |
| 10 | les deux verrous | le pare-feu de sortie et la politique de contenu — **Sadik, `root`**, sur le contenu préparé |
