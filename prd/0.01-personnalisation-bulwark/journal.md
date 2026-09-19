# 0.01 — personnalisation-bulwark : journal

Les entrées s'ajoutent datées ; rien ici de l'avancement (c'est `git log`).

## 2026-09-16

**Contradiction — le travail a précédé le plan.** Le lot 1 (math en
courrier) a été implémenté **avant** l'existence de ce chantier : les
commits ne peuvent normalement reposer que sur un dossier `prd/` préétabli.
Quand le doute a été levé, le plan du lot 1 était peuplé d'un numéro dont
nous avons convenu qu'il ne correspondait pas à la chronologie ni à la
nature du chantier. Corrigé en posant **ce** dossier, `0.01` — la
personnalisation du socle — avec le travail KaTeX rattaché comme lot 1
(étiqueté « fait, rattaché » dans le plan), et le nom retiré de la
numérotation chorologique erronée.

**Chemin écarté** — sérialiser le math comme HTML KaTeX figé dans le
message émis. Écarté : les polices/CSS de KaTeX ne voyagent pas (le rendu
casse chez les autres clients), et un HTML rendu est mort (ni reprise en
éditeur, ni agrandissement, ni correction). Le message porte le LaTeX
marqué ; le rendu se fait à l'affichage.

**Chemin écarté** — laisser l'extension exporter un aperçu côté serveur ou
dans l'iframe. L'iframe du viewer est sans scripts (sandbox, CSP
`default-src 'none'`) : KaTeX ne peut pas tourner là. Le rendu se fait côté
hôte, avant l'insertion dans la srcDoc.

**Chemin écarté** — `<link rel=stylesheet>` vers un CSS KaTeX servi par
nous pour l'iframe. La CSP `style-src 'unsafe-inline'` n'admet pas les
feuilles externes ; seule l'injection d'un `<style>` en ligne fonctionne —
`katex.min.css` importé en `?raw`, polices réécrites vers `/katex/fonts/`.

**Chemin écarté** — importer `katex/dist/katex.min.css` en `?raw`. Le champ
`exports` du paquet katex ne publie pas le sous-chemin `.css`, et Vite ne
rend pas `?raw` sur du CSS de façon fiable sous vitest (chaîne vide). Le CSS
est aujourd'hui épinglé dans `lib/katex-email-css.generated.ts`, produit par
`scripts/generate-katex-css.mjs` (à rejouer après une montée de katex).

Lot 1 (édition) clos : `Mathematics` dans l'éditeur, bouton `Σ` avec popover
LaTeX (inline/sur sa ligne), aperçu KaTeX live, édition au clic sur un nœud
existant. Clés de traduction posées dans les 27 locales.
## 2026-09-16 (lot 2)

**Chemin écarté** — charger Fira par `next/font/google`. Les woff2 existent
déjà, extraits dans `/opt/cpge/assets/polices/files/` ; les embarquer dans le
dépôt (`public/fonts/`) tient la règle « le socle n'emprunte rien au
réseau » et évite la dépendance au build. Source reprise des feuilles cpge
(familles exactes, `font-display: swap`, `unicode-range` latin/latin-ext),
URLs réécrites à la racine `/fonts/…`.

**Chemin écarté** — garder Geist (`next/font/google`) dans le layout. Le
socle ne chargeait Geist que pour poser `--font-geist-sans/mono`, variables
que **aucune** pile n'utilisait : le `font-family` du `body` était une pile
système. Fira embarque désormais la seule police du projet — l'import mort
disparaît avec la charge réseau qu'il supposait.

**Chemin écarté** — toucher aux piles de lecture (`email-content`,
`email-content pre/code`). Décision du plan : le lecteur affiche la police
de l'expéditeur, pas la nôtre. Éditeur (`.tiptap pre/code`) et `body` passent
sur Fira ; le rendu des reçus ne bouge pas.

## 2026-09-16 (clôture lot 1)

**Chemin écarté** — établir les délimiteurs LaTeX naturels à la frappe dans
l'éditeur. `@tiptap/extension-mathematics` n'a de règles de saisie que pour
`$$…$$` (inline) et `$$$…$$$` (bloc) ; `$…$`, `\(…\)`, `\[…\]` tapés restent
du texte brut, et `$$…$$` n'est pas le délimiteur qu'un rédacteur copie de
LaTeX. Des règles maison (`InputRule` par-dessus la configuration de
l'extension) étaient possibles, mais écartées : la voie de saisie est le
bouton `Σ` (insertion inline/sur sa ligne, aperçu live) ; l'utilisateur s'en
contente. Recette sous condition : les nœuds posés par `Σ` sont
l'implémentation de référence, pas les motifs de frappe.

**Question (en attente)** — le lecteur n'affiche pas le math d'un reçu
malgré `renderMathInEmailHtml` couvert par tests (délimiteurs `$…$`,
`$$…$$`, `\(…\)`, `\[…\]` convertis). Le transform est bien branché dans
`email-viewer.tsx` (srcDoc + CSS conditionnel). À quel contenu réel
(`effectiveEmailContent.html`, cas plain-text dans un `<pre>` sauté,
chemin de lecture hors viewer) correspondait le constat ? À reprendre quand
le thème se rouvre.

## 2026-09-19

**Contradiction — la porte des traductions vérifie autre chose que ce que
l'application sert.** Découverte en ajoutant trois clés au module `sis` :
le diff faisait 98 000 lignes. Le symptôme immédiat tenait aux fins de ligne
(les fichiers sont en **CRLF**, et une réécriture Python les convertit en LF —
chaque ligne change), mais ce n'était pas la racine. La racine est qu'« les
locales » se définit à **trois endroits qui ne se parlent pas** :
`i18n/routing.ts` dit ce qu'on sert, `i18n/request.ts` ce qu'on charge, et
`lib/__tests__/translations.test.ts` lit le **dossier** pour dire ce qu'on
vérifie. C'est la troisième qui coûte : une clé absente d'`uk` fait rougir la
suite alors que personne ne sert `uk`.

Conséquence pour le plan (lot 3) : réduire la liste servie **sans** aligner la
porte ne corrigerait rien — ce serait le colmatage que Sadik écarte d'avance.
La correction est que la porte suive `routing.locales`.

**Chemin écarté — supprimer les 25 dossiers de locales.** C'était la lecture
première de « seules `fr` et `en` sont à retenir ». Écarté après examen : les
effacer créerait un conflit `delete/modify` à **chaque montée de version
amont** qui y touche, et Bulwark les fait vivre à chaque version. Sur un fork
qui suit l'amont, c'est une friction sans fin. Les fichiers restent donc où ils
sont — l'amont les nourrit — et nous cessons seulement de les servir et de les
vérifier. C'est le repli que Sadik avait nommé, et l'examen montre qu'il est en
fait la meilleure voie : il atteint le but sans rien casser en amont. Prix
accepté : 5 Mo dont on en sert 0,4.

**Constat — le module `sis` est propre de ce côté.** Vérifié ce jour : aucun
libellé ni infobulle en dur dans `components/sis/*`, tout passe par `t()`.
Une nuance relevée au passage : les clés **dynamiques** échappent à la
vérification statique de la porte, qui ne lit que les littéraux. Elles
existent, mais rien ne le garantit à la compilation — à surveiller quand les
écrans du lot 4 s'écriront.

**Correction du constat — la racine est quintuple, pas triple.** Le plan en
nommait trois ; l'exécution en a trouvé cinq. S'ajoutent
`components/providers/intl-provider.tsx` (sa propre carte de 27 chargeurs
dynamiques) et `components/ui/language-switcher.tsx` (sa propre liste de 27
libellés). Cinq définitions d'un même fait, dont aucune ne dérivait des
autres — c'est la mesure exacte du problème, et elle était pire que prévu.
`SUPPORTED_LOCALES` est désormais la seule qui décide ; les quatre autres en
dérivent, et le sélecteur filtre ses libellés dessus plutôt que d'en tenir
une liste parallèle.

**Contradiction — deux familles d'épreuves d'amont supposaient les 27.** La
suite est passée de verte à neuf échecs, exactement là où il fallait :

- `deep-links.test.ts` vérifiait qu'un préfixe de locale se retire, avec `/de`
  en exemple. Le comportement reste juste, seul l'exemple était périmé : il
  dit `/fr`. Intention conservée mot pour mot ;
- `proxy-forwarded-headers.test.ts` éprouve le repli chinois de `proxy.ts`,
  qui départage `zh-HK` **entre les locales servies**. Sans `zh`, ce code ne
  peut plus rien départager. Le code reste — il est d'amont et ne gêne pas —
  mais les treize épreuves sont conditionnées à `routing.locales` par
  `describe.skipIf` : **elles se réveilleront d'elles-mêmes** si `zh` revient.
  Les supprimer aurait effacé la question ; les conditionner la garde posée.

**Ce que ça coûte et ce que ça rapporte.** La porte des traductions passe de
54 épreuves à 4, et une clé nouvelle s'écrit désormais dans deux fichiers au
lieu de vingt-sept. Treize épreuves d'amont dorment. Aucun fichier de
`locales/` n'a été touché.
