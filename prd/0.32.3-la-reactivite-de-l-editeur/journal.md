# 0.32.3 — journal

## 10 oct. 2026

**Relevé — avant** : 60 caractères en 7 420 ms ; 56 tâches longues, la plus longue 159 ms, 5 604 ms en tout ; un encadré déplié se repliait à la frappe.

**Relevé — après** (même document, même frappe) : 60 caractères en 1 002 ms ; 2 tâches longues, la plus longue 54 ms, 104 ms en tout ; la démonstration dépliée le reste.

**Relevé — lot 2, avant** (frappe humaine, 120 ms entre touches, processeur ×4) : ~88 ms par touche, 90ᵉ centile 112 ms ; visionneuse masquée 56 ms ; statut figé 72 ms ; sans encadrés ou sans formules, ~88 ms : ni les uns ni les autres ne sont en cause.

**Chemin écarté** : `contain: strict` sur la visionneuse — aucun gain (88 ms) ; la visionneuse ne coûte pas par sa mise en page propre, mais par le rendu React de l'écran à chaque touche.

**Chemin écarté** : reprendre la synchronisation de markamd (Sadik, l'exemple qu'il juge réactif). Lu : c'est la nôtre d'avant — `setSource` à chaque touche à la racine, aperçu retardé de 50 ms, HTML remplacé en entier. Sa fluidité tient à ce qu'une touche y coûte peu (petit DOM, ni formules ni encadrés, vue native), pas à sa synchronisation ; rien à en reprendre.

**Relevé — lot 2, après** (même frappe) : 72 ms par touche (×4), 90ᵉ centile 88 ms ; 24 ms sans ralentissement ; tâches longues jusqu'à 300 ms (×4), au rendu de chaque pause. Visionneuse masquée ou `content-visibility: hidden` : 48 ms ; `content-visibility: auto` par bloc : 56 ms ; reste de l'écran masqué : 64 ms.

**Chemin écarté** : la visionneuse sur son propre calque (`will-change: transform`) — 72 ms, aucun gain : ce n'est pas la peinture d'un calque partagé. Aucun sélecteur `:has()` en cause non plus.

**Relevé — lot 3, après** (même frappe) : 56 ms par touche (×4), 90ᵉ centile 72 ms, tâches longues jusqu'à 75 ms ; sans ralentissement, 16 ms par touche — une image —, aucune tâche longue. Encadrés numérotés et marges inchangés, au poste et au téléphone ; le texte riche s'enregistre tel que tapé.

**Chemin écarté** : le rendu par intention, que Sadik acceptait — la mesure ne le demande plus ; à reprendre seulement si la frappe saccade encore sur une machine lente.

