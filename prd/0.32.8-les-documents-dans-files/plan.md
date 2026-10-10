# 0.32.8 — Les documents dans Files

Sadik, 11 oct. 2026 : dans le menu contextuel de *Files*, l'*Aperçu* d'un
`.md` rend les formules (KaTeX) ; une entrée *Ouvrir dans l'éditeur* le
rejoint. Le premier chantier qui touche au code de Bulwark pour l'éditeur.

## Ce qui change

- **L'aperçu d'un `.md`** — partout où s'ouvre l'aperçu de Files (Files, une
  pièce de publication, une pièce jointe) — est celui des éditeurs :
  formules, encadrés, en-tête YAML écarté, *Présentation*, *Plein écran*.
  Il remplace le rendu Markdown de Bulwark, sans formules ni encadrés. La
  visionneuse se charge à la demande : Files n'en porte pas le poids tant
  qu'on n'ouvre pas de `.md`.
- **Ouvrir dans l'éditeur** : pour un `.md` de `Contenu/`, dans ses
  propres Files — l'éditeur n'ouvre que là (0.32). Il s'ouvre sur ce
  document, désigné par son chemin.

## Ce qu'on ne fait pas

- Ouvrir dans l'éditeur un `.md` hors de `Contenu/`, ou dans les Files
  d'un autre : l'entrée ne paraît pas. Le déplacer dans `Contenu/` suffit.
- Les images d'un `.md` dans l'aperçu : il ne connaît pas le dossier du
  document ; elles se nomment (▣). L'éditeur et *Publications* les
  montrent.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | l'aperçu | la visionneuse des éditeurs pour les `.md` |
| 2 | ouvrir dans l'éditeur | l'entrée du menu ; l'éditeur ouvert par chemin |
