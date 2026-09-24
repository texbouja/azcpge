# Journal — 0.13.2, Inscriptions et Mes classes

## 24 sept. 2026 — ouverture

**Contradiction — l'import par le staff.** Le draft fait importer les élèves
par le staff ; `rbac_ecrans` ne lui donne qu'`inscriptions:consulter`, et
`import` pas du tout. Posé en question (plan § 6.1).

**Relevé — CLASSE dans la rentrée.** `IMPORT_RENTREE` déclare CLASSE sans
`obligatoire` : un fichier sans la colonne s'ouvre, et chaque carte tombe en
`classe_inconnue`. Le draft la veut bloquante à l'en-tête.

**Relevé — l'organisation de 0.11.** Le plan 0.11 (§ 2) faisait de
l'entrée par classe dans la barre latérale le mécanisme même de la portée.
La portée tient en code (`porteeDeLaPersonne`, correctif 880086ca), pas dans
la barre : les entrées peuvent partir sans rien ouvrir.
