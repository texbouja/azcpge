# Relevé — l'écart de sécurité avec l'amont (lot 0, 15 oct. 2026)

De Bulwark 1.9.2 (le fork) à 1.14.2 : 739 commits. Ceux qui corrigent une
faille, un par un : le code visé est-il chez nous, sert-il, et quel lot le
reprend. « Touché » : le socle a modifié au moins un des fichiers — la
reprise se fait à la main, non par `cherry-pick`.

Constats sur le site en ligne, de l'extérieur, le 15 oct. :

- **les chemins à point n'ont pas de CSP** (`/fr/files/rapport.pdf`,
  `/fr/mail/message/x.eml` : aucun en-tête `Content-Security-Policy` ;
  `/fr/mail/folder/inbox`, `/fr/lms` : présent) — GHSA-xvjh s'applique ;
- **le bac à sable des greffons est servi** (`/plugin-sandbox` : 200), sans
  aucun greffon installé — GHSA-96cx s'applique ;
- `POST /api/auth/stalwart-context` rend `{"ok":true}` à un faux jeton, mais
  ne pose rien : depuis 0.15.1, la route est vide en mode socle ;
  `POST /api/auth/session` rend 404 ; `/api/settings` ne lit qu'au nom de la
  session de Better Auth — les failles d'identification de l'amont visent
  du code qui ne sert plus ;
- télémétrie de Bulwark : `off`.

## Lot 1 — le script dans le courrier HTML

| Avis / commit | Objet | Chez nous | Touché |
| --- | --- | --- | --- |
| GHSA-xvjh, 9bc54a4e | en-têtes de sécurité sur les chemins à point ; `cid:` neutralisés | **s'applique** (constaté) | 3 / 5 |

## Lot 2 — les écritures d'une autre origine, et les cadres

| Avis / commit | Objet | Chez nous | Touché |
| --- | --- | --- | --- |
| GHSA-9mvj, 9b9b4f7e | écritures d'une autre origine sur `/api/` | **s'applique** : les routes du socle n'ont aucune garde | 6 / 10 |
| GHSA-qvr9, e908aee9 | requêtes d'un autre site sur `/api/auth/*` | partiel : routes de Bulwark vides en mode socle ; à fondre dans la garde de 9b9b4f7e | 11 / 13 |
| GHSA-96cx, d5c09965 | bac à sable des greffons lié à sa fenêtre | **s'applique** (servi) | 1 / 2 |
| 02703d8b, e7dc9927, 3ac6c25c | cadres : pages introuvables, administration, `frame-src` des sous-domaines | s'applique | 1 chacun |

## Lot 3 — ce qu'un courrier montre

| Avis / commit | Objet | Chez nous | Touché |
| --- | --- | --- | --- |
| 13b2ea3d, ad84588f | pièce SVG : vignette et aperçu sans script | s'applique | 1 / 1, 3 / 5 |
| 0ccb5334 | favicons des expéditeurs en images inertes | fichier absent : à vérifier | 0 / 1 |
| c20527cc, 809db3b3, 928633d0 | contenu distant : aperçu `.eml`, vue mobile, impression | s'applique | 0, 2, 2 |
| 6e94b1a3 | liens d'une image-map sans `window.opener` | s'applique | 2 / 3 |
| 8f7124c8 | badges DMARC / DKIM non contrefaisables | s'applique | 1 / 2 |
| f0aa0eed, 012fe6ed, bdd79648 | désabonnement `mailto:`, `winmail.dat`, nom d'expéditeur cité | s'applique | 0 |
| 53a6670e (GHSA-w38p) | CR/LF des accusés de lecture | s'applique | 0 |
| e0bfdfa4 | données d'une règle qui sortent dans le script Sieve | s'applique | 0 |

## Lot 4 — le poste partagé

| Avis / commit | Objet | Chez nous | Touché |
| --- | --- | --- | --- |
| 1829bd8e | réglages du compte précédent à la connexion suivante | s'applique | 2 / 3 |
| 47342e9e | restes des comptes à la déconnexion | s'applique | 3 / 5 |
| 204cd099 | sessions d'édition OnlyOffice closes à la déconnexion | s'applique — WOPI repris de l'amont puis étendu (0.50) | 4 / 5 |
| dd796d73 | téléchargements WOPI en pièces jointes inertes | s'applique | 1 / 1 |
| 0040e5da | stockage des greffons par compte | sans greffon installé : faible | 1 / 3 |

## Sans objet, ou faible, chez nous

| Avis / commit | Pourquoi |
| --- | --- |
| e055ee82 (GHSA-wxcm), a2253982, 3f01e943, 49e8d08c, 32b2afee | identification de Bulwark : remplacée par Better Auth (0.15) ; routes vides en mode socle |
| b7f53a3a (GHSA-cqqx) | un jeton WOPI présenté comme cookie de contexte : le cookie ne se lit plus en mode socle — faible, repris pour le principe : **lot 10** |
| 32280b9c (GHSA-7pj2), 1f19796c (GHSA-j867), 76154187 (GHSA-v6hr), 034ee270 | administration de Bulwark — **sans objet** (16 oct.) : la porte au mot de passe est fermée (0.15.2, la route rend 404), seul le rôle `admin` du socle entre, derrière son second facteur ; aucun serveur au choix ; l'installation est faite |
| 05fe7f87 | ce que le site dit sans session (`/api/health?detailed`, `/api/admin/policy`, `/api/plugins`, `/api/config`) — constaté le 16 oct. : **lot 10** |
| 6f1cad1c | CSS des thèmes : servi (thèmes de l'administration) — l'administrateur seul en installe, tout le monde les charge : **lot 10** |
| 5d017fd2, 4bbcf9cd | garde SSRF élargie (abonnements iCal) ; télémétrie `off` |
| f98779b0 | permissions des greffons : aucun greffon |

## Ordre retenu

Lot 1, puis lot 2 (garde d'origine et bac à sable d'abord), lot 3, lot 4 ;
l'administration de Bulwark en dernier.
