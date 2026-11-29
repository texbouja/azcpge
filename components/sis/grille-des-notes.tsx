"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowDown, ArrowUp, ArrowUpDown, CheckCircle2, Pin, RefreshCw } from "lucide-react";
import { useEtatDeLEcran, useListeDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import type { LigneImportee } from "@/lib/import/lecture";
import { etendue, nombreOuRien, notesSur20, pourAfficher, rangsDeLEpreuve, type Copie, type Echelle } from "@/lib/sis/calcul";
import { cn } from "@/lib/utils";

/**
 * **Les copies d'une épreuve, en grille** (chantier 0.13.5) — une ligne par
 * élève, un en-tête pour toutes, comme un tableur : la note et le correcteur
 * se saisissent dans la cellule ; Entrée et les flèches descendent ou
 * remontent la colonne ; une colonne collée d'un tableur se répand vers le
 * bas. Les filtres vivent dans l'adresse (0.11.1).
 *
 * **La grille unique** (0.13.6) : seules la note brute et le correcteur se
 * saisissent ; la note sur 20 et le rang s'en déduisent à chaque frappe, sur
 * l'épreuve entière, par l'échelle commune (`notesSur20`). L'harmonisation se
 * lit en tête.
 *
 * **La note sur 20 fixée** (0.13.7) : la case /20 montre le calcul ; y écrire
 * fixe la note de l'élève, qui sort de l'échelle des autres ; la vider la rend
 * au calcul. Une note fixée porte une épingle.
 *
 * **Le tri** (comme au conseil) : par élève ou par note, un clic puis l'autre
 * sens ; *Tri par classe* garde les classes groupées. L'ordre se fige au tri
 * et à chaque relecture : une ligne ne s'échappe pas sous le curseur pendant
 * qu'on tape sa note.
 */
export interface CarteDeNote extends LigneImportee {
  nature?: "nouvelle" | "maj" | "inchangee";
  erreurs: Record<string, string>;
}

type Colonne = "note" | "sur20" | "correcteur";

/** Une note pour le tri : `14,5` → 14.5 ; absent, vide ou illisible → `null`. Pur. */
export function valeurDeRang(note: string | undefined): number | null {
  return /^abs(ent)?$/i.test((note ?? "").trim()) ? null : nombreOuRien(note);
}

/** La copie d'une carte, pour le calcul : `abs` est une absence, une case vide n'est rien. Pur. */
export function copieDe(c: CarteDeNote): Copie {
  const brute = (c.valeurs.note ?? "").trim();
  const fixee = nombreOuRien(c.valeurs.sur20);
  return { personneId: c.id, valeur: valeurDeRang(brute), absent: /^abs(ent)?$/i.test(brute), sur20Fixee: fixee !== null && fixee >= 0 && fixee <= 20 ? fixee : null };
}

/**
 * **L'ordre de la grille** : `eleve:asc|desc`, `note:desc|asc` ; vide, l'ordre
 * servi. `parClasse` garde les classes dans leur ordre et trie dans chacune.
 * Sans note, un élève va en bas dans les deux sens. Pur.
 */
export function ordonner(cartes: CarteDeNote[], tri: string, notes: Map<string, string>, parClasse = true): CarteDeNote[] {
  const [cle, sens] = tri.split(":");
  const signe = sens === "desc" ? -1 : 1;
  const classes = [...new Set(cartes.map((c) => c.source))];
  const parNom = (a: CarteDeNote, b: CarteDeNote) =>
    `${a.valeurs.nom} ${a.valeurs.prenom}`.localeCompare(`${b.valeurs.nom} ${b.valeurs.prenom}`, "fr", { sensitivity: "base" });
  const comparer = (a: CarteDeNote, b: CarteDeNote) => {
    if (cle === "eleve") return signe * parNom(a, b);
    if (cle === "note") {
      const x = valeurDeRang(notes.get(a.id));
      const y = valeurDeRang(notes.get(b.id));
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      return signe * (x - y);
    }
    return 0;
  };
  return [...cartes].sort((a, b) => (parClasse ? classes.indexOf(a.source) - classes.indexOf(b.source) : 0) || comparer(a, b));
}

export function GrilleDesNotes({
  lecture = 0,
  echelle,
  cartes,
  correcteurs,
  dispenses = [],
  decide = false,
  onChange,
  onColler,
  onQuitter,
}: {
  /** Change à chaque relecture complète : l'ordre s'y recalcule. */
  lecture?: number;
  /** Le barème et la fourchette tels que saisis au-dessus : la note sur 20 les suit à la frappe. */
  echelle: Echelle;
  cartes: CarteDeNote[];
  correcteurs: string[];
  /** Les dispensés de la matière : pas de note brute, seulement une note décidée (0.13.8). */
  dispenses?: string[];
  /** La direction décide de la note sur 20 d'un absent ou d'un dispensé (0.13.8). */
  decide?: boolean;
  onChange: (id: string, cle: Colonne, valeur: string) => void;
  /** Plusieurs notes d'un coup, à partir d'une ligne : un collage. */
  onColler: (valeurs: Array<{ id: string; note: string }>) => void;
  onQuitter: () => void;
}) {
  const t = useTranslations("sis");
  const ti = useTranslations("import");
  const [recherche, setRecherche] = useEtatDeLEcran("eleve");
  // Plusieurs classes à la fois ; aucune cochée, toutes (28 nov.).
  const [classesVues, setClassesVues] = useListeDeLEcran("classes-copies");
  const [copies, setCopies] = useEtatDeLEcran("copies");
  const [correcteur, setCorrecteur] = useEtatDeLEcran("correcteur");
  const [tri, setTri] = useEtatDeLEcran("tri-notes");
  const [parClasseLu, setParClasse] = useEtatDeLEcran("par-classe", "1");
  const parClasse = parClasseLu === "1";
  const cellules = useRef(new Map<string, HTMLInputElement | HTMLSelectElement>());

  // **Ce qui se déduit** : la note sur 20 et le rang, sur l'épreuve entière, à chaque frappe.
  const vraies = useMemo(() => cartes.filter((c) => !c.id.startsWith("fichier:")), [cartes]);
  const lesCopies = useMemo(() => vraies.map(copieDe), [vraies]);
  const sur20 = useMemo(() => notesSur20(lesCopies, echelle), [lesCopies, echelle]);
  const places = useMemo(() => rangsDeLEpreuve(lesCopies, sur20), [lesCopies, sur20]);
  const constatee = useMemo(() => etendue(lesCopies), [lesCopies]);
  const saisies = lesCopies.filter((c) => c.valeur !== null || c.absent).length;
  const absents = lesCopies.filter((c) => c.absent).length;
  const fixees = lesCopies.filter((c) => c.sur20Fixee !== null).length;
  const bornes20 = sur20.ok && sur20.notes.size ? { min: pourAfficher(Math.min(...sur20.notes.values())), max: pourAfficher(Math.max(...sur20.notes.values())) } : null;

  // Le tri par note suit la note sur 20 quand elle se calcule : une note fixée peut changer l'ordre.
  const instantane = () => new Map(cartes.map((c) => [c.id, sur20.ok && sur20.notes.has(c.id) ? String(sur20.notes.get(c.id)) : c.valeurs.note ?? ""]));
  const [notesDuTri, setNotesDuTri] = useState(instantane);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setNotesDuTri(instantane()), [lecture, tri]);
  /** Un clic trie, le suivant inverse : l'alphabet monte d'abord, une note descend d'abord. */
  const trier = (cle: "eleve" | "note") => {
    const [actuelle, sens] = tri.split(":");
    setTri(`${cle}:${actuelle === cle ? (sens === "asc" ? "desc" : "asc") : cle === "eleve" ? "asc" : "desc"}`);
    setNotesDuTri(instantane());
  };
  const sensDe = (cle: string) => (tri.split(":")[0] === cle ? (tri.split(":")[1] as "asc" | "desc") : null);

  const fautive = (c: CarteDeNote) => Object.keys(c.erreurs ?? {}).length > 0;
  const classes = useMemo(() => [...new Set(cartes.filter((c) => !c.id.startsWith("fichier:")).map((c) => c.source))], [cartes]);
  const plie = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  const ordonnees = useMemo(() => ordonner(cartes, tri, notesDuTri, parClasse), [cartes, tri, notesDuTri, parClasse]);
  const montrees = ordonnees.filter((c) => {
    if (classesVues.length && !classesVues.includes(c.source)) return false;
    if (copies === "sans-note" && (c.valeurs.note ?? "").trim()) return false;
    if (copies === "a-corriger" && !fautive(c)) return false;
    if (correcteur && (c.valeurs.correcteur ?? "") !== (correcteur === "-" ? "" : correcteur)) return false;
    if (recherche.trim() && !plie(`${c.valeurs.nom} ${c.valeurs.prenom}`).includes(plie(recherche.trim()))) return false;
    return true;
  });
  const enErreur = cartes.filter(fautive).length;

  const aller = (i: number, col: Colonne) => {
    const c = montrees[i];
    const el = c && cellules.current.get(`${c.id}:${col}`);
    if (!el) return;
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
  };

  const touche = (e: React.KeyboardEvent, i: number, col: Colonne) => {
    const enLigne = col !== "correcteur";
    if (e.key === "Enter" || (e.key === "ArrowDown" && enLigne)) {
      e.preventDefault();
      aller(e.shiftKey ? i - 1 : i + 1, col);
    } else if (e.key === "ArrowUp" && enLigne) {
      e.preventDefault();
      aller(i - 1, col);
    }
  };

  const coller = (e: React.ClipboardEvent<HTMLInputElement>, i: number) => {
    const texte = e.clipboardData.getData("text/plain");
    if (!/[\n\t]/.test(texte.trim())) return;
    e.preventDefault();
    // La première cellule de chaque ligne : une colonne de notes, collée d'un tableur.
    const lignes = texte.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n").map((l) => l.split("\t")[0].trim());
    onColler(lignes.slice(0, montrees.length - i).map((note, k) => ({ id: montrees[i + k].id, note })));
  };

  const filtre = "rounded-md border border-border bg-background px-2 py-1 text-sm";
  const motif = (m: string) => (ti.has(`motif_${m}`) ? ti(`motif_${m}`) : m);

  return (
    <div className="space-y-2">
      {/* **L'harmonisation, en tête** : chaque chiffre porte son nom ; le refus se dit. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <span title={t("feuille_saisies_aide")}>{t("feuille_copies", { n: saisies, total: vraies.length })}</span>
        {absents > 0 && <span title={t("feuille_absents_aide")}>{t("feuille_absents", { n: absents })}</span>}
        {constatee && (
          <span title={t("feuille_etendue_aide")}>
            {t("feuille_brut", { min: pourAfficher(constatee.min), max: pourAfficher(constatee.max), moyenne: pourAfficher(constatee.moyenne) })}
          </span>
        )}
        {bornes20 && sur20.ok && (
          <span title={t(sur20.mode === "bareme" ? "feuille_sur20_bareme_aide" : "feuille_cible_aide")}>
            {t("feuille_sur20", bornes20)}
            {sur20.mode === "bareme" && <span className="ms-1">· {t("feuille_au_bareme")}</span>}
          </span>
        )}
        {fixees > 0 && (
          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400" title={t("feuille_fixees_aide")}>
            <Pin className="h-3 w-3" aria-hidden />
            {t("feuille_fixees", { n: fixees })}
          </span>
        )}
        {!sur20.ok && saisies > absents && <span className="text-destructive">{t(`erreur_${sur20.refus}`)}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder={t("notes_eleve")}
          aria-label={t("notes_eleve")}
          className={cn(filtre, "w-40 flex-1 sm:flex-none")}
        />
        {classes.length > 1 && (
          <div role="group" aria-label={t("notes_classe")} className="inline-flex flex-wrap gap-1">
            {classes.map((c) => {
              const cochee = classesVues.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cochee}
                  onClick={() => setClassesVues(cochee ? classesVues.filter((x) => x !== c) : [...classesVues, c])}
                  className={cn("rounded-md border px-2 py-1 text-xs", cochee ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted")}
                >
                  {c}
                </button>
              );
            })}
          </div>
        )}
        <select value={copies} onChange={(e) => setCopies(e.target.value)} aria-label={t("notes_copies")} className={cn(filtre, copies === "a-corriger" && "border-red-500 text-red-600")}>
          <option value="">{t("notes_toutes_copies")}</option>
          <option value="sans-note">{t("notes_sans_note")}</option>
          <option value="a-corriger" disabled={enErreur === 0 && copies !== "a-corriger"}>{ti("a_corriger")}</option>
        </select>
        {correcteurs.length > 0 && (
          <select value={correcteur} onChange={(e) => setCorrecteur(e.target.value)} aria-label={t("notes_correcteur")} className={filtre}>
            <option value="">{t("notes_tous_correcteurs")}</option>
            <option value="-">{t("notes_sans_correcteur")}</option>
            {correcteurs.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
        <span className="ms-auto text-xs tabular-nums text-muted-foreground">
          {montrees.length} / {cartes.length}
        </span>
        {classes.length > 1 && (
          <label className="inline-flex items-center gap-1.5 text-xs" title={t("conseils_par_classe_aide")}>
            <input type="checkbox" checked={parClasse} onChange={(e) => setParClasse(e.target.checked ? "1" : "0")} className="h-3.5 w-3.5" />
            {t("conseils_par_classe")}
          </label>
        )}
      </div>

      <div className="max-h-[70vh] overflow-auto rounded-md border border-border">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
            <tr>
              <th className="w-6" />
              <th className="px-2 py-1.5 text-start font-medium" aria-sort={sensDe("eleve") === "asc" ? "ascending" : sensDe("eleve") === "desc" ? "descending" : "none"}>
                <BoutonDeTri libelle={t("notes_eleve")} sens={sensDe("eleve")} titre={t("notes_trier_nom")} onClick={() => trier("eleve")} />
              </th>
              <th className="w-20 px-2 py-1.5 text-end font-medium" aria-sort={sensDe("note") === "asc" ? "ascending" : sensDe("note") === "desc" ? "descending" : "none"}>
                <BoutonDeTri libelle={t("notes_note")} sens={sensDe("note")} titre={t("notes_trier_rang")} onClick={() => trier("note")} />
              </th>
              <th className="w-20 px-2 py-1.5 text-end font-medium" title={t("feuille_sur20_aide")}>{t("feuille_col_sur20")}</th>
              <th className="w-12 px-2 py-1.5 text-end font-medium" title={t("feuille_rang_aide")}>{t("feuille_col_rang")}</th>
              {correcteurs.length > 0 && <th className="px-2 py-1.5 text-start font-medium">{t("notes_correcteur")}</th>}
            </tr>
          </thead>
          <tbody>
            {montrees.map((c, i) => {
              const erreurs = c.erreurs ?? {};
              const enFaute = fautive(c);
              const titreDErreur = Object.values(erreurs).map(motif).join(" · ");
              const cellule = (fausse: boolean) =>
                cn(
                  "w-full rounded-sm border bg-transparent px-1.5 py-1 outline-none focus:bg-background focus:ring-2 focus:ring-primary/40",
                  fausse ? "border-red-500" : "border-transparent hover:border-border"
                );
              const nouvelleClasse = parClasse && classes.length > 1 && classesVues.length !== 1 && (i === 0 || montrees[i - 1].source !== c.source);
              const vingt = sur20.ok ? sur20.notes.get(c.id) : undefined;
              const copie = copieDe(c);
              const sansCopie = copie.absent || copie.valeur === null;
              const dispense = dispenses.includes(c.id);
              // Sans copie, la note sur 20 est une note décidée : à la direction seule (0.13.8).
              const fixee = (c.valeurs.sur20 ?? "").trim() !== "";
              const decidee = sansCopie && fixee;
              return (
                <Fragment key={c.id}>
                {nouvelleClasse && (
                  <tr className="border-t border-border bg-muted/50">
                    <th colSpan={7} scope="rowgroup" className="px-2 py-1 text-start text-xs font-semibold">{c.source}</th>
                  </tr>
                )}
                <tr className={cn("border-t border-border", enFaute && "bg-red-500/5")}>
                  <td className="ps-2 align-middle">
                    {enFaute ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-red-500" aria-label={titreDErreur} />
                    ) : c.nature === "maj" ? (
                      <RefreshCw className="h-3.5 w-3.5 text-blue-600" aria-label={ti("nature_maj")} />
                    ) : c.nature === "nouvelle" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-600" aria-label={ti("nature_nouvelle")} />
                    ) : null}
                  </td>
                  <td className="max-w-0 px-2 py-0.5" title={erreurs.nom || erreurs.id ? motif(erreurs.nom ?? erreurs.id) : c.source}>
                    <span className="block truncate">
                      <span className="font-medium">{c.valeurs.nom}</span> {c.valeurs.prenom}
                    </span>
                  </td>
                  <td className="px-1 py-0.5">
                    <input
                      ref={(el) => void (el ? cellules.current.set(`${c.id}:note`, el) : cellules.current.delete(`${c.id}:note`))}
                      inputMode="decimal"
                      value={c.valeurs.note ?? ""}
                      placeholder={dispense ? t("conseils_dispense_court") : undefined}
                      disabled={dispense}
                      title={erreurs.note ? motif(erreurs.note) : dispense ? t("colles_dispense_aide") : undefined}
                      aria-label={`${t("notes_note")} — ${c.valeurs.nom} ${c.valeurs.prenom}`}
                      onChange={(e) => onChange(c.id, "note", e.target.value)}
                      onKeyDown={(e) => touche(e, i, "note")}
                      onPaste={(e) => coller(e, i)}
                      onBlur={onQuitter}
                      className={cn(cellule(!!erreurs.note), "text-end tabular-nums placeholder:text-xs disabled:cursor-default")}
                    />
                  </td>
                  {/* Le calcul en clair ; une note écrite le remplace, épinglée (0.13.7). */}
                  <td className="px-1 py-0.5">
                    <div className="flex items-center gap-0.5">
                      {fixee ? <Pin className="h-3 w-3 shrink-0 text-amber-600" aria-label={t(decidee ? "feuille_sur20_decidee" : "feuille_sur20_fixee")} /> : <span className="w-3 shrink-0" />}
                      <input
                        ref={(el) => void (el ? cellules.current.set(`${c.id}:sur20`, el) : cellules.current.delete(`${c.id}:sur20`))}
                        inputMode="decimal"
                        value={c.valeurs.sur20 ?? ""}
                        placeholder={vingt === undefined ? "" : String(pourAfficher(vingt))}
                        disabled={sansCopie && !decide}
                        title={
                          erreurs.sur20
                            ? motif(erreurs.sur20)
                            : sansCopie
                              ? t(decide ? "feuille_sur20_decider_aide" : "feuille_sur20_decidee")
                              : fixee
                                ? t("feuille_sur20_fixee_aide")
                                : t("feuille_sur20_fixer_aide")
                        }
                        aria-label={`${t("feuille_col_sur20")} — ${c.valeurs.nom} ${c.valeurs.prenom}`}
                        onChange={(e) => onChange(c.id, "sur20", e.target.value)}
                        onKeyDown={(e) => touche(e, i, "sur20")}
                        onBlur={onQuitter}
                        className={cn(
                          cellule(!!erreurs.sur20),
                          "text-end tabular-nums font-medium placeholder:text-foreground disabled:cursor-default",
                          fixee && "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        )}
                      />
                    </div>
                  </td>
                  <td className="px-2 py-0.5 text-end tabular-nums text-muted-foreground">{places.get(c.id) ?? ""}</td>
                  {correcteurs.length > 0 && (
                    <td className="px-1 py-0.5">
                      <select
                        ref={(el) => void (el ? cellules.current.set(`${c.id}:correcteur`, el) : cellules.current.delete(`${c.id}:correcteur`))}
                        value={c.valeurs.correcteur ?? ""}
                        title={erreurs.correcteur ? motif(erreurs.correcteur) : undefined}
                        aria-label={`${t("notes_correcteur")} — ${c.valeurs.nom} ${c.valeurs.prenom}`}
                        onChange={(e) => onChange(c.id, "correcteur", e.target.value)}
                        onKeyDown={(e) => touche(e, i, "correcteur")}
                        onBlur={onQuitter}
                        className={cn(cellule(!!erreurs.correcteur), "max-w-[14rem]")}
                      >
                        <option value="">—</option>
                        {c.valeurs.correcteur && !correcteurs.includes(c.valeurs.correcteur) && <option value={c.valeurs.correcteur}>{c.valeurs.correcteur}</option>}
                        {correcteurs.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </td>
                  )}
                </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BoutonDeTri({ libelle, sens, titre, onClick }: { libelle: string; sens: "asc" | "desc" | null; titre: string; onClick: () => void }) {
  const Icone = sens === "asc" ? ArrowUp : sens === "desc" ? ArrowDown : ArrowUpDown;
  return (
    <button type="button" onClick={onClick} title={titre} className={cn("inline-flex items-center gap-1 hover:text-foreground", sens && "text-foreground")}>
      {libelle}
      <Icone className={cn("h-3 w-3", !sens && "opacity-50")} />
    </button>
  );
}
