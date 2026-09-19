# 0.02.4 — journal

**Question (19 sept.) — reportée, puis reprise.** J'avais renvoyé l'édition
des affectations à 0.03 (plan 0.02.3, arbitrage repris tel quel). Sadik
objecte : *« si le formulaire d'inscription ne peut affecter une matière à un
prof, qui le pourra, maintenant ou plus tard ? »* — et personne ne le pourrait,
aucun autre écran ne s'en occupant. Report annulé.

**Décision — les matières deviennent un vocabulaire fermé.** Non demandé,
mais imposé par le geste : `affectations.matiere` était du texte libre, sans
conséquence tant que seule la reprise le remplissait. Dès qu'un écran le
propose, « Maths » et « Mathématiques » font deux matières, que l'emploi du
temps traitera comme deux. Toutes les autres listes de cette base sont fermées
et éprouvées une à une par `verifier-sis.mjs` ; celle-ci était la dernière
exception, et la plus exposée. Table `matieres`, dix lignes seedées depuis les
valeurs réellement enseignées, `affectations.matiere_id` en clé étrangère.
Réversible d'un mot (plan § 4).

**Contradiction — la colonne de texte ne peut pas disparaître tout de suite.**
`affectations.matiere` est `NOT NULL` ; la retirer est destructeur et se fait
à part (règle AGENTS). La route d'écriture la remplit donc encore, avec le nom
de la matière choisie, pendant que `matiere_id` porte la vérité. Les deux
formes coexistent le temps d'un passage.

**Décision — l'année se réécrit en entier.** `PUT .../affectations` porte
l'état voulu pour **une** année : ce qui n'y figure plus est retiré, les
autres années ne bougent pas. Une affectation passée reste ce qu'elle a été —
raturer l'historique d'un professeur pour corriger son année courante serait
une perte silencieuse.

**Décision — les affectations partent en second geste.** Le formulaire écrit
d'abord la personne, puis ses affectations, et seulement si la première a
réussi : des affectations qui parleraient d'une personne inexistante seraient
pires qu'une fiche incomplète.

**Contradiction (recette) — l'épreuve a touché des données réelles.** Le seul
professeur disponible pour éprouver la réécriture d'une année était réel
(EL HOSAINY, 5 affectations). Ses affectations ont été modifiées puis
**rétablies à l'identique** ; le total du centre est revenu à 69. À retenir :
un jetable se crée aussi pour une écriture, pas seulement pour un compte.
