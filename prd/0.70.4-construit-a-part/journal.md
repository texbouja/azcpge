# 0.70.4 — journal

## 23 oct. 2026 — l'ouverture

**Contradiction — le plan 0.70 et la bascule.** Le commentaire de
`bascule.sh` (0.70) dit que le cache reconstruit JupyterLite « en quelques
secondes quand `jupyterlite/` n'a pas changé ». Relevé le 22 oct. : la
première bascule du soir reconstruit tout ; la seconde, une heure après,
trouve chaque étape `CACHED`. Après chacune, la purge efface
`jupyterlite:latest` ; le conteneur tourne sur l'image du 19 oct.,
`de5755d`, sans étiquette. Compose ne le recrée pas : le contenu est le même
(constat déjà fait pour le socle le 28 sept., `menage()` de `bascule.sh`).

**Vérifié — rien n'est perdu.** Les fichiers servis (`executeur/`,
`nginx.conf`) ont la même empreinte que le dépôt ; le dernier commit qui
touche `jupyterlite/` (19 oct., 23 h 30) précède l'image (23 h 38).

**Contradiction — `AGENTS.md` et la purge.** « `azcpge:prev` vit
24 heures » ; la purge efface toute image inemployée **construite** il y a
plus de 24 heures. À la bascule du 22 oct., 23 h 21, l'image précédente,
construite plus d'un jour avant, est devenue `prev` puis a été effacée dans
la même minute.

**Question → réponse (Sadik, le même jour).** Aligner JupyterLite sur le
reste du système, overleaf-cep notamment : une image construite à part.
