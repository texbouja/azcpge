# Journal — 0.41

## 14 oct. 2026

**Relevé** : notes de version de l'amont lues (`gh release view`, 1.10.0 à
1.14.2) ; le fork est à 1.9.2 (`package.json`), `v1.10.0` n'est pas dans
son histoire. Seul correctif repris depuis : GHSA-24w9 (3288589e).

**Relevé** : Stalwart annonce `maxObjectsInGet: 500`, `maxObjectsInSet: 500`,
`maxCallsInRequest: 16`, `maxConcurrentRequests: 16` ; le Drive `lms` porte
171 nœuds.

**Question** (Sadik) : le dépôt azcpge est-il public, pour l'AGPL ? —
**Réponse** : non, et il ne le deviendra pas avant longtemps.

**Chemin écarté** : fusionner l'amont jusqu'à 1.14 — le passage aux icônes
Tabler, la réécriture de Files et du calendrier, et une identification qui
n'est plus la nôtre en feraient une réécriture du socle.

**Question** (la recherche globale de l'amont repose-t-elle sur un index ?)
— **relevé** dans le code de 1.14.2 (`lib/global-search/`) : aucune
indexation propre. Recherche fédérée depuis le navigateur : courrier et
calendrier par les requêtes JMAP de Stalwart (son index), contacts par le
cache, *Files* par la liste entière (`FileNode/get ids:null`, gardée 60 s)
filtrée sur les **noms** seuls ; fusion et classement dans le navigateur.
— **Réponse de Sadik** : l'intérêt de l'implémentation officielle est
limité ; la recherche utile est celle du LMS. **Un chantier à part, plus
tard**, sur ces recommandations : une source du socle, côté serveur, en
plein texte PostgreSQL (`francais_sans_accents`, 0129) avec index GIN ;
annonces, articles, publications, planches, commentaires, et le texte des
documents Markdown saisi à l'enregistrement ; le texte des PDF en option, à
peser ; filtrée par les droits de lecture au serveur ; courrier et
calendrier laissés à Stalwart. La palette et le classement de l'amont
peuvent servir d'interface.

**Question** (l'AGPL, § 4.3) — **réponse de Sadik** : le socle adopte
l'AGPL ; le dépôt GitHub deviendra public le moment venu.

**Question** (§ 4.1, l'ordre) — **réponse de Sadik** : les lots 1 à 5 en
priorité.

**Question** (§ 4.2, le Files de 1.14) — **réponse de Sadik** : repris, avec
réconciliation ; c'est ce qui l'intéresse le plus dans les mises à jour.
Il devient le lot 6 ; les anciens lots 6 à 8 deviennent 7 à 9.

**Relevé** (mesures pour le lot 6) : amont 1.9.2 → 1.14.2, 28 fichiers de
`components/files` (+4 638, −2 548), `folder-tree-sidebar.tsx` retiré,
`files-sidebar.tsx`, `files-header.tsx`, `file-details-panel.tsx`,
`file-picker-dialog.tsx`, `zoomable-image.tsx` ajoutés ; socle depuis 1.9.2,
13 fichiers de Files (+1 016, −210). L'OnlyOffice du socle est parti du
commit de l'amont #425 (ca7fbbe4) ; l'amont a depuis ajouté
`lib/wopi/origin.ts` et `revocation.ts`.
