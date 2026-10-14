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

### Lot 6 — la fiabilité du courrier (1.11, 1.11.1, 1.14)

- **Le push renouvelé** avant l'échéance de sept jours de Stalwart, pour
  chaque compte : un onglet ou un téléphone laissé une semaine cesse
  aujourd'hui de sonner. Le push porte nos avis (0.04.2).
- **Une liste qui ne se lit pas reste à l'écran** au lieu d'un dossier vide
  — le symptôme de l'incident du 13 oct. (`le-courrier-parait-vide`).
- Un envoi refusé dit qu'il a échoué ; une connexion coupée n'envoie plus
  deux fois.

### Lot 7 — *Joindre depuis Files* dans le compositeur (1.13)

Joindre un fichier de *Files*, partagés compris, sans le télécharger puis le
renvoyer. Le prolongement de « Fichiers, le point de rencontre » et du
*Depuis Fichiers* des publications (0.13.4).

### Lot 8 — une pièce bureautique ouverte dans OnlyOffice (1.11)

Ouvrir en lecture une pièce `.docx`, `.xlsx`, `.pptx` depuis le message.
L'amont passe par son WOPI ; le nôtre est à part (0.50) : transposer, non
reprendre.

### Plus tard, chacun son chantier

- **La recherche globale** (1.10) : courrier, contacts, calendrier, fichiers ;
  et peut-être le SIS et le LMS — à penser avec eux, pas à côté.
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

1. **L'ordre** : les lots 1 à 5 d'abord (sécurité, puis la borne des 500),
   avant toute fonction. D'accord ?
2. **Le Files refait de 1.14** (arbre, fil d'Ariane, panneau de détails,
   clavier, appui long au toucher, zoom des images, envois avec
   annulation) : le reprendre, au prix d'une réconciliation avec ce que le
   socle y a mis, ou n'en prendre que des morceaux (le zoom, la
   progression des envois) ?
3. **L'AGPL, section 13** : servir une version modifiée à des utilisateurs
   par le réseau oblige à leur **offrir** le code source correspondant — pas
   à le publier. Le dépôt restant privé (Sadik, 14 oct.), une voie possible :
   l'archive des sources de la version en service, téléchargeable par les
   comptes du centre (*Paramètres › À propos*, que l'amont prévoit par
   `SOURCE_CODE_URL`), ou remise sur demande. Le choix, et sa lecture
   juridique, sont à Sadik — l'agent ne tranche pas un point de droit.
