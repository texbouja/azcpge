# 0.37.4 — La liseuse des anciens navigateurs

Sadik, 5 nov. 2026 : une publication de physique en MP\* (« Formulaire
d'analyse vectorielle ») ; le PDF joint est listé, mais l'aperçu dit
« Introuvable » sur un téléphone Android. La direction, sur un autre
Android, le lit. Et : « le message "fichier introuvable" […] est ambigu car
il fait penser à un problème de la plateforme. »

Le récit du diagnostic est dans
`docs/incidents/2026-11-05-un-pdf-introuvable-sur-un-android.md`.

## Ce qui se passait

Le fichier existait, ses droits étaient justes, et il partait en entier
vers le téléphone. C'est l'affichage qui échouait : depuis la mise à jour
du 25 août, la bibliothèque qui dessine les PDF (pdf.js) suppose un
navigateur très récent. Un Chrome d'avril 2025 ne l'est pas assez.

## Ce qui change

1. **Tout navigateur encore en usage lit les PDF.** La plateforme charge la
   version de pdf.js faite pour les navigateurs plus anciens — celle que le
   serveur employait déjà. Partout où un PDF se lit : publications, rapports
   de colle, documents, *Files* sur téléphone, pages d'énoncé.
2. **Le message dit ce qui se passe**, et ne laisse plus croire que la
   plateforme a perdu un fichier :

   | | |
   | --- | --- |
   | le chargement s'est interrompu | « Chargement interrompu. » et *Réessayer* |
   | le navigateur ne sait pas l'afficher | « Affichage impossible dans ce navigateur. » ; *Télécharger* l'ouvre ailleurs |

   « Introuvable » reste pour ce qui l'est vraiment : une pièce que le
   lecteur n'a pas le droit de lire.

## Ce qu'on ne fait pas

Exiger un navigateur récent. Un élève lit sur le téléphone qu'il a.

## État — livré le 5 nov. 2026

Livré tel que prévu (`618848377`, `5dcb02435`). Les fichiers servis portent
les compléments (vérifié dans l'image en ligne). Non éprouvé sur le
téléphone en échec : à confirmer par son utilisateur.
