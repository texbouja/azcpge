# 0.18 — Journal

## 4 oct. 2026 — l'ouverture

**Numérotation.** Le chantier suit les données personnelles (0.17) dans la
suite de l'identité et des personnes : `0.18`.

**Contradiction — « dans les brouillons » ne voulait pas dire « non
parti ».** Les invitations de la scolarité du 3 oct. sont parties : 12
élèves de MP2 ont choisi leur mot de passe le soir même ou le lendemain.
Elles restaient dans les brouillons parce que le chemin d'envoi du SIS ne
les rangeait pas, défaut corrigé à part (`03b6a09d`).

**Relevé — l'invitation refusée.** Une adresse personnelle se termine en
`gmail.col` : Stalwart refuse la soumission (`noRecipients`), quatre fois
entre le 3 et le 4 oct. La carte ne dit rien de cette cause.

**Question → réponse (Sadik, 4 oct.), les trois points du plan.** Le lien
neuf, qui annule l'ancien ; la direction et `sisadmin` comme lecteurs ;
les appels retirés du journal. Sur les comptes, que la question proposait
de retirer parce qu'ils étaient « déjà tracés pour l'audit » : « on est en
train de poser une journalisation dans l'UX, ce qui va durer pour
toujours ».

**Chemin écarté — le journal lu dans les traces.** Le premier plan
composait le journal à partir de la table `traces`. Le texte libre de
`traces.detail` est écrit pour l'audit et change au gré du code. Un
journal qui doit durer aurait reposé sur lui. Le journal a donc sa table
(`evenements`), aux données fixées par sorte.

**Contradiction — le compte de la MP2.** L'entrée d'ouverture comptait 12
mots de passe choisis, dont 11 suivis d'une connexion, et 16 invitations
sans suite. Recompté sur la même table, et confirmé par le filtre « Invitées,
pas rejointes » : **11** mots de passe choisis (dont 10 suivis d'une
connexion), **17** sans suite.

**Relevé — inviter réinitialisait sans garde.** La route d'invitation
réinvitait quiconque on lui envoyait, et inviter retire le mot de passe et
ferme les sessions. Seul le bouton grisé protégeait qui avait rejoint, et
une sélection large l'aurait réinitialisé. Le serveur écarte désormais qui
a rejoint (`deja_rejointe`, lot 2).

**Chemin écarté — un lien vers chaque objet du journal.** Le plan
promettait un lien vers l'objet de chaque ligne. Une publication du LMS ne
s'ouvre que par son cours (`/lms/cours/<classe>/<matière>/p/<id>`), que
l'événement ne garde pas. La ligne dit l'objet en toutes lettres. Le lien
viendra si l'usage le demande.
