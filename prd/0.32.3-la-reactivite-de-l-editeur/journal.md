# 0.32.3 — journal

## 10 oct. 2026

**Relevé — avant** : 60 caractères en 7 420 ms ; 56 tâches longues, la plus longue 159 ms, 5 604 ms en tout ; un encadré déplié se repliait à la frappe.

**Relevé — après** (même document, même frappe) : 60 caractères en 1 002 ms ; 2 tâches longues, la plus longue 54 ms, 104 ms en tout ; la démonstration dépliée le reste.

**Relevé — lot 2, avant** (frappe humaine, 120 ms entre touches, processeur ×4) : ~88 ms par touche, 90ᵉ centile 112 ms ; visionneuse masquée 56 ms ; statut figé 72 ms ; sans encadrés ou sans formules, ~88 ms : ni les uns ni les autres ne sont en cause.

**Chemin écarté** : `contain: strict` sur la visionneuse — aucun gain (88 ms) ; la visionneuse ne coûte pas par sa mise en page propre, mais par le rendu React de l'écran à chaque touche.

**Chemin écarté** : reprendre la synchronisation de markamd (Sadik, l'exemple qu'il juge réactif). Lu : c'est la nôtre d'avant — `setSource` à chaque touche à la racine, aperçu retardé de 50 ms, HTML remplacé en entier. Sa fluidité tient à ce qu'une touche y coûte peu (petit DOM, ni formules ni encadrés, vue native), pas à sa synchronisation ; rien à en reprendre.
