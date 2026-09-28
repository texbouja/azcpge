# 0.10.1 — Journal

## 28 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** 143 Go occupés, 13 Go de plus en quelques
heures ; en production, le développement et ses reliquats provoqueraient
des incidents graves. Un rapport d'incident, et un chantier hors
développement pour inspecter les causes et mettre en place une stratégie.

**Tranché sans question — le numéro.** `0.10` a ouvert l'infrastructure ;
ce chantier en est la suite directe, non prévue : `0.10.1`
(`prd/README.md`, troisième segment).

**Relevé.** 128 Go sur 143 sont de Docker : 96,9 Go de cache de
construction (95,2 récupérables), 57 images orphelines de l'application.
Les sauvegardes de la base (`.build/sauvegardes-sis/`, 67 fichiers) entrent
dans le contexte de chaque construction et dans son cache ; pas dans
l'image finale (vérifié).
