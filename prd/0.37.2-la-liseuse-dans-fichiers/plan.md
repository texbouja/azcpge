# 0.37.2 — La liseuse dans Fichiers

Sadik, 18 oct. 2026 :

> Les PDF s'ouvrent par défaut avec OnlyOffice dans Files. Changement : ils
> s'ouvrent par défaut dans notre lecteur PDF. Aperçu (celui de Bulwark)
> devient inutile mais OnlyOffice reste dans le menu trois points.

## Ce qui change

- **Ouvrir un PDF** — un clic, un récent, un lien `?preview=` — l'ouvre dans
  la liseuse du LMS (0.37 : pdf.js, ses marque-pages), par-dessus la liste,
  comme dans le cahier de textes. La clé de ses marque-pages est le nœud
  (`fichier:<id>`).
- **Le menu d'un PDF** : *Ouvrir* (la liseuse), *Modifier dans OnlyOffice*,
  *Télécharger* ; *Aperçu* n'y est plus.
- Les autres fichiers ne changent pas : un `.md` à l'éditeur, la bureautique
  à OnlyOffice, le reste à l'aperçu de Bulwark.

| Lot | Ce qui se passe |
|---|---|
| 1 — la liseuse dans Fichiers | ce qui précède |
| 2 — le détourage des liens | le calque des liens de pdf.js juste sur la page, du haut au bas |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« un sujet ouvert au téléphone, ses liens essayés en bas de page ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
