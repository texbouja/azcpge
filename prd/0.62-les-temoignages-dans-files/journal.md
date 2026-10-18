# Journal — 0.62

## 17 oct. 2026

**Contradiction — « les énoncés sont déjà sortis du dépôt ».** Sadik le
pensait ; les 87 fichiers étaient tous suivis dans `data/temoignages/`, et
l'écran tirait sa liste du dépôt (0.61 n'en remplaçait que les textes).
Dans *Files*, 85 étaient identiques au dépôt ; les deux avant-propos
portaient les corrections de Sadik.

**Chemin écarté — rapatrier les corrections dans le dépôt.** Garder le
dépôt pour source et y ramener chaque correction faite dans *Files* :
l'historique git en plus, mais un aller-retour à tenir, et un conflit
oublié laisse une correction en suspens. Sadik a choisi *Files* seul.

## 18 oct. 2026

**Question — que devient la copie du dépôt ?** Sadik (17 oct.) : tout ce
que l'agent produit pour la plateforme vit dans Files, éditable par
sisadmin@ ; « les versions locales du repo restent en dehors de la synchro
git pour éviter le conflit ». `data/temoignages/` sort donc de l'index et
entre au `.gitignore`, sans être effacé de la machine.

**Contradiction — la tâche de la nuit faisait deux choses.** Elle recopiait
le dépôt et tenait le partage de la racine. Retirer la recopie ne devait pas
retirer le partage : une promotion nouvelle n'y entrerait plus. La tâche
garde son nom et son heure, et ne fait plus que le partage
(`tenirLaRacine`, commun aux sujets de concours).
