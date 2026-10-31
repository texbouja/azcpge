# Journal — 0.20.5

## 31 oct. 2026

**Contradiction — la clé du minuteur et l'identité dans le socle.** Le plan
0.20 (§ 9) fait agir le minuteur par un mot de passe d'application ; 0.15.2
a fermé le web aux mots de passe le 3 oct. sans reprendre ce chemin.
Éprouvé : la clé de `demo.prof`, valide jusqu'au 1ᵉʳ déc., reçoit 401 en
JMAP, au socle comme chez Stalwart ; le jeton que le socle signe pour un
auteur ouvre sa session (200) et voit le compte `lms`.

**Chemin écarté — rouvrir l'authentification par mot de passe en JMAP pour
les seuls mots de passe d'application.** Ce serait rouvrir sur le web ce
que 0.15.2 a fermé, pour un usage que le socle couvre déjà en signant.

**Question → réponse (Sadik)** : l'échec d'une pièce, que seul le journal
du socle portait, s'écrit-il pour son auteur ? — « Corrige-le comme tu l'as
suggéré. » Il s'écrit sur la publication (`echec`), comme celui d'une
publication programmée ; le libellé devient « Programmation non exécutée à
l'heure prévue », la publication pouvant être parue quand sa pièce attend.
