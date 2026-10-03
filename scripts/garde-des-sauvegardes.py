#!/usr/bin/env python3
"""**La garde des sauvegardes de la nuit** (chantier 0.10.3, lot 1).

Lit sur l'entrée les nuits présentes (`AAAA-MM-JJ`, une par ligne), et le
jour de référence en argument ; rend celles à effacer. Restent :
- les sept dernières nuits ;
- sur huit semaines, la dernière nuit de chaque semaine ;
- sur un an, la première nuit de chaque mois.

Pur : aucune horloge, le jour vient en argument (AGENTS.md, Heures).
"""
import sys
from datetime import date, timedelta


def a_effacer(nuits, jour):
    nuits = sorted({n for n in nuits})
    garder = set()
    for n in nuits:
        if (jour - date.fromisoformat(n)).days < 7:
            garder.add(n)
    semaines = {}
    for n in nuits:
        d = date.fromisoformat(n)
        if (jour - d).days < 56:
            cle = d.isocalendar()[:2]
            semaines[cle] = max(semaines.get(cle, n), n)
    garder.update(semaines.values())
    mois = {}
    for n in nuits:
        d = date.fromisoformat(n)
        if (jour - d).days < 366:
            mois[n[:7]] = min(mois.get(n[:7], n), n)
    garder.update(mois.values())
    return [n for n in nuits if n not in garder]


if __name__ == '__main__':
    jour = date.fromisoformat(sys.argv[1])
    nuits = [l.strip() for l in sys.stdin if l.strip()]
    print('\n'.join(a_effacer(nuits, jour)))
