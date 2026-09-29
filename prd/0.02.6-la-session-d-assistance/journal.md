# Journal — 0.02.6, la session d'assistance

## 29 sept. 2026 — ouverture

**Question → réponse (Sadik).** Faut-il une session « voir comme », alors que
la décision 8 de FOUNDATIONS interdit à l'administration l'accès aux contenus
d'autrui ? — « C'est une fonctionnalité indispensable. Elle impose de
réécrire les règles s'il le faut : c'est la logique métier qui décide, et non
une législation posée avant que les problèmes ne surviennent. N'empêche qu'il
est gênant d'accéder à du contenu dont les ayants droit pensent qu'ils sont
les seuls à le voir. Ce sera donc, s'il n'y a pas de contournement possible à
ce dernier problème, une tâche à confier à une personne fiable. »

**Contradiction — le périmètre ne peut pas être une barrière.** Depuis 0.05,
le navigateur parle directement à Stalwart avec les identifiants de la
session : cacher la Messagerie d'une session d'assistance est un fait
d'interface. Le contournement complet demanderait de refaire passer le
courrier par le socle, que 0.05 a retiré. Il n'y en a donc que de partiels
(périmètre, trace, visibilité) — d'où la personne fiable.

**Chemin écarté — le jeton et le mot de passe « maître » de Bulwark.** Le
fork amont ouvre la session à partir d'un JWT signé par une plateforme
tierce et d'identifiants maîtres dans l'environnement. Ici, ni plateforme ni
secret de plus : `sisadmin@`, connecté, porte déjà `impersonate`, et ses
propres identifiants suffisent (vérifié : `cible%sisadmin@mpstar.ma`).

**Question → réponse (Sadik).** Trois points du plan (§ 8) :
1. l'accord de la personne — « plutôt l'autre voie : l'utilisateur prend ses
   dispositions et accorde sa permission, un bon compromis » ;
2. le second facteur de `sisadmin@` — « un mot de passe d'application,
   surtout s'il ne donne pas accès à la boîte e-mail » ;
3. le lien des comptes de démonstration avec 0.10.2 — « je ne vois pas le
   lien » : retiré, les comptes de démonstration ont leurs propres données.
Puis : « Accordé. Finalise le plan, il sera exécuté plus tard. »

**Chemin écarté — le mot de passe d'application comme barrière du courrier.**
Stalwart v0.16 crée bien un `AppPassword` privé de permissions (formes
`Inherit`, `Replace { permissions }`, `Disable { permissions }` ; le compte
lui-même le crée, `x:AppPassword/set` — l'administrateur ne peut pas poser
une seconde credential). Éprouvé sur comptes jetables, un « maître » muni de
`impersonate` (`permissions: { "@type": "Merge", enabledPermissions }`) et
une cible munie d'un message :

| secret, dans `cible%maître` | session |
| --- | --- |
| mot de passe principal | 200 ; le courrier de la cible se lit |
| mot de passe d'application `Inherit` | 401 (200 en son propre nom) |
| mot de passe d'application sans lecture du courrier | 401 |
| clé d'API `Inherit` | 401 (401 aussi en Basic en son nom) |

Seul le mot de passe principal ouvre la session d'un autre : la barrière du
courrier reste d'interface.
