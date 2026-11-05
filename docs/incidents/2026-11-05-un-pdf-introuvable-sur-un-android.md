# 2026-11-05 — Un PDF « introuvable » sur un téléphone Android

**Un lecteur ouvre la publication de MP\* « Formulaire d'analyse
vectorielle » (physique) : le PDF est listé, l'aperçu dit « Introuvable ».
La direction, sur un autre téléphone Android, l'ouvre sans peine.**

| | |
| --- | --- |
| Service touché | la liseuse PDF (aperçu des publications, rapports de colle, documents) et la visionneuse mobile de *Files*, sur les navigateurs qui n'ont pas les ajouts JavaScript les plus récents |
| Durée | au plus tôt depuis le 25 août 2026 (pdf.js 6.2.108, `npm audit fix`) ; signalé le 5 nov. vers midi ; corrigé le 5 nov. |
| Cause | la compilation moderne de pdf.js 6.2 appelle `Map.prototype.getOrInsertComputed` et `Math.sumPrecise` sans repli ; un Chrome Android 136 (avril 2025) ne les a pas |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

Le nom du PDF, sa taille, le bouton d'aperçu ; puis, dans la liseuse,
« Introuvable ». Le mot laissait croire que la plateforme avait perdu le
fichier.

## 2. Le diagnostic

1. **Le partage.** La pièce n'est partagée qu'à son auteur — mais c'est la
   règle depuis 0.20.1 : les lecteurs passent par le dossier, partagé à la
   classe (`mps-2026`) et à la direction. Deux publications de la veille,
   qui s'ouvrent, ont la même forme. Écarté.
2. **Le fichier.** 914 718 octets, `%PDF-1.7`, « Microsoft: Print To PDF »,
   deux pages A4 en paysage, 51 petites images JPEG, polices TrueType
   embarquées ; pdf.js le lit sans erreur sur le serveur. Écarté.
3. **Le transfert.** Le journal de nginx montre le fichier servi **en
   entier** (200, 914 718 octets) à chaque appareil Android. La liseuse
   reçoit donc le PDF, et échoue à l'afficher.
4. **Un iPhone** avait, à 11 h 55, un téléchargement coupé (499) : piste
   suivie à tort — Sadik a précisé que le téléphone en échec est un
   Android. L'iPhone, lui, est un Safari 26+ (iOS fige `18_7` dans son
   en-tête depuis Safari 26).
5. **Les deux Android** : Chrome 136 et Chrome 156. La compilation moderne
   de pdf.js 6.2.108 appelle `getOrInsertComputed` (16 fois dans
   `pdf.min.mjs`) et `sumPrecise` sans vérifier qu'ils existent ; sa
   compilation `legacy` les fournit (core-js), page et worker.

La cause n'est pas éprouvée sur l'appareil même : elle est la seule que les
faits laissent, et le correctif la supprime quelle qu'elle soit parmi les
manques d'un navigateur ancien.

## 3. Ce qu'on a fait

- Le navigateur charge la compilation `legacy` de pdf.js — liseuse,
  visionneuse mobile de *Files*, pages d'énoncé à l'écran — comme le
  serveur le faisait déjà.
- « Introuvable » ne se dit plus d'un fichier qui existe : un chargement
  interrompu se dit tel, avec *Réessayer* ; un PDF que le navigateur
  n'affiche pas se dit tel, *Télécharger* l'ouvre ailleurs (Sadik : le
  message faisait penser à une panne de la plateforme).

## 4. Ce qui reste ouvert

- Le lecteur en échec doit rouvrir l’aperçu pour le vérifier.
- Une mise à jour de pdf.js ne se fait plus sans regarder ce que sa
  compilation moderne suppose du navigateur.
