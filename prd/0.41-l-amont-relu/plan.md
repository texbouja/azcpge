# 0.41 — L'amont relu

Sadik, 14 oct. 2026 : Bulwark est passé de 1.9 à 1.14 (sept versions, du
26 août au 12 oct. 2026). Le socle est un fork de 1.9.2, plus un correctif
repris à la main (GHSA-24w9, 3288589e). Ce chantier dit ce qu'on reprend de
l'amont, dans quel ordre, et ce qu'on laisse.

**Plan seul** : rien ne s'exécute avant sa lecture par Sadik.

## 1. Le principe : reprendre, pas fusionner

Une fusion de 1.14 n'est pas envisageable :

- **Les icônes** passent de Lucide à Tabler (1.11) — chaque écran du SIS et
  du LMS importe `lucide-react` ;
- **Files et le calendrier** sont réécrits (1.14), là même où le socle a le
  plus ajouté (*Partagés*, *Programmes*, l'éditeur, OnlyOffice) ;
- **L'identification** de l'amont n'est plus la nôtre (Better Auth, 0.15) :
  une bonne part de ses correctifs de session ne s'applique pas telle quelle.

On **reprend correctif par correctif** : le commit de l'amont lu, transposé
au socle, éprouvé, un commit par reprise qui nomme sa source (avis GHSA ou
numéro de l'amont). Comme pour GHSA-24w9.

Règle de la maison (rappel) : un défaut de l'amont se consigne et se
contourne ; rien ne lui est signalé ni proposé.

## 2. Les lots

### Lot 0 — l'écart mesuré

- `git fetch upstream` ; les commits de 1.9.2 à 1.14.2 relevés, par avis de
  sécurité et par fonction retenue.
- Pour chaque avis : le code visé existe-t-il encore chez nous, et sert-il ?
  En particulier les routes d'identification de l'amont
  (`/api/auth/session`, `/api/auth/stalwart-context` — cette dernière
  apparaît encore aux journaux de nginx), l'administration, les greffons,
  les thèmes.
- Sortie : un relevé (`releve.md`) — avis, touché ou non, lot qui le reprend.

### Lot 1 — le script dans le courrier HTML (1.10)

Un courrier HTML pouvait exécuter du script dans l'origine du socle : les
images `cid:` devenaient des URL `blob:` au type de l'expéditeur, et les
en-têtes de sécurité (CSP comprise) sautaient sur les chemins dont le
dernier segment porte un point. **Le plus grave** : l'origine est celle du
SIS et du LMS — un courrier reçu agirait au nom de qui le lit.

### Lot 2 — les écritures d'une autre origine (1.10, GHSA-9mvj en 1.11.1)

Une page d'une origine sœur pouvait faire écrire le navigateur. Les cookies
du socle partent vers tout `*.mpstar.ma` (même site) ; les routes du socle
(LMS, SIS) n'ont aucune garde d'origine — Better Auth ne protège que les
siennes. Une garde unique dans `proxy.ts` : toute écriture (`POST`, `PUT`,
`PATCH`, `DELETE`) sur `/api/` exige `Sec-Fetch-Site: same-origin` ou une
`Origin` égale à celle du socle, sur le chemin décodé. Exceptions nommées :
les routes appelées par un serveur (WOPI d'OnlyOffice, tâches, OIDC de
Stalwart et d'Overleaf), qui ont leur propre preuve.

### Lot 3 — ce qu'un courrier montre (1.11.1, 1.12, 1.13)

- les pièces SVG qui exécutaient du script, en vignette ou ouvertes à part ;
- le contenu distant qui passait dans les citations, l'impression, la vue
  mobile, l'aperçu `.eml`, et par des graphies que le filtre manquait ;
- les badges DMARC et DKIM qu'un expéditeur pouvait contrefaire ;
- l'avertissement d'un expéditeur non vérifié (1.13) — contre
  l'hameçonnage visant les élèves.

### Lot 4 — le poste partagé (1.13)

Se déconnecter puis se connecter sous un autre compte, dans le même
navigateur, montrait les réglages, étiquettes et modèles du précédent, et
les enregistrait chez le nouveau. C'est le cas d'une salle.

### Lot 5 — au-delà de 500 objets (le nôtre, révélé par 1.11)

Stalwart borne une lecture à `maxObjectsInGet` (500, relevé le 14 oct.).
Notre code lit les nœuds de *Files* d'un seul `FileNode/get` à `ids: null`
(`tousLesNoeuds`, `lib/lms/fichiers.ts`) : l'éditeur, les programmes, les
publications, le choix d'un classeur. Le Drive `lms` porte 171 nœuds
aujourd'hui ; au-delà de 500, les listes seraient incomplètes, sans erreur.
Une lecture par pages (`FileNode/query` puis `get` par tranches), et le
relevé de tout autre `ids: null` du socle (courrier, contacts, calendrier
côté serveur). **Urgent avant que le Drive grossisse.**

### Lot 6 — Files, refait par l'amont, repris et réconcilié (1.11 à 1.14)

Sadik, 14 oct. : **la reprise qui l'intéresse le plus** — la plus forte
au quotidien. Elle se fait avec réconciliation : l'amont pour la
structure, le socle pour ce qu'il y a mis.

**Ce que l'amont apporte** (1.9.2 → 1.14.2, mesuré) : 28 fichiers de
`components/files` (+4 638, −2 548), `stores/file-store.ts` (+222) — une
barre latérale (*Nouveau*, l'arbre, *Favoris*, *Récents*, *Partagés avec
moi*), un en-tête (fil d'Ariane, recherche, tri, liste ou grille), un
panneau de détails, les menus contextuels, le clavier ; au toucher, un
appui ouvre, un appui long sélectionne ; le zoom des images (molette,
pincement, double clic) ; les envois en notification, avec annulation ;
le choix d'un fichier (`file-picker-dialog`, la base du lot 8) ; la liste
complète au-delà de `maxObjectsInGet` côté navigateur (1.11) ; les
dossiers partagés ouverts dans les deux dispositions (1.13).

**Ce que le socle y a mis** (1.9.2 → aujourd'hui, mesuré) : 13 fichiers
(+1 016, −210) —
- le dossier virtuel *Partagés avec moi* (`_partages`, `racinesPartagees`,
  0.21) et le Drive du centre `lms` ;
- l'aperçu Markdown (`apercu-markdown.tsx`) et *Ouvrir dans l'éditeur*
  (0.32.8) ;
- *Depuis Fichiers* (`depuis-fichiers.tsx`, `lib/files/a-importer.ts`,
  `formats.ts` — imports du SIS, publications 0.13.4) ;
- `lib/files/montres.ts`, l'arbre que le serveur montre (0.13.3, 0.32.10) ;
- OnlyOffice (0.50) : parti du commit de l'amont #425 (ca7fbbe4), étendu
  (`identifiant`, `porteur`, `verrous`, `db/schema/wopi.ts`). L'amont a
  depuis ajouté `lib/wopi/origin.ts` et `revocation.ts` (fin des sessions
  d'édition à la déconnexion, 1.11.1).

**Les points de friction, connus d'avance** :
- `folder-tree-sidebar.tsx` : **retiré** par l'amont, **modifié** par le
  socle (l'entrée *Partagés*) — ce qu'il portait passe dans
  `files-sidebar.tsx` ;
- *Partagés avec moi* : l'amont a le sien, le socle le sien — **un seul**
  au bout, celui qui montre le Drive `lms` et les partages sans leurs
  parents (0.32.10) comme *Files* les montrait ;
- `wopi-editor.tsx` et `lib/wopi/` : des deux côtés ;
- `file-browser.tsx`, `files-app.tsx`, `file-preview-modal.tsx`,
  `image-preview-modal.tsx`, `eml-preview.tsx` : modifiés des deux côtés ;
- **les icônes** : l'amont en Tabler, le socle reste en Lucide (§ 3) —
  transposées une à une.

**La méthode** :
1. l'inventaire, d'abord : chaque ajout du socle à Files, nommé, avec ce
   qui l'éprouve (épreuve, recette) — la liste à rétablir ;
2. une branche ; l'arbre Files pris tel qu'il est en 1.14.2, épreuves de
   l'amont comprises ;
3. chaque ajout de l'inventaire rétabli dans la nouvelle structure, un
   commit chacun ;
4. éprouvé au téléphone (appui long, zoom, envois) et en recette, avec de
   vrais comptes : *Partagés* et le Drive `lms`, les *Programmes* en
   lecture seule, OnlyOffice (ouvrir, écrire à deux, lecture seule),
   *Ouvrir dans l'éditeur*, *Depuis Fichiers*, le quota ;
5. la bascule seulement quand l'inventaire est rétabli en entier.

### Lot 7 — la fiabilité du courrier (1.11, 1.11.1, 1.14)

- **Le push renouvelé** avant l'échéance de sept jours de Stalwart, pour
  chaque compte : un onglet ou un téléphone laissé une semaine cesse
  aujourd'hui de sonner. Le push porte nos avis (0.04.2).
- **Une liste qui ne se lit pas reste à l'écran** au lieu d'un dossier vide
  — le symptôme de l'incident du 13 oct. (`le-courrier-parait-vide`).
- Un envoi refusé dit qu'il a échoué ; une connexion coupée n'envoie plus
  deux fois.

### Lot 8 — *Joindre depuis Files* dans le compositeur (1.13)

Joindre un fichier de *Files*, partagés compris, sans le télécharger puis le
renvoyer. Le prolongement de « Fichiers, le point de rencontre » et du
*Depuis Fichiers* des publications (0.13.4).

### Lot 9 — une pièce bureautique ouverte dans OnlyOffice (1.11)

Ouvrir en lecture une pièce `.docx`, `.xlsx`, `.pptx` depuis le message.
L'amont passe par son WOPI ; le nôtre est à part (0.50) : transposer, non
reprendre.

### Lot 10 — les derniers avis (1.10, 1.11)

Le relevé les gardait pour la fin (Sadik, 16 oct.) :

- **ce que le site dit de lui sans session** (05fe7f87) : versions,
  mémoire, fonctions activées, thèmes installés — une empreinte, non un
  secret ;
- **le CSS des thèmes** (6f1cad1c) : le filtre se contournait ; seul
  `sisadmin@` installe un thème, mais tout le monde le charge ;
- **un chiffré lié à son usage** (b7f53a3a) : un laissez-passer WOPI ne
  peut plus servir de cookie, ni l'inverse.

L'administration de Bulwark elle-même n'est pas touchée : seul le rôle
`admin` du socle (`sisadmin@`, derrière son second facteur) y entre, la
porte au mot de passe étant fermée depuis 0.15.2 (relevé, même date).

### Plus tard, chacun son chantier

- ~~**La recherche globale** (1.10)~~ — **non reprise** (Sadik, 14 oct.) :
  fédérée depuis le navigateur, sans index à elle, elle ne voit ni le SIS
  ni le LMS, et ne cherche dans *Files* que les noms. La recherche utile
  est celle du LMS : un chantier à part, plus tard (journal, même date).
- **L'absence** refaite (1.13) : la période, la réponse, le renvoi, les
  expéditeurs internes ou externes.
- **Le calendrier** : heures de travail (8 h – 20 h), éditeur rapide sur un
  créneau, tâches au mois (1.11.1, 1.13, 1.14).
- **Les règles** créées depuis le menu d'un message (1.12), pour la
  scolarité.

## 3. Ce qu'on ne reprend pas

- *Mountain View* (la disposition façon Gmail), *Bulwark Lite*, les codes
  de vérification en pastille, la copie vers un autre compte, la
  sauvegarde chiffrée de la liste des comptes ;
- la connexion par jeton d'accès, les fournisseurs OAuth multiples :
  l'identité est au socle ;
- le passage aux icônes Tabler.

## 4. À trancher

1. ~~**L'ordre**~~ — **tranché** (Sadik, 14 oct.) : les lots 1 à 5 en
   priorité ; puis Files (lot 6), puis les lots 7 à 9.
2. ~~**Le Files refait de 1.14**~~ — **tranché** (Sadik, 14 oct.) : repris,
   avec réconciliation — le lot 6.
3. ~~**L'AGPL, section 13**~~ — **tranché** (Sadik, 14 oct.) : le socle est
   sous AGPL ; le dépôt GitHub deviendra public le moment venu.
   `SOURCE_CODE_URL` (*Paramètres › À propos*) le désignera alors.

## État — clos le 16 oct. 2026

Les onze lots sont en ligne. Repris de l'amont, ou transposés là où le
socle a refait le code (le WOPI, la session, les réglages) : les avis de
sécurité qui visaient du code servi ici, Files de 1.14.2 avec tout ce que
le socle y avait mis (recette de Sadik), la fiabilité du courrier, *Joindre
depuis Files*, les pièces bureautiques dans OnlyOffice. Écartés, avec leur
raison au journal : la recherche globale, Bulwark Lite, l'administration de
Bulwark (sa porte au mot de passe est fermée depuis 0.15.2).

Restent à éprouver avec de vrais comptes : un envoi à une adresse
inexistante, un onglet ouvert plus d'un jour (le push), *Joindre depuis
Files* et une pièce `.docx` au téléphone.
