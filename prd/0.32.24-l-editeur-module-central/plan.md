# 0.32.24 — L'Éditeur, module central

**Gelé le 8 nov. 2026 (Sadik). À discuter — rien n'est implémenté.** Lié à 0.42.1 (le socle sert le
LMS), dont il porte la moitié : l'Éditeur est ce par quoi un contenu entre
dans la plateforme.

## Les décisions (Sadik, 8 nov. 2026)

> « Pour appuyer le rôle de l'éditeur, on coupe ses liens avec Bulwark
> (TipTap). TipTap de Bulwark reste en dehors avec les modifications qu'on
> y a déjà apportées (KaTeX par exemple). *Éditeur* devient le module
> central de toute édition, partout. L'écran qui l'appelle peut le
> personnaliser (par API peut-être). Il gère les pièces attachées partout
> de la même façon.
>
> Il peut charger des fichiers depuis Files mais les stocke en copies
> autonomes, exactement comme un chargement depuis un disque local. Les
> modifications et l'enregistrement se font à travers son interface.
>
> On garde la possibilité d'ouvrir du Markdown depuis Files en faisant
> appel à notre éditeur externe, et pour cela il doit être capable de
> respecter les règles Stalwart (en l'absence de WOPI, comparé à
> OnlyOffice).
>
> Pour homogénéiser on renforce la fonction récemment ajoutée : dans une
> publication du LMS, un .docx ou un .pptx est converti à la volée en PDF à
> travers OnlyOffice. Les pièces attachées dans l'Éditeur peuvent aussi être
> dans ces formats, et elles sont converties en PDF. »

## 1. Ce qui est (relevé du 8 nov.)

| écran | édition | pièces |
| --- | --- | --- |
| article, tutoriel, annonce (×2), sujet proposé | Markdown + aperçu, deux volets (0.32.23) | Mur (0.66) |
| planche de colle | Texte (TipTap de Bulwark) ou Markdown, l'un vers l'autre (0.22.15) | dépôt de la colle |
| document de Contenu | Markdown, ou Texte riche (TipTap de Bulwark) | — |
| cahier de textes, programme de colle | éditeur de texte (TipTap de Bulwark, Markdown) | pièces du cahier |
| objectifs d'une activité | Markdown | — |
| observations d'évaluation, description d'une publication | champ de texte | publication : ses pièces |
| suivi TIPE | — | dépôt TIPE |

Le TipTap du LMS est celui du courrier (`components/email/rich-text-editor.tsx`),
qu'on y a modifié (KaTeX, barre, plein écran). Cinq mécanismes de pièces,
chacun sa route, son stockage et son partage.

## 2. Ce que les décisions font

1. **L'Éditeur, un module.** Un composant et ses services — Texte
   (TipTap, le sien) et Markdown (CodeMirror), l'aperçu, le plein écran,
   l'enregistrement automatique (`useEnregistrementAuto`), les encadrés,
   l'arabe — que chaque écran appelle avec une configuration.
2. **Bulwark à part.** Le compositeur du courrier garde son TipTap et ce
   qu'on y a apporté ; l'Éditeur ne l'importe plus. Il part d'une copie, et
   s'en écarte librement.
3. **Personnaliser par l'écran qui l'appelle** : les modes offerts, la
   barre, les encadrés, l'aperçu, les pièces (admises ou non, formats,
   nombre), l'enregistrement (où, quand), la mise en page.
4. **Les pièces, une seule mécanique.** Trois sources — le disque, *Files*,
   le scanner — et une seule chose stockée : **une copie autonome**, à
   l'Éditeur ; un fichier pris dans *Files* n'y reste pas lié. L'écran dit
   seulement où l'Éditeur range ses copies. Les cinq mécanismes d'aujourd'hui
   y passent.
5. **Ouvrir un Markdown de *Files*** dans l'Éditeur, comme on ouvre un
   `.docx` dans OnlyOffice. Sans WOPI, l'Éditeur respecte lui-même les règles
   de Stalwart : il lit et écrit au nom de qui ouvre, en lecture seule sans
   `mayModifyContent`, et refuse d'écraser un fichier changé depuis sa
   lecture (le `blobId` comparé à l'enregistrement).
6. **Les bureautiques en PDF, partout.** Une pièce `.docx`, `.pptx` (et ce
   qu'OnlyOffice convertit) reçoit son PDF, dans l'Éditeur comme dans une
   publication — le worker de 0.50.2, appelé par l'Éditeur.

## 3. Ce que cela règle pour 0.42.1

Les pièces étant des copies autonomes, les contenus de la plateforme ne
dépendent plus de *Files* : le socle les tient et les sert (0.42.1, voie
A). *Files* reste le drive de chacun ; on y ouvre ses Markdown dans
l'Éditeur. Les questions 3 et 4 de 0.42.1 en sont tranchées : les fichiers
du LMS sont à la plateforme (copies), et l'on n'édite plus une publication
depuis *Files*.

## 4. Les questions, avant tout lot

1. **FOUNDATIONS dit, depuis ce matin**, que ce qu'un professeur publie
   « vit chez lui, dans *Mes publications* ». Avec des copies autonomes
   tenues par la plateforme, la propriété devient une règle (il retire ce
   qu'il veut ; son départ ; son remplaçant), non un emplacement. La phrase
   se reformule-t-elle ainsi ?
2. **« À la volée »** : la conversion au moment de publier ou d'attacher
   (aujourd'hui), ou au moment où un lecteur l'ouvre ?
3. **« Par API »** : la configuration d'un composant React, dans le socle
   — ou aussi une intégration hors du socle (une page qui l'embarque, des
   messages entre fenêtres), pour des modules à venir ?
4. **Un format stocké** : l'Éditeur enregistre-t-il toujours du Markdown,
   le Texte n'étant qu'une manière de l'écrire ? Aujourd'hui une planche,
   un document de Contenu se gardent dans l'un ou l'autre.
5. **Les champs de texte** (observations, description d'une publication)
   passent-ils à l'Éditeur, dans une forme réduite ?
6. **L'ordre** : l'Éditeur d'abord, puis 0.42.1 ; ou les deux, écran par
   écran ?

## 5. Les lots (esquisse, après la discussion)

1. Le module : sa configuration, son TipTap à lui, détaché de Bulwark.
2. Les pièces : une mécanique, la copie autonome, la conversion en PDF.
3. Les écrans y passent, un à un (article et annonces, planche, Contenu,
   cahier et programme, objectifs, évaluation).
4. Ouvrir un Markdown de *Files* : lecture, écriture au nom de qui ouvre,
   le `blobId` comparé.
