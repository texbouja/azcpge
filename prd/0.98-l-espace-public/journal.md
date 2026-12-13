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
