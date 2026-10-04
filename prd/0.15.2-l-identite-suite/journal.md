# 0.15.2 — Journal

## 4 oct. 2026

**Contradiction — une connexion par Google contourne le TOTP.** Le greffon
`twoFactor` de Better Auth ne défie que la connexion par mot de passe : un
compte à TOTP obligatoire qui a lié Google entrerait sans second facteur.
Aucun des cinq comptes concernés n'a lié Google aujourd'hui (relevé du
4 oct.) ; la règle doit le prévoir (plan, § 6, point 2).

**Contradiction — aucun des cinq comptes concernés n'a de second facteur.**
1 `admin`, 3 `superStaff`, 1 `staff` : ni TOTP, ni clé d'accès, ni Google.
L'obligation, posée telle quelle, les arrête tous à leur prochaine entrée
(plan, § 6, point 1).

**Question → réponse (Sadik), le TOTP obligatoire.** Après avoir vu comment
un compte se lie à Google (un geste de la personne connectée, aucune
liaison par l'adresse, aucune création) : le TOTP ne devient nécessaire aux
rôles `admin`, `superStaff` et `staff` que lorsqu'ils lient leur compte
Google ; il ne conditionne pas la clôture du chantier. B4 se recadre :
lier Google exige un TOTP, et l'entrée par Google le demande ensuite.

**Question → réponse (Sadik), les seuils de B3.** Retenus : 20 échecs par
heure et par adresse, 10 par heure et par compte, un quart d'heure.

**Contradiction — baisser le seuil de Stalwart peut bannir sa passerelle.**
Le plan (§ 3.3) portait les seuils du socle à Stalwart (IMAP, SMTP). Mais
Stalwart a déjà banni trois fois sa propre passerelle (la sentinelle
`veiller-sur-stalwart.sh` en est née), et le socle s'y authentifie pour
tous depuis l'adresse de son conteneur : vingt échecs à l'heure au lieu de
cent par jour rendraient ce ban bien plus probable. La version posée a un
objet `AllowedIp` (adresse, échéance, raison) — aucune n'est posée — mais
sa documentation ne dit pas s'il exempte seulement du ban ou s'il ouvre
autre chose (le relais). **Non appliqué** : `AllowedIp` s'éprouve d'abord
sur le Stalwart d'essai (des échecs au-delà du seuil depuis une adresse
exemptée, puis depuis une autre), puis seulement les seuils et
l'exemption des réseaux internes en production.

**Chemin écarté — exempter la passerelle par `AllowedIp` pour baisser le
seuil de Stalwart.** Éprouvé sur le Stalwart d'essai (seuil d'essai : 3
échecs par heure, appliqué par l'action `ReloadSettings`, sans laquelle un
`update Security` ne fait rien) : une adresse posée en `AllowedIp`, listes
rechargées (`ReloadBlockedIps`), est **bannie quand même** au troisième
échec — une entrée `BlockedIp` « Excessive failed authentication attempts »
se crée, et ses connexions sont coupées. Dans v0.16.24, `AllowedIp`
n'exempte pas du ban d'authentification. Baisser le seuil exposerait la
passerelle du socle, déjà bannie trois fois, sans parade : **le seuil de
Stalwart reste à cent échecs par jour.** L'essai est revenu à l'identique
(seuil, aucune exemption, aucun ban ; joint de nouveau).

**Contradiction — un ban d'essai sans échéance.** Sur l'essai,
`authBanPeriod` est nul et le ban posé n'expire jamais (« Expires At :
none ») ; en production, la durée est d'un jour. À garder en tête si l'on
touche un jour à `Security`.

**Question → réponse (Sadik, 4 oct.), la clôture.** Ne pas retenir une
clôture sur ce qui ne se réalise pas maintenant : l'entrée de `sisadmin` et
un retour réel de Google se vérifient à l'usage.
