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

Puis, le même jour :

> « Laisser à l'élève la possibilité de choisir lui-même l'enseignant qu'il
> veut, à l'image de l'encadrement TIPE. Pour un même organisme auquel sont
> destinées les candidatures, un élève peut avoir besoin de plusieurs
> lettres de recommandation. Il faut donc leur laisser la possibilité de
> faire autant de demandes que nécessaire. »

> « Dans la mesure où les modèles seront presque communs pour un prof donné
> (que la direction fournira), y a-t-il moyen de générer dans la plateforme
> un dérivé qui contienne le nom de l'élève ayant fait la demande ? »

Un domaine à lui, comme le TIPE : il prend le numéro suivant de la suite
`0.9x`. Sadik a laissé à l'agent les arbitrages restants (§ 7).

## 1. Les mots

- **L'organisme** : à qui la lettre est adressée — une école, une
  université, un programme. La direction en tient la liste.
- **Le modèle** : un fichier Word (`.docx`) que la direction dépose. Il
  peut viser un organisme, un enseignant, les deux, ou aucun.
- **La demande** : un élève, un enseignant, un organisme. Elle naît de la
  direction ou de l'élève.
- **La lettre** : ce que la demande devient une fois acceptée — un
  document Word, à l'enseignant, tiré du modèle et déjà rempli au nom de
  l'élève.

## 2. Le déroulé

**Seuls les élèves de deuxième année** sont concernés (Sadik, 12 déc.) :
la direction ne demande une lettre que pour eux, et seuls eux peuvent en
demander. Un élève de première année voit l'écran *Recommandations*, vide
et sans bouton.

### Deux façons de demander

**La direction demande.** Elle choisit l'élève, l'enseignant, l'organisme
et, si elle le veut, une date limite. La lettre naît aussitôt : la
direction n'a pas à attendre l'accord de l'enseignant.

**L'élève demande**, comme pour l'encadrement TIPE (0.90.2). Il choisit
l'organisme, puis l'enseignant, et peut ajouter une précision (le
programme, la formation visée) et une date limite. **L'enseignant
accepte ou décline.** Accepter fait naître la lettre ; décliner rend la
demande à l'élève, qui peut en adresser une autre à un autre enseignant.

- **Autant de demandes qu'il faut.** Un élève peut demander plusieurs
  lettres pour le même organisme, à des enseignants différents ou au même
  enseignant pour des programmes différents. Rien ne les limite.
- **Tout enseignant du centre** peut être demandé. Ses enseignants de
  l'année paraissent d'abord ; ceux des années précédentes, puis tous les
  autres, ensuite. Un élève de MP peut ainsi demander une lettre à son
  professeur de MPSI.
- **L'élève peut retirer une demande** tant que l'enseignant n'a pas
  répondu.
- **La direction voit toutes les demandes.** Elle ne répond pas à la
  place de l'enseignant : l'élève lirait *acceptée* une demande que le
  professeur n'a pas vue (Sadik, 12 déc.). Elle peut la réattribuer à un
  autre enseignant, ou la retirer.

### La lettre, de sa naissance à sa remise

1. **La lettre naît déjà remplie.** La plateforme prend le modèle qui
   convient (§ 3) et le copie en remplaçant ses champs par le nom de
   l'élève, sa classe, l'organisme, etc. (§ 4). Elle la range dans le
   dossier de l'enseignant.
2. **L'enseignant écrit la lettre.** Dans *Recommandations*, *Écrire*
   l'ouvre dans l'éditeur de documents (OnlyOffice, déjà en place). Il la
   modifie à son gré, tout compris : les champs remplis ne sont plus que
   du texte. Il y revient autant qu'il veut.
3. **L'enseignant remet la lettre.** *Remettre* fige la lettre : la
   plateforme en fait un **PDF**, avec le moteur de l'éditeur, pour un
   rendu fidèle au document.
4. **L'élève télécharge le PDF.** Il voit ses lettres remises (organisme,
   enseignant, date) et télécharge chacune en PDF. Le dossier de
   candidature se fait ensuite hors de la plateforme.
5. **Une lettre remise peut être reprise.** L'enseignant la *rouvre*, la
   corrige et la remet de nouveau. Le nouveau PDF remplace l'ancien, et
   l'élève est averti. Tant qu'elle est rouverte, l'élève garde le PDF
   précédent.

## 3. Les modèles

La direction les dépose dans un onglet *Modèles*. Un modèle porte un nom
et peut viser :

- **un enseignant** : sa lettre type, celle qu'il emploie pour tous ;
- **un organisme** : l'en-tête, l'adresse, la formule qu'il attend ;
- **les deux**, ou **aucun** : le modèle général du centre.

**La demande prend le modèle le plus précis** : celui de cet enseignant
pour cet organisme, sinon celui de l'enseignant, sinon celui de
l'organisme, sinon le modèle général. Sans aucun modèle, la demande ne
peut pas naître : l'écran le signale à la direction.

À l'acceptation, l'enseignant peut choisir **un autre modèle** que celui
proposé.

## 4. Le dérivé au nom de l'élève

Réponse à la question de Sadik : **oui.** Les modèles de la direction
(dossier du 12 déc. : huit lettres pour l'ENS Paris-Ulm, Sélection
internationale Sciences — trois de mathématiques, trois de physique, deux
d'informatique, une par enseignant) marquent déjà ce qui change d'une
lettre à l'autre **entre crochets** : `[Prénom NOM élève]`, `[date]`,
`[Nom de l’établissement]`, `[Prénom NOM professeur]`. La plateforme
reprend cette écriture telle quelle : en copiant le modèle, elle remplace
chaque champ qu'elle connaît, et l'enseignant reçoit une lettre déjà au
nom de l'élève.

| champ | ce qu'il devient |
| --- | --- |
| `[Prénom NOM élève]` (ou `[Nom de l’élève]`, `[Élève]`) | Sami ADIB |
| `[Prénom]`, `[Nom]` | le prénom ; le nom |
| `[Classe]`, `[Niveau]`, `[Année]` | MP*, MP, 2026-2027 |
| `[Organisme]`, `[Précision]` (ou `[Programme]`) | l'organisme ; la précision de la demande |
| `[Prénom NOM professeur]` (ou `[Enseignant]`) | le nom de l'enseignant |
| `[Matière]` | sa matière dans la classe de l'élève |
| `[date]` | le jour de la copie, en toutes lettres : 12 décembre 2026 |
| `[Nom de l’établissement]` | l'établissement de l'élève : CPGE Al Zahrawi ou CPGE Abulcasis (§ 4 bis) |

Les libellés se lisent sans tenir compte des majuscules, des accents ni de
l'apostrophe. La mise en forme du champ (gras, police, taille) passe au
texte qui le remplace. **Un crochet que la plateforme ne connaît pas reste
tel quel**, visible dans la lettre, pour que l'enseignant le corrige ; de
même un champ connu sans valeur (l'établissement d'un élève qui n'en a
pas). L'onglet *Modèles* montre, pour chaque modèle, les champs qu'il
porte, et signale ceux qu'il ne connaît pas.

La plateforme ne connaît pas le genre des élèves : les modèles du centre
l'écrivent au masculin (« cet élève », « lui permettre ») ; l'enseignant
l'accorde.

## 4 bis. Les deux établissements

Sadik, 12 déc. : le centre réunit deux institutions dans les mêmes locaux,
**CPGE Al Zahrawi** et **CPGE Abulcasis**, sans séparation pédagogique. En
principe Al Zahrawi tient la MP* et la MPSI1, Abulcasis les autres classes ;
mais un élève inscrit à Abulcasis peut suivre la MP* en deuxième année sans
cesser d'être d'Abulcasis. **L'établissement est donc celui de l'élève, non
celui de sa classe** : il se pose sur l'élève, une fois, et la lettre signe
de son nom.

- **L'affiliation fait foi, non la classe suivie** : celle du fichier du
  conseil de classe du premier trimestre (12 déc.). Est d'Al Zahrawi
  l'élève affilié en *MP\** ou en *MPSI 1* : 24 en MP\*, 24 en MPSI1 ;
  sept élèves qui suivent la MP\* sont d'Abulcasis. Tout autre élève, les
  ECS comprises, est d'Abulcasis. Le fichier ne sert qu'à cela.
- L'onglet *Établissements* montre le nom officiel de chacun, que la
  direction corrige, et ses élèves de l'année.

## 5. Qui fait quoi

| | modèles, organismes | demander | répondre | écrire, remettre, rouvrir | lire la lettre (Word) | télécharger le PDF |
| --- | --- | --- | --- | --- | --- | --- |
| la direction, l'administration (`staff`, Sadik, 12 déc.), `sisadmin@` | gérer | pour tout élève | — (réattribue) | — | toutes | toutes |
| l'enseignant | — | — | les siennes | **les siennes** | les siennes | les siennes |
| l'élève | — | **pour lui** | — | — | **jamais** | **les siennes, remises** |

L'élève ne voit jamais la lettre en cours d'écriture, ni le fichier Word.
Un enseignant ne voit rien des lettres de ses collègues.

## 6. Les écrans

*SIS › Scolarité › Recommandations*, un seul écran, qui montre à chacun ce
qui le concerne :

- **la direction** : la liste des demandes et des lettres (élève, classe,
  enseignant, organisme, date limite, état), filtrable par classe,
  enseignant, organisme et état ; *Demander une lettre* ; les onglets
  *Modèles* et *Organismes* ;
- **l'enseignant** : les demandes qui l'attendent (*Accepter*,
  *Décliner*), puis ses lettres (*Écrire*, *Remettre*, *Rouvrir*, *Word*,
  *PDF*). Le PDF est la lettre courante, convertie sans être remise : à
  l'ENS, l'élève donne l'adresse de ses encadrants et la plateforme de
  l'organisme envoie au professeur le lien où il dépose lui-même sa lettre
  (Sadik, 12 déc.) ;
- **l'élève** : *Demander une lettre*, ses demandes et leur état, ses
  lettres remises (*Télécharger*) ; sous le nom du professeur, une fois la
  demande acceptée, son adresse externe — celle que les plateformes des
  organismes demandent (Sadik, 12 déc.) ;
- **l'administration** (`staff`) : le même écran que la direction, en
  écriture (Sadik, 12 déc.).
- **sous chaque demande, des *Commentaires*** (Sadik, 13 déc.) : un fil
  entre l'élève et l'enseignant de la demande, et eux seuls — la direction
  n'y entre pas, comme au TIPE. Chaque message avise l'autre par
  courrier ; l'enseignant modère. Une demande réattribuée passe, fil
  compris, au nouvel enseignant.

Les états : *demandée*, *déclinée*, *à écrire*, *remise*, *rouverte*.

L'écran suit la règle de la maison : des intitulés et des boutons, sans
phrase qui explique. Il se vérifie sur un téléphone avant d'être dit
livré.

## 7. Les arbitrages (tranchés par l'agent, 12 déc.)

| question | choix | pourquoi |
| --- | --- | --- |
| reprendre une lettre remise | l'enseignant la rouvre et la remet ; le nouveau PDF remplace l'ancien ; l'élève est averti | une faute de frappe découverte tard ne doit pas passer par la direction |
| champs à la copie | oui (§ 4) | c'est la question de Sadik |
| l'administration | gère comme la direction, lettres comprises | Sadik, 12 déc. : « le même écran que la direction, y compris en édition » ; elle lisait d'abord la liste seule |
| qui l'élève peut demander | tout enseignant du centre, les siens d'abord | une lettre se demande souvent au professeur de l'an passé |
| plusieurs demandes | sans limite, y compris au même enseignant pour le même organisme | Sadik : « autant de demandes que nécessaire » |
| les avis | l'enseignant reçoit une tâche dans *Mes tâches* (répondre, puis écrire ; échéance : la date limite) ; l'élève est averti quand on répond à sa demande et à chaque remise, sur la cloche et par courrier | la remise est le seul moment où l'élève a quelque chose à faire |
| les modèles | la direction seule les dépose | Sadik : « que la direction fournira » |
| la date limite | facultative ; dépassée, la lettre se signale à l'enseignant et à la direction, sans rien bloquer | une candidature tardive reste possible |

## 8. Où vivent les fichiers

- **Les modèles** : dans le Drive du centre (0.21), un dossier
  `recommandations/Modèles/`, que la direction modifie aussi depuis
  *Files* ; la plateforme lit toujours la version courante.
- **Les lettres** : dans le *Files* de l'enseignant, comme ses
  publications depuis 0.42 (lot 10.4) — `Recommandations/<année>/`, un
  fichier par lettre, nommé `NOM Prénom — Organisme.docx`, et son PDF à
  côté une fois remise. Le dossier est partagé en lecture à la direction.
  L'enseignant les retrouve dans *Files* comme dans l'écran.

L'élève n'entre dans aucun de ces dossiers : le PDF lui est servi par
l'écran, sous son nom seul.

## 9. Ce qu'on ne fait pas

- **Pas d'envoi à l'organisme** : l'élève joint le PDF à son dossier, hors
  de la plateforme.
- **Pas de signature électronique** : la lettre porte ce que l'enseignant
  y met (une signature scannée collée dans le document, par exemple).
- **Pas d'éditeur de modèles** : un modèle se prépare dans Word et se
  dépose.
- **Pas de plafond** de demandes, par élève ou par enseignant.

## 10. Lots

1. **Le dérivé** : la copie du modèle aux champs remplis (§ 4), éprouvée
   sur les huit modèles du centre, et sur des champs que Word coupe en
   morceaux en les enregistrant.
2. **Organismes et modèles** : l'écran *Recommandations* et son onglet
   *Modèles* ; la liste des organismes ; déposer un `.docx`, le nommer,
   viser un enseignant ou un organisme, le retirer (avec confirmation) ;
   ses champs ; les établissements (§ 4 bis). Direction seule. À az, les
   huit modèles posés avec leurs enseignants, les élèves rattachés à leur
   établissement.
3. **La demande de la direction** : la lettre naît dans le dossier de
   l'enseignant ; la liste de la direction ; les droits de l'écran.
4. **La demande de l'élève** : demander, retirer ; l'enseignant accepte
   (et choisit au besoin un autre modèle) ou décline ; la direction
   réattribue.
5. **L'écriture et la remise** : *Écrire* ouvre la lettre dans l'éditeur ;
   *Remettre* en tire le PDF ; *Rouvrir* ; la liste et le téléchargement de
   l'élève.
6. **Les avis** : les tâches de l'enseignant, les avis de l'élève, la date
   limite dépassée. Une demande de la direction n'avertit l'élève qu'à la
   remise : il n'avait rien demandé, il n'attend pas de réponse.
7. **Le tutoriel** : « Demander une lettre de recommandation » (élève, et
   direction), « Écrire une lettre de recommandation », « Préparer un
   modèle de lettre ». Un seul article, *Les lettres de recommandation*,
   tâche par tâche (élèves, professeurs, direction et administration),
   captures au téléphone par les comptes de recette ; posé en brouillon au
   nom de Sadik, qui le relit et le publie.
8. **Clore** (Sadik, 20 déc. : « Maintenant que le délai des demandes est
   dépassé il n'y a aucune raison que les profs continuent de le voir dans
   leurs tâches ») : un état `close`. La direction clôt une demande en
   cours (*demandée*, *à écrire*, *rouverte*), ou d'un geste toutes celles
   que ses filtres montrent, avec confirmation. Une demande close sort des
   tâches de l'enseignant ; rien ne s'efface — la lettre née reste chez
   lui — et *Rétablir* lui rend l'état que sa lettre dit.
   Recette du 20 déc. au téléphone (390 px) et au bureau, par les comptes
   de recette, filtrés sur la classe *Recette* : clore, clore d'un geste,
   rétablir ; les tâches de l'enseignant tombent de 2 à 0. Détruite ensuite.

Chaque lot se vérifie sur téléphone avant d'être dit livré.
