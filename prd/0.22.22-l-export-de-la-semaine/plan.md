# 0.22.22 — L'export de la semaine

Sadik, 13 déc. 2026 : « J'aimerai avoir une fonction d'export xlsx dans le
colloscope, onglet semaine. La direction commence à compter sur la
plateforme pour la gestion des colles et cela lui facilitera la tâche de
pouvoir récupérer les données de la semaine. D'habitude elle prépare un
document qu'elle distribue à tous les profs (qui n'utilisent pas tous la
plateforme) chaque semaine sur le modèle du fichier attaché. Si possible de
formater l'export xlsx selon le même modèle. Seules les colles sont
concernées. La direction pourra compléter les simulations sur le fichier
xlsx. »

## Ce qui était

L'onglet *Semaine* du colloscope montre les colles d'une classe, jour par
jour. La direction refaisait à la main, chaque semaine, le planning de
toutes les classes : « Planning Colles et Simulations — Semaine du … », une
ligne par colle, rangé par enseignant.

## Ce qu'on fait

- **Un bouton *Exporter*** dans l'onglet *Semaine* du colloscope des
  colles — le menu commun des exports (télécharger, enregistrer dans
  Fichiers, ouvrir dans OnlyOffice). Le colloscope des simulations n'en a
  pas : la direction les ajoute dans le fichier.
- **Toutes les classes**, pas celle qu'on regarde : le planning de la
  direction est celui du centre. La semaine est celle de l'onglet.
- **Le modèle de la direction**, colonne pour colonne : *Semaine, Matière,
  Enseignant, Classe, Groupe, Type, Date, Jour, Début, Fin, Salle, Candidat
  principal (Oral), Candidat associé (écrit)*. Le type vaut « Colle » ; les
  deux colonnes de candidats restent vides, pour les simulations qu'elle
  ajoutera. Rangé par enseignant, puis par jour et par heure.
- **Ce qui a lieu seulement** : une colle annulée pour la semaine, tombée
  en vacances ou remplacée par un devoir n'y figure pas ; une colle
  reprogrammée y est à sa nouvelle place, avec son colleur de la semaine.
- **La présentation du modèle** : l'en-tête foncé en blanc gras, les lignes
  alternées, l'enseignant en gras, « Simulation » en rouge dans la colonne
  *Type* — y compris sur les lignes que la direction ajoutera, et les
  lignes alternées se tiennent après un tri ou une insertion.
- **L'enseignant par son nom**, en capitales : la plateforme ne garde pas
  la civilité (« M. », « MME » du modèle). Deux colleurs de même nom dans
  la semaine prennent leur prénom.
- **Qui l'obtient** : qui voit le colloscope. Le planning est un emploi du
  temps, pas des notes.

## Ce qu'on ne fait pas

- Les simulations dans le fichier : elles restent à la direction, comme
  elle l'a demandé.
- La civilité : elle ne se garde nulle part (décision du 26 sept.).

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 | le bouton *Exporter* de l'onglet *Semaine*, et le fichier au modèle |
