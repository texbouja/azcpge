# Journal — 0.03.10, les types et les natures

## 1ᵉʳ nov. 2026 — l'ouverture

**Chemin écarté — renommer les clés existantes.** « Les noms ne sont plus
inscrits en dur dans la base » se lit de deux façons : plus de liste de noms
dans le schéma (les `CHECK`), ou plus de mot comme clé (`cours`, `vacance`).
La seconde réécrirait toutes les séances, les règles, les périodes et le
code qui désigne les natures du socle, pour un gain nul à l'écran. Les
`CHECK` partent, la table les remplace ; les clés existantes restent des
identifiants ; une nature neuve reçoit une clé sans nom.

**Question → réponse (Sadik)** : l'Atelier, *Type* de l'emploi du temps ?
Demandé d'abord, puis : « “atelier” est déjà dans les “Nature” de
l'Agenda, ça lui convient mieux. » Il reste une nature de période ; les
Paramètres permettront de le cocher aussi comme *Type*.

## 1ᵉʳ nov. 2026 — l'épreuve

**Contradiction — une nature d'origine s'effaçait.** L'épreuve a voulu
montrer qu'une nature portée ne s'efface pas, en retirant l'Atelier : rien
ne le portait, et il s'est effacé de la table en ligne. Rétabli aussitôt,
sa clé d'origine (`atelier`) comprise ; aucune séance, règle ni période ne
le désignait. Le défaut est réel : le code désigne des natures d'origine par
leur clé (le devoir et sa matière, le concours blanc et ses semaines).
Désormais seule une nature ajoutée (`n-…`) s'efface ; une nature d'origine
se décoche.

**Contradiction — « Interrompt les cours » ne disait pas la journée entière.**
La direction a créé une nature « rencontre », *Interrompt les cours*, et y a
posé « PRÉSENTATION CONCOURS » le jeudi 5 nov., 18 h – 20 h, en MPSI1 à
MPSI4 : le calcul a retiré la journée entière des quatre classes, comme des
vacances. Pas un incident (Sadik : « un malentendu sur la signification
d'une option ») : le comportement est celui des vacances, le libellé ne le
disait pas. Ajouté : *Remplace les cours* (son créneau seul, dès la pose ;
migration 0165), et le recalcul des classes quand le comportement d'une
nature change. Sadik : « rien ne permet de réparer une telle maladresse
dans l'interface » — voir plus bas.

**Question → réponse (Sadik)** : « rien ne permet de réparer une telle
maladresse dans l'interface ». Deux voies désormais : changer le
comportement de la nature dans *Paramètres* recalcule ses classes ; et dans
l'Agenda, une période posée ou corrigée offre *Annuler* trente secondes
(0.96) — retirée, ou rendue à ce qu'elle était, réintégrée si elle l'était.

**Chemin écarté — réparer le jeudi 5 nov. par un script.** Le classifieur
de l'agent a refusé l'écriture directe dans la base ; la réparation passe
par *Paramètres* : « rencontre » sur *Remplace les cours*.

Sadik : ce cas relève d'une rubrique neuve, les **mésusages**
(`docs/misuse/2026-11-01-une-rencontre-vide-une-journee.md`) — l'erreur
d'un membre qui mène à une incohérence, dont la plateforme répond.

**Question → réponse (Sadik)** : que fait *Remplace* ? « “Remplace des
séances” pose donc des séances. Si le créneau choisi est libre elle se
contente de poser, sinon elle remplace. Elle doit avoir le bouton
“Intégrer”, et c'est lui qui rend effectif le changement dans l'EDT. »
*Pose des séances* s'ajoute donc sans rien retirer ; *Remplace des séances*
prend le créneau ; l'un et l'autre par *Intégrer*. *Interrompt* garde le
sens des vacances. Le devoir, l'atelier, le conseil, qui remplaçaient sous
`pose`, passent à `remplace` (migration 0166) ; le code tolère les deux
formes en attendant.

**Question → réponse (Sadik)** : la salle d'une période ? « Les natures qui
posent des séances doivent avoir une salle. Si elle reste vide, elle est
ignorée, sinon elle est reportée dans l'EDT et dans le calendrier. » Une
colonne `periodes.salle` (migration 0167), passée aux séances à
l'intégration ; le rattrapage de colle garde la sienne dans sa face.
