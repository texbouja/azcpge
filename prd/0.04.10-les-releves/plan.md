# 0.04.10 — Les relevés

Sadik, 17 nov. 2026 — un chantier de refactorisation :

> - les écrans *Mes classes* et *Moyennes* sont fusionnés en un seul avec deux
>   onglets, le premier devient *Par élève*, le second *Par matière*. L'écran
>   lui-même porte le nom *Relevés de l'écrit* (par opposition à *Relevés de
>   colles*). Les élèves ne voient que le contenu qui les concerne, déduit de
>   l'onglet *Par élève*, sans ce titre — *Relevé de l'écrit* suffit, à la
>   rigueur le nom de l'élève comme titre de l'écran ;
> - on conserve les cartes des élèves dans *Par élève* ; elles apparaissent
>   dans une modale quand un prof clique sur un nom dans *Mes colles* et *Mes
>   simulations*. La modale se ferme pour revenir à l'écran en cours ;
> - un prof voit les relevés de toutes les classes où il intervient, y compris
>   par des colles ou des simulations. Un colleur sans classe voit les relevés
>   de sa (ou ses) matière(s) ;
> - le prof d'une classe voit l'écran *Rapports de colle* de sa (ses)
>   matière(s) dans sa (ses) classe(s), y compris les siens. Un colleur sans
>   classe ne le voit pas ;
> - ordre des écrans dans *Scolarité* : Absences, Saisie des notes, Relevés de
>   l'écrit, Relevés de colles, Rapports de colle, Appréciations, Conseils.
>
> Le chantier suivant est l'export xlsx depuis *Relevés de l'écrit* et
> *Relevés de colles* : une réorganisation des données qui le facilite est la
> bienvenue.

## Lots

1. **La portée des relevés** (`lib/sis/portee-des-releves.ts`) : toutes les
   classes pour qui tient le temps ; pour un professeur, celles de ses cours,
   de ses colles et de ses simulations (séances tenues, créneaux du
   colloscope), toutes matières ; pour un colleur sans classe, ses matières
   dans ses classes. Elle sert *Relevés de colles*, les grilles par matière
   et les fiches par élève ; la portée générale (`portee.ts`), qui sert tout
   le SIS, ne bouge pas. Un remplaçant garde, dans ses classes, la frontière
   de sa prise de charge (règle 23).
2. **L'écran *Relevés de l'écrit*** : un écran, deux onglets (*Par élève*,
   *Par matière*), à la place de *Mes classes* et *Moyennes* ; les
   permaliens anciens y mènent. L'élève n'y voit que son relevé, sous son
   nom. L'ordre de *Scolarité*.
3. **La carte d'un élève en fenêtre**, depuis *Mes colles* et *Mes
   simulations* : la même carte que *Par élève*, dans la portée des relevés.
4. **Les rapports de colle au professeur de la classe** : ses matières dans
   ses classes ; le colleur sans classe ne les voit pas.

## Pour l'export (chantier suivant)

Les deux onglets lisent déjà des données tabulaires : *Par matière*, une
grille par (classe, matière) — devoirs, notes sur 20, moyenne, rangs ; *Par
élève*, une fiche par élève — ses matières, leurs devoirs, moyennes et rangs,
et ses rangs globaux par grille de coefficients. *Relevés de colles* rend
déjà, par classe, élèves × matières × semaines. L'export n'aura qu'à
sérialiser ces formes, dans la même portée.
