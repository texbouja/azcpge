# 0.18 — Ce qui s'est passé

Ouvert sur un constat de Sadik (4 oct.). Des invitations parties de la
scolarité restaient dans ses brouillons, et personne ne pouvait dire si
elles étaient arrivées, ni qui s'était connecté. Le défaut d'envoi est
réglé à part (`03b6a09d`). Restent deux besoins :

> - aucun écran ne reporte le statut d'un membre après invitation : a-t-il
>   validé son compte ou pas ;
> - aucun journal dans la plateforme, du moins pour les actions
>   importantes : les validations de compte (« untel a rejoint la
>   plateforme »), les nouvelles publications, les colles tenues, la saisie
>   des notes…

## 1. Ce qui existe (relevé du 4 oct.)

- **L'invitation** pose `personnes.etat_invitation` (`jamaisInvitee`,
  `invitee`) et `invitee_le`. Elle envoie un lien à usage unique, valable
  sept jours (`JOURS_D_INVITATION`), à l'adresse personnelle. Rien ne note
  le moment où la personne a choisi son mot de passe. On le lit pourtant
  dans l'identité : la création de son mot de passe (`identite.account`,
  `credential`), puis ses sessions.
- **Une personne invitée ne se réinvite pas** (`deja_invitee`). Un lien
  expiré, ou perdu, n'a pas de relance.
- **Les traces** (`traces`, 1 021 lignes, 45 sortes) notent la plupart des
  écritures, au nom de leur auteur. Mais :
  - c'est un relevé d'audit, écrit pour nous (« 1/1 invitées », « 0
    copie(s) enregistrée(s) ») ;
  - il manque des événements : l'arrivée d'une personne, la colle tenue ;
  - aucun écran ne les montre.
- **La MP2, le 4 oct.** : 28 invitations parties, 12 mots de passe choisis
  (dont 11 suivis d'une connexion), 16 sans suite. Une invitation reste
  refusée : l'adresse personnelle est fautive (`gmail.col`).

## 2. Le modèle

### 2.1 Le statut d'une personne

Dans *Inscriptions* (élèves, enseignants, administration), chaque carte
porte son statut, comme une donnée :

| statut | ce qui le dit |
| --- | --- |
| **à inviter** | jamais invitée |
| **invitée le …** | invitée, aucun mot de passe choisi, le lien encore valable |
| **lien expiré** | invitée il y a plus de sept jours, sans suite |
| **a rejoint le …** | mot de passe choisi (ou première entrée par Google) |
| **dernière connexion …** | sa dernière session |

Un filtre **« invitées, pas rejointes »** isole ceux qu'il faut relancer.
**Relancer** renvoie un lien neuf aux personnes invitées qui n'ont pas
rejoint (§ 5, point 1). L'invitation refusée garde sa cause sur la carte,
par exemple « adresse refusée ».

### 2.2 Le journal

Un écran **Journal**, une ligne par événement : quand, qui, quoi, sur
quoi, et un lien vers l'objet. Il se filtre par sorte, par personne et par
période. Les événements retenus (§ 5, point 2) :

| sorte | exemple de ligne |
| --- | --- |
| arrivée | Untel a rejoint la plateforme |
| invitation | 28 invitations — MP2 (dont 1 refusée) |
| publication | Untel a publié « … » pour MP2 |
| colle | Colle de Maths, MP2 G3, tenue (rapport rendu) |
| notes | Notes saisies — DS 1 Physique (30 copies) ; épreuve rendue ; note corrigée |
| comptes | Rôle changé, compte fermé |

**Le journal a sa table, `evenements`**, distincte des traces. Il est
posé dans l'UX, et pour durer (Sadik, 4 oct.) : il ne peut donc pas dépendre
d'un relevé d'audit, dont le texte libre (`detail`) change au gré du code.
Chaque événement s'écrit à l'endroit où il a lieu, avec :
- sa sorte ;
- son auteur ;
- l'objet visé (sorte et identifiant) ;
- les classes qu'il touche, pour les droits ;
- des données fixées par sorte (le nombre de copies, le titre de la
  publication).

La phrase se compose à l'écran à partir de ces données, en français ou en
anglais. Les traces restent ce qu'elles sont, l'audit.

**Qui le lit** (§ 5, point 3) : la direction et `sisadmin`. Ce que
l'événement montre suit les droits : un professeur n'y lit pas les notes
d'une autre classe.

## 3. Les lots

1. **Le statut** : la lecture, la carte, le filtre.
2. **Relancer** : le lien neuf, et ses refus.
3. **La table `evenements`**, et son écriture aux six endroits.
4. **Le journal** : l'écran, ses phrases, ses filtres, ses droits.
5. **Recette**, sur poste et téléphone : une invitation suivie jusqu'à
   l'arrivée, une relance, le journal d'une journée.

## 4. Ce que le chantier ne fait pas

- **Le suivi de lecture** d'un courrier (« lu par ») : il exigerait un
  pixel espion, ce que le centre ne fait pas.
- **La conservation des traces** : E3, tranché (0.17).

## 5. Tranché (Sadik, 4 oct.)

1. **Relancer** : un lien neuf, l'ancien annulé, pour toute personne
   invitée qui n'a pas rejoint, une à une ou par lot.
2. **Les événements** : la liste du § 2.2, **sans les appels**. Les
   comptes restent : le journal est posé dans l'UX et pour durer, et
   qu'un événement soit déjà tracé pour l'audit ne compte pas.
3. **Lecteurs** : la direction et `sisadmin`.

## 6. La clôture (4 oct.)

Éprouvé en ligne, avec une direction jetable (détruite et recomptée
ensuite), sur poste et téléphone :
- **le Journal** rend les 13 arrivées reprises, jour par jour, chacune en
  une phrase, avec sa classe. Un compte qui n'est pas au SIS, comme le
  jetable, n'y « arrive » pas ;
- **Élèves**, MP2, « Invitées, pas rejointes » : 17 cartes, chacune
  « Invitée 2026-10-03 » et son bouton **Relancer** actif. Aucun envoi n'a
  été fait à de vrais élèves : la relance s'éprouve par les essais (lot 2),
  qui écartent aussi qui a rejoint.

Se vérifient à l'usage, sans retenir la clôture : la première relance
réelle et l'arrivée qu'elle produit, la première colle tenue, la première
épreuve rendue au journal.
