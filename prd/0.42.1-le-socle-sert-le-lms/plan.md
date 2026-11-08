# 0.42.1 — Le socle sert le LMS

**Gelé le 8 nov. 2026 (Sadik) : ne se lance pas dans l'immédiat. À
discuter — rien n'est implémenté.**

*Point de départ, si le chantier reprend* : 0.42 est clos et tourne — les
publications de cours vivent chez leurs auteurs, partagées par le calcul
unique, réparées chaque nuit ; les originaux sont rangés sous `À ranger/`.
Ce chantier propose de remplacer ce montage, non de le terminer.

Sadik, 8 nov. 2026, après les lots 5 à 10 de 0.42 : « Tout cela me semble
trop délicat à maintenir (des interventions locales peuvent casser bien des
choses). La faute peut être est qu'on impose des contraintes à Files en
dehors de ce pour quoi il est prévu. » Puis, en prospection : Supabase
ferait-il mieux, le socle y migrant, Stalwart et Bulwark en devenant des
clients, la plateforme restant sur Next.js ?

## 1. Le constat

**Deux endroits décident qui lit un fichier du LMS.** La base du socle sait
qui doit voir une publication ; Stalwart applique ses propres partages. Il
faut donc recopier l'un dans l'autre, et chaque limite de Stalwart se paie
d'un contournement :

| ce qu'il a fallu | pourquoi |
| --- | --- |
| sept écrivains de partages, un calcul unique, une réparation chaque nuit (0.42, lots 5, 6) | la règle vit en base, l'accès dans Stalwart |
| les portes `entrees/<groupe>` (0.21), puis le retrait-remise des appartenances (0.42, lot 10.2) | un compte partagé pour la première fois à un groupe n'entre pas dans la session des membres (mesuré sur v0.16.24) |
| les entrées « tenues » par le LMS, distinguées dans la fenêtre de partage (0.42, lot 8) | l'auteur et le LMS écrivent le même partage |
| la corbeille du socle (0.42, lot 8) | Stalwart n'en a pas |
| `maxShares` = 42 | une cohorte nombreuse ne tient pas élève par élève |

Le 8 nov., pendant la copie (0.42, lot 10.5), le retrait-remise des
appartenances a fait échouer des sessions un instant : une intervention
locale en a cassé une autre. C'est le symptôme que Sadik nomme.

## 2. Le principe

**Le socle seul décide qui lit un fichier du LMS, et le sert lui-même,
selon ses règles en base, au moment de la lecture.** Rien à recopier :
aucun partage Stalwart ne porte un droit du LMS.

C'est déjà le modèle du Mur depuis 0.66 : ses fichiers sont lus par le
socle, sans partage, et rien n'y casse.

*Files* redevient ce pour quoi il est prévu : le drive personnel de
chacun, et les partages qu'il fait lui-même.

## 3. Deux voies

| | **A — le socle, ce qui existe** | **B — Supabase** |
| --- | --- | --- |
| les règles d'accès | en base (Postgres), appliquées par les routes du socle | en base, par les politiques RLS de Supabase Storage |
| où vivent les octets | un compte Stalwart que seul le socle lit (comme le Mur), ou un stockage objet (MinIO, Garage) | Supabase Storage |
| l'identité | Better Auth, fournisseur OIDC de Stalwart et d'Overleaf, en production depuis 0.15 | Supabase Auth ; son serveur OAuth 2.1 / OIDC est en bêta publique depuis le 4 déc. 2025 |
| ce qui s'ajoute à la machine | rien (ou un stockage objet) | Auth, PostgREST, Realtime, Storage, Kong, Studio — à tenir à jour, sauvegarder, fouiller (« aucun mouchard ») |
| la migration | les fichiers des publications, la lecture du LMS | la même, plus l'identité entière (comptes, mots de passe, TOTP, clés d'accès), et l'OIDC de Stalwart et d'Overleaf : 0.15 refait |
| ce qui ne bouge pas | Stalwart (courrier, *Files*), Bulwark, Next.js | idem |

**Recommandation : A.** Supabase réglerait le problème par son principe —
une seule source de règles, appliquées à la lecture —, pas par sa pile. Le
principe s'applique avec ce que le socle a déjà.

## 4. Ce que la voie A retire, et ce qu'elle garde

**Retire** : le remède des appartenances (0.42, lot 10.2) ; les portes
(0.21) ; la réparation de nuit des partages du LMS ; les écrivains de
partages du LMS (publication, pièces, archives, colles, cahier, TIPE) ; la
distinction des entrées tenues dans la fenêtre de partage ; la limite des
42 destinataires pour le LMS.

**Garde** : la corbeille (0.42, lot 8) ; la propriété de l'auteur
(FOUNDATIONS, 8 nov.), qui devient une règle en base — il retire ce qu'il
veut, son départ fait passer ses publications au compte de service, son
remplaçant les lit sans les modifier ; les règles de lecture existantes
(classes, cohortes, direction fermée par l'auteur, archives).

**Perd** : « l'auteur édite sa publication depuis *Files* » (Sadik,
3 nov.). Le LMS donnerait *Ouvrir dans l'éditeur* (Markdown, OnlyOffice),
qui sert le même besoin sans partage.

**Les espaces d'équipe** pourraient devenir les espaces natifs des groupes
Stalwart, que leurs membres voient (mesuré, 0.42, lot 7) — dans *Files*,
pour ce pour quoi il est prévu.

## 5. Les questions, avant tout lot

1. **La voie** : A, ou B ?
2. **Où vivent les octets** (voie A) : le compte `lms`, lu par le socle
   seul, ou un stockage objet ?
3. **Les copies faites chez les auteurs** (0.42, lot 10.5) : elles restent
   leur exemplaire dans *Mes publications*, le LMS servant le sien ; ou
   le LMS sert celles-là, au nom de l'auteur ?
4. **Éditer depuis *Files*** : abandonné pour *Ouvrir dans l'éditeur* ?
5. **Le périmètre** : les publications seules d'abord, ou aussi les colles,
   le cahier de textes, le TIPE, dont les fichiers passent aussi par des
   partages ?

**8 nov., l'après-midi** — Sadik répond par l'Éditeur (0.32.24) : il
devient le module central de toute édition ; un fichier pris dans *Files*
y entre en **copie autonome**, comme d'un disque ; on ouvre encore un
Markdown de *Files* dans l'Éditeur, qui respecte les règles de Stalwart ;
les bureautiques se convertissent en PDF partout. Cela tranche les
questions 3 (les fichiers du LMS sont à la plateforme) et 4 (on n'édite
plus une publication depuis *Files*), et penche pour la voie A. Restent
1, 2 et 5 — et FOUNDATIONS (0.32.24, question 1).

## 6. Les lots (esquisse, à reprendre après la discussion)

1. La lecture servie par le socle, à côté des partages (les deux formes).
2. Les écrans du LMS lisent par le socle.
3. Les partages du LMS se retirent, par étape nommée, relevé avant et après.
4. Ce que 0.42 avait posé pour les partages se retire (remède, portes,
   réparation de nuit).
5. *Files* ne montre que les partages de chacun.

## 7. En attendant

**L'Éditeur (0.32.24) est gelé** : ce chantier en dépend.

Sources : [Supabase — OAuth 2.1 Server](https://supabase.com/docs/guides/auth/oauth-server),
[annonce du 4 déc. 2025](https://supabase.com/blog/oauth2-provider).
