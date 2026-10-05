# 0.15.3 — journal

## 6 oct. 2026

**Question** — Sadik : aucun moyen de repli pour qui a oublié son mot de
passe ; une nouvelle invitation écrase-t-elle l'ancien ? Réponse : non,
plus depuis 0.18 (`deja_rejointe`) — et c'est justement pourquoi il n'y a
plus aucune issue. Question posée : quelle voie de repli. Réponse : les
deux — à la connexion, et sur la carte (plan, § Décision).

**Chemin écarté** — attendre l'envoi dans `sendResetPassword` : la réponse
de Better Auth tarderait le temps d'un courrier pour une adresse connue, et
répondrait aussitôt pour une inconnue. L'envoi part sans être attendu.

**Contradiction** — le plan disait « la scolarité » pour *Réinitialiser* :
`inscriptions › ecrire` n'est qu'à la direction (`superStaff`) et à
l'administration (`admin`) ; la scolarité (`staff`) consulte. Le geste est
donc celui de qui invite — la direction, sisadmin —, comme l'invitation.

**Relevé de recette** (6 oct., `recette.scolarite@`, une fiche le temps de
la recette dont l'adresse personnelle était sa propre boîte) :

- *Mot de passe oublié ?*, téléphone et poste : la réponse neutre ; un seul
  courrier, de `sisadmin@` (compte des tâches) à l'adresse personnelle ; la
  seconde demande, quinze secondes après, freinée. Le lien ouvre *Nouveau
  mot de passe* ; posé, l'ancien est refusé (401), le neuf admis (200) ;
  réutilisé, le lien est refusé (`INVALID_TOKEN`).
- Le jeton tiré par la demande freinée restait en base, valide une heure,
  sans être parti nulle part : il s'efface désormais aussitôt.
- *Réinitialiser*, sur la carte (rôle porté à `superStaff` le temps de la
  recette, puis rendu à `staff`) : la confirmation, le compte rendu ;
  l'ancien mot de passe refusé aussitôt (401) ; le lien de sept jours pose
  le neuf (200).
- Effacés par identifiant puis recomptés : trois événements du journal, la
  fiche, la credential, les sessions, les jetons. Les traces d'audit
  restent. Les courriers de recette restent dans la boîte de recette.

**Relevé** — le compte rendu des invitations n'a jamais reçu le `{nom}` de
ses phrases (corrigé au lot 2).
