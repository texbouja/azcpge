import { EditorView, keymap, type Panel, type ViewUpdate } from "@codemirror/view";
import { Prec } from "@codemirror/state";
import {
  SearchQuery,
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  search,
  searchPanelOpen,
  setSearchQuery,
} from "@codemirror/search";

/**
 * **Rechercher / remplacer, à la manière de VS Code** (0.32.1) — un
 * panneau compact en haut à droite : le champ, *Aa* (casse), *ab* (mot
 * entier), *.\** (expression régulière), « 3 sur 12 », précédent, suivant,
 * fermer ; le chevron déplie *Remplacer*, *Tout remplacer*.
 *
 * Clavier : Ctrl+F ouvre, Ctrl+H ouvre avec le remplacement, Entrée et
 * Maj+Entrée vont d'un résultat à l'autre, Échap ferme ; dans le champ de
 * remplacement, Entrée remplace, Ctrl+Alt+Entrée remplace tout.
 */
export interface LibellesDeRecherche {
  rechercher: string;
  remplacer: string;
  casse: string;
  mot: string;
  regex: string;
  precedent: string;
  suivant: string;
  fermer: string;
  remplacerUn: string;
  remplacerTout: string;
  deplier: string;
  aucun: string;
  /** `{n} sur {total}` */
  position: (n: number, total: number) => string;
}

const MAX = 9999;
/** La vue dont on a demandé le remplacement à l'ouverture (Ctrl+H). */
const remplacementVoulu = new WeakSet<EditorView>();

function element<K extends keyof HTMLElementTagNameMap>(nom: K, attrs: Record<string, string> = {}, enfants: Array<Node | string> = []): HTMLElementTagNameMap[K] {
  const e = document.createElement(nom);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  for (const c of enfants) e.append(c);
  return e;
}

function panneau(libelles: LibellesDeRecherche) {
  return (view: EditorView): Panel => {
    const q = getSearchQuery(view.state);
    const champ = element("input", { class: "md-r-champ", placeholder: libelles.rechercher, "aria-label": libelles.rechercher, "main-field": "true" });
    champ.value = q.search;
    const champRemplacer = element("input", { class: "md-r-champ", placeholder: libelles.remplacer, "aria-label": libelles.remplacer });
    champRemplacer.value = q.replace;
    const bascule = (texte: string, titre: string, actif: boolean) => {
      const b = element("button", { type: "button", class: "md-r-bascule", title: titre, "aria-label": titre, "aria-pressed": String(actif) }, [texte]);
      b.addEventListener("click", () => {
        b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
        appliquer();
      });
      return b;
    };
    const casse = bascule("Aa", libelles.casse, q.caseSensitive);
    const mot = bascule("ab", libelles.mot, q.wholeWord);
    const regex = bascule(".*", libelles.regex, q.regexp);
    const compte = element("span", { class: "md-r-compte", "aria-live": "polite" });
    const bouton = (texte: string, titre: string, f: () => void) => {
      const b = element("button", { type: "button", class: "md-r-bouton", title: titre, "aria-label": titre }, [texte]);
      b.addEventListener("click", f);
      return b;
    };
    const ligneRemplacer = element("div", { class: "md-r-ligne md-r-remplacer" }, [
      champRemplacer,
      bouton("⇄", libelles.remplacerUn, () => replaceNext(view)),
      bouton("⇉", libelles.remplacerTout, () => replaceAll(view)),
    ]);
    const deplie = remplacementVoulu.has(view) || !!q.replace;
    remplacementVoulu.delete(view);
    ligneRemplacer.hidden = !deplie;
    const chevron = element("button", { type: "button", class: "md-r-chevron", title: libelles.deplier, "aria-label": libelles.deplier, "aria-expanded": String(deplie) }, [deplie ? "⌄" : "›"]);
    chevron.addEventListener("click", () => {
      ligneRemplacer.hidden = !ligneRemplacer.hidden;
      chevron.setAttribute("aria-expanded", String(!ligneRemplacer.hidden));
      chevron.textContent = ligneRemplacer.hidden ? "›" : "⌄";
      if (!ligneRemplacer.hidden) champRemplacer.focus();
    });

    const dom = element("div", { class: "md-r-panneau" }, [
      chevron,
      element("div", { class: "md-r-lignes" }, [
        element("div", { class: "md-r-ligne" }, [
          champ,
          casse,
          mot,
          regex,
          compte,
          bouton("↑", libelles.precedent, () => findPrevious(view)),
          bouton("↓", libelles.suivant, () => findNext(view)),
          bouton("×", libelles.fermer, () => closeSearchPanel(view)),
        ]),
        ligneRemplacer,
      ]),
    ]);

    function appliquer() {
      const neuve = new SearchQuery({
        search: champ.value,
        replace: champRemplacer.value,
        caseSensitive: casse.getAttribute("aria-pressed") === "true",
        wholeWord: mot.getAttribute("aria-pressed") === "true",
        regexp: regex.getAttribute("aria-pressed") === "true",
      });
      if (neuve.eq(getSearchQuery(view.state))) return;
      view.dispatch({ effects: setSearchQuery.of(neuve) });
      allerAuPlusProche(neuve);
    }

    /**
     * Comme VS Code, la frappe mène au résultat le plus proche — celui qui
     * commence à la sélection ou après, sinon le premier — sans quitter le
     * champ.
     */
    function allerAuPlusProche(requete: SearchQuery) {
      if (!requete.search || !requete.valid) return;
      const depart = view.state.selection.main.from;
      let premier: { from: number; to: number } | null = null;
      let choisi: { from: number; to: number } | null = null;
      const curseur = requete.getCursor(view.state);
      for (let r = curseur.next(); !r.done; r = curseur.next()) {
        premier ??= r.value;
        if (r.value.from >= depart) {
          choisi = r.value;
          break;
        }
      }
      const cible = choisi ?? premier;
      if (cible) view.dispatch({ selection: { anchor: cible.from, head: cible.to }, scrollIntoView: true });
    }

    function compter() {
      const requete = getSearchQuery(view.state);
      if (!requete.search) return (compte.textContent = "");
      if (!requete.valid) return (compte.textContent = libelles.aucun);
      const curseur = requete.getCursor(view.state);
      const sel = view.state.selection.main;
      let total = 0;
      let ici = 0;
      for (let r = curseur.next(); !r.done && total < MAX; r = curseur.next()) {
        total++;
        if (r.value.from === sel.from && r.value.to === sel.to) ici = total;
      }
      compte.textContent = total === 0 ? libelles.aucun : libelles.position(ici, total);
      dom.classList.toggle("md-r-vide", total === 0);
    }

    champ.addEventListener("input", appliquer);
    champRemplacer.addEventListener("input", appliquer);
    champ.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        (e.shiftKey ? findPrevious : findNext)(view);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSearchPanel(view);
        view.focus();
      }
    });
    champRemplacer.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        (e.ctrlKey && e.altKey ? replaceAll : replaceNext)(view);
      } else if (e.key === "Escape") {
        e.preventDefault();
        closeSearchPanel(view);
        view.focus();
      }
    });

    return {
      dom,
      top: true,
      mount() {
        champ.focus();
        champ.select();
        compter();
      },
      update(u: ViewUpdate) {
        const requete = getSearchQuery(u.state);
        if (requete.search !== champ.value && document.activeElement !== champ) champ.value = requete.search;
        if (u.docChanged || u.selectionSet || u.transactions.some((tr) => tr.effects.some((e) => e.is(setSearchQuery)))) compter();
      },
    };
  };
}

/** Ctrl+H : la recherche, son remplacement déplié. */
export function ouvrirLeRemplacement(view: EditorView): boolean {
  remplacementVoulu.add(view);
  if (searchPanelOpen(view.state)) closeSearchPanel(view);
  return openSearchPanel(view);
}

export function rechercheVSCode(libelles: LibellesDeRecherche) {
  return [
    search({ top: true, createPanel: panneau(libelles) }),
    Prec.high(keymap.of([{ key: "Mod-h", run: ouvrirLeRemplacement, preventDefault: true }])),
  ];
}
