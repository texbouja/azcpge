# 0.15.2 — L'identité, suite

Le troisième chantier de l'ordre de 0.40 (plan 0.40, § 8). Il reprend les
constats de l'identité que l'audit a laissés ouverts : **B1, B3, B4, B5** et
**J3** (`prd/0.40-audits-avant-prod/releve.md`). B2 et B6 sont réglés depuis
le 3 oct.

## 1. Tranché (Sadik, 3 oct.)

1. **B1** — seul `sisadmin` ouvre le tableau de bord de Bulwark.
2. **B4** — le TOTP est obligatoire pour `admin`, `superStaff` et `staff`.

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

### 3.2 B4 — le second facteur obligatoire

- **Qui** : un compte qui porte `admin`, `superStaff` ou `staff`.
- **Quand** : à l'entrée. Le socle n'ouvre pas la plateforme à un tel compte
  sans second facteur : il le mène à une page qui ne fait qu'une chose,
  poser son TOTP (le code QR, la vérification, les codes de secours). Rien
  d'autre ne s'ouvre avant — ni le SIS, ni le courrier, ni le jeton remis à
  Stalwart.
- **Où se tient la règle** : au socle, à la remise du jeton
  (`jetonPourStalwart`) et à la session (`/api/sis/session`), pas dans
  l'écran — cacher ne fait pas interdire.
- **Google** : voir § 6, point 2.
- **La démonstration et l'assistance** : une session « voir comme » porte le
  compte regardé, pas celui qui regarde ; elle n'est pas soumise à la règle,
  puisque son ouverture l'est déjà.

### 3.3 B3 — le bannissement

- **Par adresse** : le seuil passe de 100 échecs par jour à **20 par heure**
  (ban d'un jour).
- **Par compte** : un compte qui cumule **10 échecs en une heure**, de toutes
  adresses, se ferme **un quart d'heure** à la connexion par mot de passe.
  C'est ce qui freine l'attaque répartie. Le compte reste ouvert par clé
  d'accès et par Google : une attaque ne peut pas tenir un professeur dehors.
- **Stalwart** (IMAP, SMTP) : son bannissement se règle par `stalwart-cli`
  (`describe Security` d'abord, sur la version posée) aux mêmes seuils.

### 3.4 B5 — HSTS

Le socle pose `Strict-Transport-Security: max-age=31536000;
includeSubDomains` avec ses autres en-têtes. `includeSubDomains` ne vise que
les sous-domaines de `az.mpstar.ma`, qui n'en a pas. Pas de `preload`.

### 3.5 J3 — l'envoi de greffons

`pluginsUploadEnabled` vaut `false` par défaut, et se lit en ligne fermé.

## 4. Les lots

1. **B1** — la porte au mot de passe fermée ; le mot de passe stocké effacé.
2. **B4** — l'entrée réservée aux comptes munis d'un second facteur ; la
   page de pose du TOTP ; la règle tenue au jeton et à la session.
3. **B3** — les seuils par adresse ; le compte par compte ; Stalwart.
4. **B5 et J3** — l'en-tête HSTS ; l'envoi de greffons fermé.
5. **Recette** — sur poste et téléphone, avec un compte jetable de chaque
   rôle concerné : la pose du TOTP à la première entrée, l'entrée suivante
   sous TOTP, le tableau de bord pour `sisadmin` seul, un bannissement
   provoqué puis levé.

## 5. Ce que le chantier ne fait pas

- **Le second facteur des professeurs et des élèves** : il leur reste
  offert, pas exigé.
- **L'administration de Stalwart sous le TOTP du socle** (B2) : réglée
  autrement le 3 oct. (accès depuis la machine seule).

## 6. À trancher

1. **Le calendrier.** Les cinq comptes n'ont aucun second facteur, et le
   lancement est demain. Je propose : la règle s'applique dès sa bascule, et
   chacun pose son TOTP à sa prochaine entrée (deux minutes, une application
   d'authentification sur le téléphone). Ou bien un délai, une semaine par
   exemple, avec un rappel à l'entrée ?
2. **Google pour ces rôles.** Une connexion par Google contourne le TOTP.
   Je propose : **refusée** pour `admin`, `superStaff` et `staff` ; ils
   entrent par mot de passe et TOTP, ou par clé d'accès. Ou bien le TOTP
   demandé aussi après Google ?
3. **La clé d'accès compte-t-elle comme second facteur ?** Une clé d'accès
   (empreinte, Face ID) est plus forte qu'un mot de passe et un TOTP. Je
   propose : oui — un compte qui a une clé d'accès n'est pas obligé au TOTP,
   et entre par elle.
4. **Les seuils de B3** (§ 3.3) : 20 échecs par heure et par adresse, 10 par
   heure et par compte, un quart d'heure de fermeture.
