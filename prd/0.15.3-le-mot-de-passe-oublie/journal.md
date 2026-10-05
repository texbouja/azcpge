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
