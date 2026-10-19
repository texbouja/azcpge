/**
 * **La page d'exécution** (chantier 0.70.1) — encadrée par le socle, elle
 * reçoit le code d'une cellule, le fait exécuter par Pyodide dans un Worker,
 * et rend la sortie en données. Elle ne rend jamais de HTML : la mise en forme
 * est l'affaire du socle.
 *
 * **Qui peut l'encadrer** se dit à un seul endroit : `frame-ancestors`, dans
 * le nginx du conteneur. Ici, on n'écoute que la page qui encadre.
 *
 * *Interrompre* termine le Worker et en lance un neuf : sans mémoire partagée
 * (le socle n'est pas une page isolée), Pyodide ne s'interrompt pas autrement.
 */
let travail = null;

function lancer() {
  travail = new Worker(new URL('./travail.mjs', import.meta.url), { type: 'module' });
  travail.onmessage = (e) => envoyer(e.data);
  travail.onerror = (e) => envoyer({ type: 'panne', message: String(e.message || e) });
}

let origineParent = null;
function envoyer(message) {
  if (origineParent) window.parent.postMessage(message, origineParent);
}

window.addEventListener('message', (e) => {
  if (window.parent === window || e.source !== window.parent) return;
  origineParent = e.origin;
  const m = e.data;
  if (!m || typeof m !== 'object') return;
  if (m.type === 'executer' && typeof m.code === 'string' && typeof m.id === 'string') {
    if (!travail) lancer();
    travail.postMessage({ type: 'executer', id: m.id, code: m.code });
  } else if (m.type === 'interagir' && typeof m.id === 'string' && typeof m.interaction === 'string' && m.valeurs && typeof m.valeurs === 'object') {
    // Python relancé : l'interaction n'existe plus.
    if (!travail) return envoyer({ type: 'fini', id: m.id, ok: false });
    travail.postMessage({ type: 'interagir', id: m.id, interaction: m.interaction, valeurs: m.valeurs });
  } else if (m.type === 'interrompre') {
    travail?.terminate();
    travail = null;
    envoyer({ type: 'relance' });
  }
});

if (window.parent !== window) window.parent.postMessage({ type: 'prete' }, '*');
