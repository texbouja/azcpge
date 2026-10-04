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
| absences | Appel fait — MP2, lundi 8 h |
| comptes | Rôle changé, compte fermé |

Le journal **se lit dans les traces**, sans seconde table : chaque sorte a
sa phrase, composée à l'écran à partir des colonnes. La colonne `detail`
reste ce qu'elle est, du texte d'audit, et ne s'affiche pas telle quelle.
Ce qui manque s'ajoute comme trace, à l'endroit où l'événement a lieu : la
première entrée d'une personne, la colle tenue.

**Qui le lit** (§ 5, point 3) : la direction et `sisadmin`. Ce que
l'événement montre suit les droits : un professeur n'y lit pas les notes
d'une autre classe.

## 3. Les lots

1. **Le statut** : la lecture, la carte, le filtre.
2. **Relancer** : le lien neuf, et ses refus.
3. **Les traces qui manquent** : l'arrivée, la colle tenue.
4. **Le journal** : l'écran, ses phrases, ses filtres, ses droits.
5. **Recette**, sur poste et téléphone : une invitation suivie jusqu'à
   l'arrivée, une relance, le journal d'une journée.

## 4. Ce que le chantier ne fait pas

- **Le suivi de lecture** d'un courrier (« lu par ») : il exigerait un
  pixel espion, ce que le centre ne fait pas.
- **La conservation des traces** : E3, tranché (0.17).

## 5. À trancher

1. **Relancer** : un lien neuf, l'ancien annulé, pour les personnes
   invitées qui n'ont pas rejoint, une à une ou par lot. Ou bien ne
   relancer que les liens expirés.
2. **Les événements** du § 2.2 : en ajouter, ou en retirer.
3. **Qui lit le journal** : la direction et `sisadmin` (recommandé). Ou
   aussi la scolarité (`staff`), pour les invitations et les notes.
