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
