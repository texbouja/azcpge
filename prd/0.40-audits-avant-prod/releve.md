# 0.40 — Le relevé

Une table par axe (plan § 3). **Gravité** : **bloquant** — pas de
production tant qu'il demeure ; **rentrée** — la production tient, pas une
année ; **à suivre** — réel, sans risque immédiat. Ce qui a été contrôlé et
trouvé sain s'écrit aussi, en une ligne : un point non noté est un point
non vu.

## C. Les droits

Épreuves du 3 oct., en ligne : un `superStaff` jetable (détruit,
recompté) ; l'élève, le professeur et le colleur par *Voir comme* sur la
démonstration ; un identifiant réel de chaque sorte d'objet (élève,
enseignant, classe, devoir, séance, colle, évaluation, publication,
absence, conseil, cohorte), lu en base. Les écritures ne visent que des
objets de démonstration.

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| C1 | **Le rôle `admin` lit et écrit la scolarité** : notes (saisir, rectifier), appréciations, fiches, conseils, absences, et lit tout le LMS (`consulter_tout`). `FOUNDATIONS`, décision 8 : « l'administration administre, elle ne lit pas ». | `rbac_ecrans` (inventaire § 5) | rentrée — **à trancher** : voulu pour `sisadmin@`, ou à retirer | chantier des droits |
| C2 | La couverture des épreuves d'attaque est mince : quatre cas pour l'élève, aucun sur les identifiants d'autrui (`lib/__tests__/sis-attaque.test.ts`). Les épreuves de ce lot ne sont rejouables que de main d'homme. | lecture | à suivre | les épreuves de ce lot, en tests de routes |

**Sain.**
- **Sans session** : les 39 routes sans garde reconnue (inventaire § 1) rendent 401, 403 ou 404 — sauf ce qui est public par nature (`config`, `plugins`, `og-image`, `pwa-icon`, `plugin-signing-pubkey`) et `auth/stalwart-context`, qui répond 200 sans rien écrire (0.15.1). Les routes de Bulwark fermées par 0.15.1 rendent toujours 404.
- **L'élève, le professeur, le colleur hors de leur portée** : 27 lectures d'objets réels, chacune 404 ou 405 pour les trois ; les listes (`appreciations`, `colles`, `absences`, `moi`) ne rendent que la démonstration.
- **Les écritures hors du rôle** : noter, publier, rendre complet, faire l'appel, choisir une voie, imprimer les rapports — 404 pour l'élève ; le professeur ne note pas (règle 1) et n'a pas les rapports de la direction.
- **Le `superStaff`** n'atteint pas l'administration de Bulwark (`/api/admin/config`, `audit`, `plugins`, `themes`, `marketplace`, `partage` : 401) ni celle de l'identité (`/api/identite/admin/*` : 403).
- 0.22.2 a ajouté ses propres épreuves (plan 0.22.2, § 9) : le fil d'une colle, l'énoncé retenu, les rapports de la direction.

**Non éprouvé dans ce lot** : un `staff` et un `tutor` réels sur les classes
d'un autre (les jetables n'ont pas de fiche, donc pas de portée — constat de
0.22) ; le Drive du centre (dépôt à l'aveugle, 0.21) — au lot 6, avec les
quotas.

## B. L'identité

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| B1 | **Une seconde porte d'administration** : le tableau de bord de Bulwark s'ouvre encore par un mot de passe partagé (`ADMIN_PASSWORD`, dans `azcpge.env`, haché dans `admin.json`), sans TOTP, à côté de l'identité du socle. Limité en débit. Il donne la configuration, et l'envoi de greffons et de thèmes (`pluginsUploadEnabled: true`). « Basculement, pas coexistence. » | `/api/admin/auth` : `enabled: true` ; `lib/admin/password.ts` | **bloquant** — **à déclarer** : est-ce une faille au sens du § 7 ? | lot 3 |

## E. Les données personnelles

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| E1 | **Aucune politique de confidentialité** n'est liée à l'écran de connexion (`loginPrivacyPolicyUrl` vide) ; des données d'élèves, mineurs pour une part, sont tenues (loi 09-08). | `/api/config` | rentrée | lot 9 |
| E2 | `/api/translate` envoie le texte d'un courrier à MyMemory (`api.mymemory.translated.net`) quand `LIBRETRANSLATE_URL` n'est pas posé. | inventaire § 4 | à examiner | lot 9 |

## J. La surface héritée

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| J1 | **`/api/favicon` sans session** : n'importe qui fait interroger `icons.duckduckgo.com` par le serveur, pour n'importe quel domaine ; et, pour les comptes, le domaine de chaque correspondant part chez DuckDuckGo. | épreuve anonyme : `?domain=example.com` → 200 `image/png` | rentrée | lot 4 |
