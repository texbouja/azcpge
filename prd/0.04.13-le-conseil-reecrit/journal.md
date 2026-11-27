# 0.04.13 — journal

## 26 nov. 2026

**Contradiction — le conseil naît d'un événement que l'Agenda ne crée plus.**
`GET /api/sis/conseils` ne lit que `periodes.type = 'conseil'` ; l'Agenda n'a
pas cette nature. Base : 0 conseil, 0 événement, 0 appréciation, 0
validation — le modèle peut changer sans reprise de données.

**Question → réponse (Sadik) — quatre arbitrages.** Le conseil existe de
lui-même, un par trimestre et par niveau ; il couvre le niveau, avec un
filtre de classe ; la grille choisie est celle du conseil, pour tous et pour
le bulletin ; la clôture (validations, gel, bulletins, décisions) est gardée,
rattachée. Quatre fois l'option recommandée.

**Contradiction — la règle 12 (« les coefficients vivent dans le conseil »).**
Le conseil recopiait une grille puis l'éditait. Le sélecteur la remplace :
choisir recopie, on ne retouche pas. La recopie demeure, pour qu'un conseil
clos ne change pas si la grille d'origine change.

**Question → réponse (Sadik) — les deux points du plan.** L'appréciation de
chaque professeur sur la carte : « Oui ». Les absences : « Deux nombres abs
justifiées et abs justifiées » — lu justifiées et non justifiées, comme le
bulletin.

**Lot 1 — ordre.** `conseils.periode_id` devient facultatif, `niveau` s'ajoute
(unique avec année et trimestre) : migration 0197, posée avant la bascule.
Un conseil né d'un événement (aucun en base) garderait ses classes
d'événement ; `leConseilEnBase` le nomme de son trimestre et de son niveau
sinon, et le date de sa clôture — c'est ce jour qui date le bulletin.

**Chemin écarté — ouvrir sans le droit de tenir.** Ouvrir écrit le conseil :
il reste à `conseils/tenir`. Qui consulte voit le conseil une fois ouvert.

**Lots 2 à 5.** `vueParClasse` (pur) ajoute aux bulletins vivants du niveau
les rangs et repères de classe ; `appliquerLaGrille` recopie la grille et la
retient (`conseils.bareme_id`, migration 0198, posée avant la bascule) ;
à l'ouverture, la grille par défaut de la filière. Écran : `ConseilTenu`
(Cartes, Grille ; mode, classe, élève dans l'adresse) ; l'éditeur des
coefficients est retiré, comme le plan l'annonce.

**Contradiction — la réclamation fermait au jour du conseil.** Un conseil
sans événement n'a pas de jour : `conseilDeLObjet` le trouve par le niveau
de l'élève et rend un jour sentinelle (`SANS_JOUR`), que l'écran de
l'élève ne montre pas ; la réclamation reste ouverte tant qu'il délibère.

**Relevé, à blanc (T1 MP, CCMP).** 88 élèves, 87 moyennes générales ;
CCMP ne porte pas la CAT — elle ne compte pas sous cette grille.

## 27 nov. 2026

**Question → réponse (Sadik) — l'export de la grille.** Bouton d'export,
NOM et Prénom séparés, colonne des identifiants ; puis « que le xlsx exporté
porte lui-même la possibilité de changer de grille de coefficients. Les
moyennes doivent être des formules ». Classeur à deux feuilles : la grille
du conseil (sélecteur en D1, ligne *Coef.* en INDEX/MATCH sur *Grilles*,
moyenne générale et rangs en SUMPRODUCT/COUNTIFS/RANK) et *Grilles*. La
bibliothèque n'écrit pas de validation : la liste déroulante est glissée
dans le XML (`poserLaListe`), après `figerLesValeurs`. Essai à blanc sur le
conseil T1 MP (grille X) : 86 moyennes gardées identiques à l'écran, 2
vides des deux côtés. Pas de tableur sur la machine : le calcul par un
tableur reste à voir à l'ouverture.

**Question → réponse (Sadik) — la portée d'un professeur sur les notes.**
« Un prof dont la classe est incluse dans un conseil doit pouvoir voir la
grille de toutes les classes du conseil » ; puis : « La portée d'un prof doit
normalement être calée sur toutes les classes où il intervient (colles
comprises) […] implémenter ces droits à un niveau central ». `porteeSurLesNotes`
(`lib/sis/portee-des-notes.ts`) : la portée générale, plus, pour qui enseigne,
les classes de ses colles et simulations (règle des relevés, 0.04.10), par le
lien `enseigne_anterieur`. Employée par le conseil (liste, écran, export,
clôture en lecture) et le bulletin ; *Devoirs* et la saisie gardent la portée
générale — voir un DS n'y donne pas la main. Relevé : boujaida.sadik MP2 →
MP*, MP1, MP2 ; taibi.mimoun MP* → MP*, MP1, MP2.

**Chemin écarté — contourner la portée dans le seul conseil.** Proposé puis
retiré à la demande de Sadik : la règle doit valoir partout où un professeur
lit des notes. Le conseil garde en plus sa règle à lui : qui y entre voit
toutes ses classes.
