# Journal — 0.20, le socle LMS

## 23 sept. 2026 — ouverture

**Question (lecture du draft).** « LMS reprend la division écran de LMS » :
lu comme « de SIS » — coque, rail, barre latérale de `components/sis/sis-app.tsx`.
Plan § 6 écrit sur cette lecture. À confirmer.

**Contradiction.** Le draft renvoie les colles à « un chantier à part » ;
`prd/0.06-les-colles/` est déjà ouvert (draft, journal, pas de plan) dans la
suite ordinaire. Question posée au plan § 10.5.

**Chemin écarté — le compte de groupe de la classe comme stockage des pièces.**
Mesuré (groupe jetable, deux élèves membres, un professeur non membre) : le
compte de groupe figure dans la session des membres (`isPersonal: false`,
`isReadOnly: false`) ; un membre y crée un `FileNode`, un autre membre le
voit et le **détruit** ; le non-membre reçoit `forbidden` (« You do not have
access to account »). Aucune ACL ne protège un membre d'un autre.

**Mesure retenue — dossier du professeur partagé en lecture.** `shareWith`
`{<groupe>: mayRead}` et `{<compte nommé>: mayRead}` sur le dossier de
publication : le `FileNode` enfant est lisible (`myRights.mayRead` hérité),
le blob se télécharge par le `downloadUrl` de la session sur l'`accountId` du
professeur (200) ; `FileNode/set destroy` → `forbidden`.

**Contradiction (outillage).** `admin@mpstar.ma` ne peut accorder ni le rôle
`superStaff` (`n`) ni le rôle `Default` des groupes (`forbidden`, « not
authorized to grant permissions »). Les épreuves emploient donc un groupe sans
rôle et un compte « direction » sous `tutor` ; le partage nominatif ne dépend
pas du rôle.

**Incident d'épreuve, réparé.** Un lot `x:Account/set create` partiellement
refusé a laissé trois utilisateurs et un groupe `epreuve-lms-*` : le script ne
retenait les identifiants qu'en cas de succès total. Détruits aussitôt,
annuaire recompté à 246, aucun `epreuve`. Le script retient désormais les
créations partielles.
