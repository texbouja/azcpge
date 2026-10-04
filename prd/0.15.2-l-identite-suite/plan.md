# 0.15.2 — L'identité, suite

Le troisième chantier de l'ordre de 0.40 (plan 0.40, § 8). Il reprend les
constats de l'identité que l'audit a laissés ouverts : **B1, B3, B4, B5** et
**J3** (`prd/0.40-audits-avant-prod/releve.md`). B2 et B6 sont réglés depuis
le 3 oct.

## 1. Tranché (Sadik, 3 oct.)

1. **B1** — seul `sisadmin` ouvre le tableau de bord de Bulwark.
2. **B4** — le TOTP est obligatoire pour `admin`, `superStaff` et `staff`.
3. **B4, revu (4 oct.)** — le TOTP n'est nécessaire à ces rôles que
   **lorsqu'ils lient leur compte Google** : une connexion par Google
   contourne le TOTP, et c'est elle qu'il faut garder. Il ne conditionne pas
   la clôture du chantier.

## 2. Ce qui existe (relevé du 4 oct.)

- **Le tableau de bord a deux portes** (`app/api/admin/auth/route.ts`) :
  - la connexion automatique de qui porte le rôle `admin` dans le socle
    (`estAdminApplicatif`, mode `STALWART_ADMIN_ACCESS`) ;
  - **un mot de passe partagé** (`lib/admin/password.ts`), actif en ligne
    (`/api/admin/auth` → `enabled: true`), sans second facteur.
- **Le second facteur du socle** : Better Auth, greffon `twoFactor` (TOTP,
  codes de secours), clés d'accès (`passkey`), Google lié. Rien n'en exige
  aucun. Le TOTP se pose dans *Paramètres › Sécurité*.
- **Les cinq comptes concernés** — 1 `admin`, 3 `superStaff`, 1 `staff` —
  n'ont **ni TOTP, ni clé d'accès, ni Google lié**.
- **Une connexion par Google ne passe pas par le TOTP** : le greffon
  `twoFactor` ne défie que la connexion par mot de passe.
- **Le bannissement du socle** (`lib/identite/bannissement.ts`) : cent
  échecs par jour et par adresse bannissent l'adresse un jour — les seuils de
  Stalwart, recopiés. Better Auth limite aussi le débit (30 tentatives par
  minute sur la connexion). Rien ne compte les échecs **par compte** : une
  attaque répartie sur plusieurs adresses n'est jamais freinée.
- **Stalwart** n'expose plus de mot de passe sur le web depuis le 3 oct. ;
  restent les mots de passe d'application, sur IMAP et SMTP (ports publics),
  sous son propre bannissement (le même seuil).
- **HSTS** : absent de `az.mpstar.ma`. Le socle pose déjà ses en-têtes de
  sécurité (CSP, `X-Frame-Options`…) : HSTS peut être l'un d'eux, sans
  toucher à nginx.
- **L'envoi de greffons et de thèmes** (`pluginsUploadEnabled`) vaut `true`
  par défaut dans la politique de Bulwark (`lib/admin/types.ts`), alors que
  les greffons sont éteints.

## 3. Le modèle

### 3.1 B1 — le tableau de bord au seul `sisadmin`

**La porte au mot de passe se ferme** sous l'identité du socle : la route
refuse le mot de passe quand `IDENTITE=socle`, et l'écran de connexion du
tableau de bord ne le propose plus. Reste la connexion automatique du rôle
`admin` — `sisadmin@`, sous son TOTP (§ 3.2). Le mot de passe stocké
(`azcpge-admin`) n'ouvre plus rien ; il s'efface du volume au lot 1.

### 3.2 B4 — le TOTP, pour lier Google et pour y entrer

- **Qui** : un compte qui porte `admin`, `superStaff` ou `staff`.
- **Lier Google** exige un TOTP posé : sans lui, *Lier* se refuse, et le
  dit à côté du bouton.
- **Entrer par Google** demande ensuite le TOTP, comme une entrée par mot
  de passe : la session ne s'ouvre qu'après le code.
- **Retirer le TOTP** d'un tel compte délie Google, ou se refuse tant que
  Google est lié.
- **Où se tient la règle** : au socle (les crochets de Better Auth sur la
  liaison et sur la connexion sociale), pas dans l'écran — cacher ne fait
  pas interdire.
- Les autres rôles n'ont aucune obligation, et entrent par Google comme
  aujourd'hui.

### 3.3 B3 — le bannissement

- **Par adresse** : le seuil passe de 100 échecs par jour à **20 par heure**
  (ban d'un jour).
- **Par compte** : un compte qui cumule **10 échecs en une heure**, de toutes
  adresses, se ferme **un quart d'heure** à la connexion par mot de passe.
  C'est ce qui freine l'attaque répartie. Le compte reste ouvert par clé
  d'accès et par Google : une attaque ne peut pas tenir un professeur dehors.
- **Stalwart** (IMAP, SMTP) : ~~aux mêmes seuils~~ — **il reste à cent
  échecs par jour.** `AllowedIp` n'exempte pas du ban d'authentification
  (éprouvé sur l'essai, journal du 4 oct.) : un seuil plus bas exposerait
  la passerelle du socle sans parade.

### 3.4 B5 — HSTS

Le socle pose `Strict-Transport-Security: max-age=31536000;
includeSubDomains` avec ses autres en-têtes. `includeSubDomains` ne vise que
les sous-domaines de `az.mpstar.ma`, qui n'en a pas. Pas de `preload`.

### 3.5 J3 — l'envoi de greffons

`pluginsUploadEnabled` vaut `false` par défaut, et se lit en ligne fermé.

## 4. Les lots

1. **B1** — la porte au mot de passe fermée ; le mot de passe stocké effacé.
2. **B4** — la liaison de Google réservée, pour ces rôles, aux comptes
   munis d'un TOTP ; le TOTP demandé après une entrée par Google.
3. **B3** — les seuils par adresse ; le compte par compte ; Stalwart.
4. **B5 et J3** — l'en-tête HSTS ; l'envoi de greffons fermé.
5. **Recette** — sur poste et téléphone, avec des comptes jetables : la
   liaison de Google refusée sans TOTP puis permise, l'entrée par Google
   suivie du TOTP pour un rôle concerné et sans lui pour un professeur, le
   tableau de bord pour `sisadmin` seul, un bannissement provoqué puis
   levé.

## 5. Ce que le chantier ne fait pas

- **Le second facteur des professeurs et des élèves** : il leur reste
  offert, pas exigé.
- **L'administration de Stalwart sous le TOTP du socle** (B2) : réglée
  autrement le 3 oct. (accès depuis la machine seule).

## 6. À trancher

1. ~~Le calendrier~~ — sans objet : le TOTP n'est plus exigé à l'entrée
   (§ 1, point 3).
2. ~~Google pour ces rôles~~ — tranché : permis, sous TOTP (§ 3.2).
3. ~~La clé d'accès comme second facteur~~ — sans objet.
4. ~~Les seuils de B3~~ — tranchés (Sadik, 4 oct.) : 20 échecs par heure
   et par adresse (ban d'un jour), 10 par heure et par compte (un quart
   d'heure de fermeture).

## 7. La clôture (Sadik, 4 oct.)

Le chantier se ferme sur sa recette. Deux vérifications ne se font qu'à
l'usage, et ne le retiennent pas : l'entrée de `sisadmin` au tableau de
bord (son chemin, la connexion automatique du rôle `admin`, n'a pas
changé) ; un retour réel de Google sous TOTP, le jour où l'un des cinq
comptes lie le sien (couvert par les essais).
