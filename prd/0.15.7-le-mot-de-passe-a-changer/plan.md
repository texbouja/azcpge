# 0.15.7 — Le mot de passe à changer

Sadik, 29 oct. 2026 : un compte de la direction se crée avec un mot de
passe que Sadik remet lui-même ; la personne ne veut pas d'adresse de
secours, donc pas d'invitation par courrier. **Dès sa première
connexion, elle doit être menée à la création de son mot de passe.**

## 1. Le mécanisme

- **Une marque** : `identite.mots_de_passe_a_changer` (un compte par
  ligne). Elle se pose par un script, `scripts/identite-mot-de-passe-a-changer.ts
  --adresse … [--retirer]`.
- **La conduite** : tant qu'un compte est marqué, chaque écran du socle le
  mène à *Paramètres › Sécurité* (`/settings/security`), où le mot de
  passe se change — l'ancien, puis le nouveau, deux fois.
- **La levée** : le changement réussi (`/change-password` de Better Auth)
  retire la marque, dans le crochet `after` de l'identité. Rien d'autre ne
  la retire, hormis le script.
- *Voir comme* (0.16) n'est pas conduit : l'admin regarde, il ne change
  pas le mot de passe d'un autre.

## 2. Le compte de Sami Rais (az.mpstar.ma)

Trois moitiés, comme tout compte posé à la main (mémoire de l'agent) :

1. la fiche SIS : `sami@mpstar.ma`, Sami RAIS, statut `direction` ;
2. la boîte Stalwart (`scripts/poser-une-boite.ts`, sous `deploy`) ;
3. l'identité : rôle `superStaff`, mot de passe initial tiré par le
   générateur du socle (16 signes sans ambiguïté, 80 bits), puis la
   marque.

Les détails vont au coffre, `comptes/`, pour que Sadik les remette —
puis s'effacent (LISEZMOI du coffre).

## 3. Lot

Un lot : la migration 0158 (Sadik), la bascule, le compte, l'essai de
la conduite (connexion, menée à Sécurité, changement, plus de conduite).
