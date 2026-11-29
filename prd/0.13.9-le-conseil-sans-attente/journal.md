# Journal — 0.13.9 Le conseil sans attente

## 29 nov. 2026

**Contradiction** : la moyenne de colles posée (0.13.8, lot 1) n'est
éditable que sur un trimestre, et *Relevés de colles* s'ouvrait sur
« Année ». Sadik a vu les moyennes de TRAORE et ZOUINE non éditables ;
les données étaient justes (vérifié : case ouverte en T1, rôle
`superStaff`).

**Chemin écarté** : garder les biais des colleurs en mémoire entre deux
requêtes, invalidés à chaque note de colle écrite. Après le lot 1, le gain
n'est plus que de l'ordre de 0,2 s, et un cache mal invalidé montrerait
au conseil une moyenne périmée.
