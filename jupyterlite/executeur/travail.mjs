/**
 * **Le Worker d'exécution** (chantier 0.70.1) — Pyodide, depuis la
 * distribution servie par ce conteneur. Les cellules d'une page partagent un
 * même espace de noms, comme un notebook.
 *
 * Chaque sortie part au fil de l'exécution, en données :
 *   { type: 'sortie', id, genre, texte }
 * genre ∈ flux (stdout), erreur-flux (stderr), texte, latex, svg, png
 * (base64), markdown, erreur, interact ; puis { type: 'fini', id, ok }.
 *
 * **@interact** (0.70.3, `interaction.py`) : la description des contrôles
 * part en sortie `interact` ; une sortie produite par la fonction porte la
 * `zone` de son interaction. `{ type: 'interagir', id, interaction, valeurs }`
 * la réexécute.
 */
import { loadPyodide } from '../../static/pyodide/pyodide.mjs';

let courant = null;
let zone = null;
const sortie = (genre, texte) => postMessage({ type: 'sortie', id: courant, genre, texte: String(texte), ...(zone ? { zone } : {}) });

const PRELUDE = `
import base64, io, sys, traceback
import _azcpge

_GENRES = (('_repr_latex_', 'latex'), ('_repr_svg_', 'svg'), ('_repr_markdown_', 'markdown'), ('_repr_png_', 'png'))

def _sympy_dedans(objet, profondeur=0):
    # Une liste, un n-uplet, un ensemble ou un dictionnaire qui porte un objet
    # sympy — une expression ou une matrice, jusqu'à trois niveaux (les
    # \`eigenvects\`) : en LaTeX, comme Jupyter les montre (init_printing).
    if 'sympy' not in sys.modules or profondeur > 3:
        return False
    import sympy
    if profondeur and isinstance(objet, (sympy.Basic, sympy.MatrixBase)):
        return True
    if isinstance(objet, dict):
        elements = list(objet.keys()) + list(objet.values())
    elif isinstance(objet, (list, tuple, set, frozenset)):
        elements = list(objet)
    else:
        return False
    return any(_sympy_dedans(e, profondeur + 1) for e in elements)

def _riche(objet):
    if _sympy_dedans(objet):
        import sympy
        # Chaîne brute : ce préambule passe par un gabarit JavaScript, qui
        # mange une barre oblique sur deux.
        return 'latex', r'$\\displaystyle ' + sympy.latex(objet) + '$'
    for methode, genre in _GENRES:
        f = getattr(objet, methode, None)
        if not callable(f):
            continue
        try:
            r = f()
        except Exception:
            continue
        if isinstance(r, tuple):
            r = r[0]
        if r is None:
            continue
        if genre == 'png' and isinstance(r, (bytes, bytearray)):
            r = base64.b64encode(r).decode()
        return genre, r
    return 'texte', repr(objet)

def display(*objets, **_):
    for o in objets:
        _azcpge.sortie(*_riche(o))

def _figures():
    if 'matplotlib.pyplot' not in sys.modules:
        return
    import matplotlib.pyplot as plt
    for n in plt.get_fignums():
        tampon = io.StringIO()
        plt.figure(n).savefig(tampon, format='svg', bbox_inches='tight')
        _azcpge.sortie('svg', tampon.getvalue())
    plt.close('all')

def _erreur(e):
    # La trace, sans les cadres de Pyodide : à partir de la cellule.
    pile = traceback.extract_tb(e.__traceback__)
    pile = [c for c in pile if c.filename == '<cellule>'] or pile[-1:]
    lignes = traceback.format_list(pile) + traceback.format_exception_only(type(e), e)
    _azcpge.sortie('erreur', 'Traceback (most recent call last):\\n' + ''.join(lignes))
`;

const pret = (async () => {
  const py = await loadPyodide({ env: { MPLBACKEND: 'agg' } });
  py.setStdout({ batched: (t) => sortie('flux', t) });
  py.setStderr({ batched: (t) => sortie('erreur-flux', t) });
  py.setStdin({ error: true });
  py.registerJsModule('_azcpge', { sortie, zone: (z) => void (zone = z ?? null) });
  const espace = py.globals.get('dict')();
  await py.runPythonAsync(PRELUDE, { globals: espace });
  // `interact`, `slider`… : là d'office, comme chez Sage.
  const interaction = await (await fetch(new URL('./interaction.py', import.meta.url))).text();
  await py.runPythonAsync(interaction, { globals: espace, filename: 'interaction.py' });
  return { py, espace };
})();

const EXECUTER = `
from pyodide.code import eval_code_async
async def _executer(source):
    # \`display\` d'IPython, sans noyau, n'imprime qu'un repr : le nôtre le
    # remplace avant que la cellule ne l'importe.
    if 'IPython' in source and 'IPython.display' not in sys.modules:
        import IPython.display, IPython.core.display_functions
        IPython.display.display = IPython.core.display_functions.display = display
    try:
        valeur = await eval_code_async(source, globals(), filename='<cellule>')
    except BaseException as e:
        _figures()
        _erreur(e)
        return False
    # Comme dans Jupyter : la valeur de la cellule, puis ses figures.
    if valeur is not None:
        display(valeur)
    _figures()
    return True
`;

let suite = Promise.resolve();
onmessage = (e) => {
  const m = e.data;
  // Une cellule — ou une interaction — après l'autre, dans l'ordre reçu.
  if (m?.type === 'executer') suite = suite.then(() => executer(m.id, m.code));
  else if (m?.type === 'interagir') suite = suite.then(() => interagir(m.id, m.interaction, m.valeurs));
};

async function interagir(id, interaction, valeurs) {
  courant = id;
  let ok = false;
  try {
    const { py, espace } = await pret;
    ok = espace.get('_rejouer')(String(interaction), py.toPy(valeurs ?? {})) === true;
  } catch (err) {
    sortie('erreur', String(err?.message ?? err));
  }
  postMessage({ type: 'fini', id, ok });
  courant = null;
  zone = null;
}

let executerPret = null;
async function executer(id, code) {
  courant = id;
  let ok = false;
  try {
    postMessage({ type: 'etat', id, etat: 'chargement' });
    const { py, espace } = await pret;
    executerPret ??= py.runPythonAsync(EXECUTER, { globals: espace });
    await executerPret;
    await py.loadPackagesFromImports(code, { messageCallback: () => {}, errorCallback: (t) => sortie('erreur-flux', t) });
    postMessage({ type: 'etat', id, etat: 'execution' });
    ok = (await espace.get('_executer')(code)) === true;
  } catch (err) {
    sortie('erreur', String(err?.message ?? err));
  }
  postMessage({ type: 'fini', id, ok });
  courant = null;
}
