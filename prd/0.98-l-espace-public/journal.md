# 0.98 — Journal

## 13 déc. 2026

- **Question.** L'en-tête de la publication : celui du livret (« Stage
  intensif · Centre d'excellence académique de Bouznika »), ou
  « Concentration, Centre Al Zahrawi » ? Sadik : celui du livret. Le
  centre de Bouznika est lui-même né de la collaboration du ministère et
  de la Fondation ; il est en construction, et Al Zahrawi n'a fait que
  prêter ses locaux.
- **Question.** Un texte *Sur site* pour la publication, ou ses PDF seuls ?
  Sadik : un brouillon de l'agent, qu'il relit.
- **Question.** Où vit le contenu : un dépôt git local sur la machine, ou
  un dossier de Files ? Sadik : un dépôt git local.
- **Contradiction.** `prd/0.95-les-discussions/nginx/3-mpstar.ma` porte
  `/.well-known/matrix/client` ; le site posé, non. Hors du périmètre : le
  chantier n'en dépend pas.
- **Chemin écarté.** Reprendre la liseuse React du socle : elle tient à
  ses marque-pages en base, à next-intl et à `apiFetch`. La liseuse
  publique s'écrit à part, sur le modèle de `livre/lire.js`.
- **Chemin écarté.** Déplacer la racine de nginx vers un dossier neuf :
  `livre` et le chemin de son compteur la suivraient. La racine reste, et
  passe à `ubuntu`.
- **Chemin écarté.** Le livret de `raw/` d'un sixième enseignant
  (« réserve ») : le livret n'en porte rien ; il n'est pas publié.
- **Question.** Le cinquième enseignant : le livret l'appelle « M. Essalhi »,
  ses deux sujets « K. Essalhioui », son dossier dans `raw/`
  `essalhiouikaram`. La publication suit le livret en attendant Sadik.
- **Chemin écarté.** Colorer les blocs de code par deux `HighlightStyle`
  (clair, sombre) : le second ne vaut que sous `EditorView.darkTheme`, qu'il
  faudrait suivre à chaque bascule. `classHighlighter` pose des classes, que
  la feuille colore sous `.dark`.
- **Question.** *Sur site* : le texte de la publication ? Sadik : le
  libellé qu'une publication place sur un document Markdown pour en
  ouvrir le rendu.
- **Chemin écarté.** Le texte *Sur site* au corps de `publication.md` :
  c'était un texte par publication, là où le LMS en a un par document. La
  fiche n'a plus de corps ; un texte est un document `.md` de la
  publication.
- **Question** (réponse). Sadik : les noms se prennent dans les documents
  originaux (`raw/`). Les cinq enseignants s'y nomment en entier ; le
  cinquième est Karam Essalhioui, que le livret compilé écrit « Essalhi ».
- **Contradiction.** Le plan voulait la racine de `mpstar.ma` à `ubuntu` :
  elle était à `www-data`. Sadik l'a rendue (`chown -R`) ; le site s'y
  construit depuis, `livre/` intact (sommes de contrôle avant et après).
- **Question** (réponse). *Sur site*, encore : Sadik, 13 déc. — c'est le
  libellé du lien vers le rendu Markdown d'un document ; **chaque sujet**
  doit avoir le sien. La présentation du stage va sur une page d'accueil
  de la publication, avec le livret à télécharger (sans la liseuse) et un
  lien vers la page du programme.
- **Chemin écarté.** La présentation comme document *Sur site* de la page
  du programme : Sadik la veut hors de cette page.
- **Chemin écarté.** Importer un dossier dans l'Overleaf de Sadik (le
  projet `condec`, à sa demande) par `docker exec overleaf node …` seul :
  l'historique refuse les fichiers (401, « jwt missing »), l'environnement
  du service web n'étant pas celui d'un `exec`. Ce qui marche : le zip
  dans le conteneur, puis `ProjectUploadManager.createProjectFromZipArchiveWithName`
  lancé comme le service — `source /etc/container_environment.sh; source
  /etc/overleaf/env.sh; /sbin/setuser www-data node …`. Les deux essais
  échoués ont laissé deux projets, effacés par `ProjectDeleter`.
- **Chemin écarté** (13 déc.). Les lignes qui sortent de la page au
  téléphone (38, dans les sujets du stage) par `\emergencystretch=3em`
  dans le préambule du livret : 9 → 7 sur les quatre sujets les plus
  touchés. Ce sont des formules sans point de coupure ; elles se
  reprennent une à une dans le texte.
- **Chemin écarté** (13 déc.). Reprendre ces formules en recopiant la
  mise en page des anciens PDF : des `\qquad` posés à la main au point de
  coupure, et une macro `\telmath` qui centrait au téléphone une formule
  en ligne. Refusé par Sadik : les anciens PDF ne sont pas un étalon, et
  la classe a ses outils. Reprises par le sens : une chaîne de relations
  en `\<\al{} … &= … \\ &= … \>`, une longue somme en `\compactbreak`
  (dont le `\\` mange l'espace qui le précède en format large : le
  séparateur se garde par `\qquad{}\\`), une formule en ligne reformulée
  ou posée en formule centrée. `\compactsplit` ne s'emploie pas dans
  `\< \>` (« split won't work here » au téléphone, `&` mal placé ailleurs).
