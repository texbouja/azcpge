"""
**@interact dans les cellules** (chantier 0.70.3) — le protocole de
SageMathCell (`interact_sagecell.py`), sans Sage ni ipywidgets.

`@interact` décrit les contrôles de la fonction, en données ; le socle les
dessine. La fonction s'exécute aux valeurs par défaut, puis à chaque
changement (`_rejouer`) ; ses sorties portent la zone de l'interaction, et
remplacent celles d'avant.

Les écritures : celles de Sage (`slider`, `checkbox`, `selector`,
`input_box`) et les abréviations de SageMathCell et d'ipywidgets
(prd/0.70.3-interact, relevé § 3 et § 5).
"""
import ast
import inspect
import json
import secrets
from fractions import Fraction

import _azcpge

_VALEURS_MAX = 10000


class _Controle:
    """Un contrôle : sa description pour le socle, et la valeur qu'il rend."""

    def __init__(self, genre, defaut, etiquette=None, **options):
        self.genre = genre
        self.defaut = defaut
        self.etiquette = etiquette
        self.options = options

    def description(self, nom):
        d = {'nom': nom, 'genre': self.genre, 'etiquette': self.etiquette if self.etiquette is not None else nom}
        d.update(self.options)
        d['defaut'] = self.brut(self.defaut)
        return d

    def brut(self, valeur):
        """La valeur, telle que le socle la manie : son rang, pour un contrôle à valeurs listées."""
        return _rang(self._valeurs, valeur) if hasattr(self, '_valeurs') else valeur

    def valeur(self, brute):
        """Ce que reçoit la fonction, depuis ce qu'envoie le socle."""
        if hasattr(self, '_valeurs'):
            i = int(brute)
            return self._valeurs[max(0, min(i, len(self._valeurs) - 1))]
        if self.genre == 'case':
            return bool(brute)
        if self.genre == 'curseur':
            return max(self.options['min'], min(float(brute), self.options['max']))
        if self.genre == 'texte':
            return self._convertir(str(brute))
        return brute

    def _convertir(self, texte):
        type_ = getattr(self, '_type', None)
        if type_ is str or isinstance(self.defaut, str):
            return texte
        try:
            return (type_ or ast.literal_eval)(texte)
        except Exception:
            return texte


def _rang(valeurs, v):
    for i, w in enumerate(valeurs):
        try:
            if w == v:
                return i
        except Exception:
            pass
    return 0


def _discret(genre, valeurs, defaut, etiquette, **options):
    valeurs = list(valeurs)[:_VALEURS_MAX]
    if not valeurs:
        raise ValueError('aucune valeur')
    c = _Controle(genre, valeurs[0] if defaut is None else defaut, etiquette, valeurs=[_texte(v) for v in valeurs], **options)
    c._valeurs = valeurs
    return c


def _texte(v):
    """Le libellé d'une valeur listée : un nombre sans décimales inutiles, le reste par `str`."""
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return str(int(v)) if v == int(v) and abs(v) < 1e15 else f'{v:.6g}'
    return str(v)


def _bornes(a, b, pas):
    """De a à b, bornes comprises, au pas donné ; exact pour des entiers et des fractions."""
    if all(isinstance(x, int) for x in (a, b, pas)):
        return list(range(a, b + (1 if pas > 0 else -1), pas))
    fa, fb, fp = (Fraction(str(x)) for x in (a, b, pas))
    n = int((fb - fa) / fp)
    return [float(fa + k * fp) for k in range(n + 1)]


def _continu(a, b, defaut=None, etiquette=None, pas=None):
    a, b = (float(a), float(b)) if a <= b else (float(b), float(a))
    if a == b:
        raise ValueError(f'intervalle vide : ({a}, {b})')
    return _Controle('curseur', a if defaut is None else float(defaut), etiquette, min=a, max=b, pas=pas or (b - a) / 100)


# — Les écritures de Sage ————————————————————————————————————————————————

def slider(vmin, vmax=None, step_size=None, default=None, label=None, display_value=True):
    """Un curseur (Sage) : sur une liste de valeurs, de `vmin` à `vmax` au pas `step_size`, ou continu."""
    if vmax is None:
        return _discret('curseur-liste', vmin, default, label)
    if step_size is not None:
        return _discret('curseur-liste', _bornes(vmin, vmax, step_size), default, label)
    return _continu(vmin, vmax, default, label)


def checkbox(default=True, label=None):
    """Une case (Sage)."""
    return _Controle('case', bool(default), label)


def selector(values, label=None, default=None, **_):
    """Une liste de choix (Sage)."""
    return _discret('choix', values, default, label)


def input_box(default='', label=None, type=None, **_):
    """Un champ (Sage) ; la saisie convertie au type du défaut, ou par `type`."""
    c = _Controle('texte', default, label)
    # Le type reste ici : il ne part pas au socle.
    c._type = type
    return c


# — Les abréviations ————————————————————————————————————————————————————

def _controle(defaut):
    etiquette = None
    if isinstance(defaut, tuple) and len(defaut) == 2 and isinstance(defaut[0], str) and not isinstance(defaut[1], str):
        etiquette, defaut = defaut
    if isinstance(defaut, _Controle):
        if etiquette is not None:
            defaut.etiquette = etiquette
        return defaut
    if isinstance(defaut, bool):
        return _Controle('case', defaut, etiquette)
    if isinstance(defaut, str):
        return _Controle('texte', defaut, etiquette)
    if isinstance(defaut, (list, range, dict)):
        if isinstance(defaut, dict):
            c = _discret('choix', list(defaut.values()), None, etiquette)
            c.options['valeurs'] = [str(k) for k in defaut]
            return c
        return _discret('choix', defaut, None, etiquette)
    if isinstance(defaut, tuple) and len(defaut) in (2, 3) and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in defaut):
        a, b, *pas = defaut
        if all(isinstance(x, int) for x in defaut):
            # Des entiers : un curseur entier, comme ipywidgets (relevé § 5).
            return _discret('curseur-liste', _bornes(a, b, pas[0] if pas else 1), None, etiquette)
        if pas:
            return _discret('curseur-liste', _bornes(a, b, pas[0]), None, etiquette)
        return _continu(a, b, None, etiquette)
    if isinstance(defaut, tuple) and len(defaut) > 3:
        return _discret('curseur-liste', defaut, None, etiquette)
    raise TypeError(f'pas de contrôle pour {defaut!r}')


# — L'interaction ———————————————————————————————————————————————————————

_interactions = {}
# Les identifiants portent la marque de cette session Python : relancée, elle
# ne reprend pas ceux d'avant, qu'une cellule ancienne pourrait encore viser.
_SESSION = secrets.token_hex(4)


def interact(f=None, **controles):
    """`@interact`, `@interact(n=(1, 10))` ou `interact(f, n=(1, 10))`."""
    if f is None:
        return lambda g: interact(g, **controles)
    params = inspect.signature(f).parameters
    decrits = {}
    for nom, p in params.items():
        if nom in controles:
            decrits[nom] = _controle(controles[nom])
        elif p.default is not inspect.Parameter.empty:
            decrits[nom] = _controle(p.default)
        else:
            raise TypeError(f'{f.__name__} : « {nom} » n’a ni valeur par défaut ni contrôle')
    ident = f'{_SESSION}-{len(_interactions) + 1}'
    _interactions[ident] = (f, decrits)
    _azcpge.sortie('interact', json.dumps({'id': ident, 'controles': [c.description(n) for n, c in decrits.items()]}))
    _appeler(ident, {n: c.defaut for n, c in decrits.items()})
    return f


def _appeler(ident, valeurs):
    f, _ = _interactions[ident]
    _azcpge.zone(ident)
    try:
        valeur = f(**valeurs)
        if valeur is not None:
            display(valeur)  # noqa: F821 — défini par le préambule du Worker
    except BaseException as e:
        _figures()  # noqa: F821
        _erreur(e)  # noqa: F821
        return False
    finally:
        _azcpge.zone(None)
    _azcpge.zone(ident)
    try:
        _figures()  # noqa: F821
    finally:
        _azcpge.zone(None)
    return True


def _rejouer(ident, brutes):
    """Un changement venu du socle : la fonction, aux nouvelles valeurs."""
    if ident not in _interactions:
        return False
    _, decrits = _interactions[ident]
    brutes = brutes.to_py() if hasattr(brutes, 'to_py') else dict(brutes)
    valeurs = {}
    for nom, c in decrits.items():
        valeurs[nom] = c.valeur(brutes[nom]) if nom in brutes else c.defaut
    return _appeler(ident, valeurs)
