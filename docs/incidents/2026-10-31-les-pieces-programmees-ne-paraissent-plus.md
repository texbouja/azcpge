# 2026-10-31 — Les pièces programmées ne paraissent plus

## Ce qui est tombé

Un professeur publie dans sa classe un cours et lui joint une pièce
**programmée** quelques minutes plus tard. La publication paraît chez les
élèves ; la pièce, jamais. Le professeur, lui, la voit — elle attend dans
le dossier `À venir` du compte `lms`, qu'il lit — et rien ne lui dit
qu'elle n'est pas partie. Ce sont les élèves qui l'ont signalé, quatre
jours après.

Était exposé tout ce que le **minuteur du LMS** exécute au nom d'un
auteur : rendre visible une publication programmée, révéler une pièce
programmée, envoyer l'avis aux élèves quand la publication paraît.

## La chronologie

| quand | quoi |
| --- | --- |
| 3 oct. | Stalwart cesse d'accepter les mots de passe sur le web (0.15.2) : un mot de passe d'application ne sert plus qu'en IMAP et SMTP |
| 27 oct., 17 h 32 | une publication, sa pièce programmée pour 17 h 40 ; la clé déléguée vaut jusqu'à 23 h 40 |
| 27 oct., 17 h 40 → 23 h 40 | le minuteur tente chaque minute, refusé ; l'échec ne s'écrit que dans le journal du socle, perdu au redémarrage suivant |
| 27 oct., 23 h 40 | la clé expire : le minuteur passe son tour sans rien écrire |
| 31 oct., matin | signalé ; cause trouvée, corrigé (0.20.5), la pièce paraît au premier tour qui suit la bascule |

C'était le seul élément programmé en attente depuis le 3 oct. Aucune
publication programmée n'a été touchée.

## Le diagnostic

1. **Une pièce non publiée en base** : `lms_pieces.publiee_le` vide,
   `programmee_pour` dépassée de quatre jours. Le minuteur sélectionne bien
   ces pièces ; il échoue donc à les révéler.
2. **Le journal du socle ne dit rien** : il ne remonte qu'au dernier
   redémarrage, et depuis, la clé ayant expiré, le minuteur ne tentait plus.
   Le journal de Stalwart, redémarré chaque nuit par la sauvegarde, non
   plus. **Rien de l'échec n'était resté.**
3. **La clé de l'auteur est un mot de passe d'application** (plan 0.20,
   § 9), présenté en `Basic` sur JMAP. Éprouvé avec une autre clé encore
   valide : **401**, au socle comme chez Stalwart.
4. Le même appel, avec le **jeton que le socle signe** pour l'auteur
   (`jetonAuNomDe`) : **200**, et la session voit le compte `lms`.

## La cause

Le minuteur agissait par un chemin d'authentification que 0.15.2 a fermé.
La décision était juste — un mot de passe n'a plus rien à faire sur le web
quand le socle atteste les identités —, mais l'inventaire de ce qui
l'employait encore n'a pas vu le minuteur, qui ne passe ni par une session
ni par une tâche du socle.

Deux traits ont rendu la panne **silencieuse** :

- l'échec d'une **pièce** ne s'écrit nulle part où l'auteur le lit (celui
  d'une publication s'écrit dans `echec`) ;
- une **clé expirée** faisait passer le minuteur sans trace.

## Ce qu'on a fait

Chantier 0.20.5 : le minuteur signe le jeton de l'auteur au moment d'agir,
comme le socle le fait déjà pour les documents publiés et la banque.
Programmer ne crée plus de mot de passe d'application ; la ligne de
`lms_cles` ne garde que l'adresse publique du socle et l'échéance. Une
échéance dépassée n'empêche plus d'achever ce que l'auteur a programmé.

## Ce qui reste ouvert

- ~~**L'échec d'une pièce reste muet pour son auteur.**~~ Refermé le même
  jour (0.20.5) : l'échec d'une pièce s'écrit sur sa publication, comme
  celui d'une publication programmée ; l'auteur le lit sur la publication
  et dans la liste de ses cours, et la pièce partie l'efface.
- **Les lignes de `lms_cles` antérieures** au correctif gardent l'identifiant
  d'un mot de passe d'application ; elles s'effacent au premier passage du
  minuteur pour leur auteur, et les mots de passe expirent d'eux-mêmes
  dans Stalwart.
- **La leçon pour toute fermeture d'un chemin d'authentification** :
  chercher ce qui l'emploie **hors des sessions** — minuteurs, tâches,
  scripts — et l'éprouver, pas seulement le recenser.
