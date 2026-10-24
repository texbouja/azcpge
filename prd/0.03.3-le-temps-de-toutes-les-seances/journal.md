# 0.03.3 — Journal

## 24 oct. 2026

**Question — les trois points du § 5**, posés à Sadik le 24 oct.

**Contradiction — les colles dépendent de l’ordre des gestes.** Une vacance posée après l’intégration du colloscope ne retire rien : `integrerLeColloscope` ne tourne qu’au bouton *Intégrer*. Les simulations ne lisent aucune période spéciale.

**Contradiction — le bloc des périodes n'est pas tout à fait superflu (lot C4).** Il est le seul endroit où l'on pose les bornes d'un niveau et publie ses périodes de colle ; sans elles, *Intégrer* refuse (`fenetre_absente`). Il reste donc pour un niveau qui n'a pas encore de périodes publiées — à la rentrée — et disparaît ensuite. Aujourd'hui, il n'apparaît nulle part.

**Contradiction — un remplaçant n'aurait pas tenu sa colle (lot C3).** Les routes de planche, d'évaluation et de rapports lisaient le droit sur le colleur du *créneau* : un colleur posé pour une semaine aurait vu la colle dans *Ma semaine* et reçu un 404 à la planche. Le droit se lit désormais sur la séance de la semaine, à défaut sur le créneau.

**Chemin écarté — reprogrammer par *Table* avec une case « cette semaine ».** *Table* programme l'année et ne connaît pas de semaine ; lui en greffer une mêlait deux gestes dans une même fenêtre. La reprogrammation vit dans *Semaine*, où la semaine est déjà choisie.

## 25 oct. 2026

**C5 — recette sur téléphone faite par Sadik** (« C5 vérifié. Bien fait. »).

**Question — les trois points du § 5 : réponse.** Sadik : « Tu peux continuer », après les recommandations rappelées. Elles sont retenues : (1) les bornes par niveau remplacent les périodes de colle de l'Agenda ; (2) une simulation pendant une période spéciale est permise et signalée ; (3) un DS sur le créneau d'une colle la remplace, sauf *Ne pas remplacer*, et elle passe à rattraper. À revoir s'il les contredit.

**Question — les 185 séances MPSI en période spéciale** (0.03.2) : toujours sans réponse ; rien n'est fait.

**Chemin écarté — le moteur à sources comme abstraction (lot 1).** Réécrire règles, Agenda et colles derrière une interface commune, « sans rien changer à ce qu'ils posent », risquait tout pour rien de visible. Retenu : un seul point d'entrée — `recalculerLesClasses` appelle aussi les colles pour tout geste sur une période — et une seule fenêtre d'aperçu pour les règles, les périodes, les colles, les bornes et les simulations. L'épreuve de la « différence nulle » est faite sur les colles : `scripts/az/colles-recalculer-tout.ts`, zéro écart sur les sept classes.

**Contradiction — une bascule a construit un lot à moitié écrit** (`docs/incidents/2026-10-25-une-bascule-construit-un-lot-a-moitie-ecrit.md`) : rien n'est parti, la bascule est refaite.

**Question — les 185 séances MPSI en période spéciale : réponse.** Sadik intègre vacances, concentrations et concours blancs, puis : « s'il y a encore des séances programmées dans les périodes spéciales, retires-les ». Elles venaient de la restauration de la grille (sauvegarde du 19 oct., antérieure au nettoyage) ; l'état d'intégration n'y était pour rien. Les intégrations en retirent 174 ; les 11 de MPSI4 à la Toussaint, période déjà intégrée, sont retirées par le calcul borné à sa semaine (sauvegarde `avant-toussaint-mpsi4`). Restent, voulus, les 4 DS de la concentration 1 MPSI. Le calcul de toute la base ne trouve plus rien à faire, ni sur les cours ni sur les colles.

**Contradiction — l'aperçu d'un DS posé sur des colles n'en dit rien.** Sadik pose un DS de chimie 12–14 h en MP2, sur des colles : l'aperçu ne montre pas de ligne « · colles ». Ce n'est pas un défaut : un DS posé est planifié, il ne remplace rien avant d'être intégré — cours compris. Les colles sont intactes après son retrait (recalcul : aucun écart).
