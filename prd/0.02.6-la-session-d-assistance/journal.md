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
