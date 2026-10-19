# Journal — 0.70.3

## 19 oct. 2026

**Question — `@interact` sans serveur Sage ?** Sadik : SageMathCell le fait
sur une page qui n'envoie que du code à un serveur ; les cellules du socle
devraient le pouvoir. Réponse : oui, par le même protocole — la description
des contrôles en données, la page qui les dessine, la fonction réexécutée.
L'estimation d'abord donnée (« un gestionnaire de widgets, nettement plus
lourd ») visait le protocole d'ipywidgets, qui n'est pas nécessaire.

**Chemin écarté — ipywidgets dans les cellules** (Sadik : de côté pour
l'instant) : un gestionnaire de widgets dans le socle et le dialogue des
`comm` de Jupyter, pour un geste que le protocole de SageMathCell rend à
moindres frais.
