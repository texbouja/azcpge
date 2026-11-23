"use client";

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowDown, CheckCircle2, RefreshCw } from "lucide-react";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import type { LigneImportee } from "@/lib/import/lecture";
import { cn } from "@/lib/utils";

/**
 * **Les copies d'une épreuve, en grille** (chantier 0.13.5) — une ligne par
 * élève, un en-tête pour toutes, comme un tableur : la note et le correcteur
 * se saisissent dans la cellule ; Entrée et les flèches descendent ou
 * remontent la colonne ; une colonne collée d'un tableur se répand vers le
 * bas. Les filtres vivent dans l'adresse (0.11.1).
 *
 * **Le tri** : par nom, ou par rang (la note, de la plus haute), toujours
 * classe par classe. L'ordre se fige au tri et à chaque relecture : une
 * ligne ne s'échappe pas sous le curseur pendant qu'on tape sa note ; un
 * second clic sur l'en-tête le recalcule.
 */
export interface CarteDeNote extends LigneImportee {
  nature?: "nouvelle" | "maj" | "inchangee";
  erreurs: Record<string, string>;
}

type Colonne = "note" | "correcteur";

/** Une note pour le rang : `14,5` → 14.5 ; absent, vide ou illisible → en bas. Pur. */
export function valeurDeRang(note: string | undefined): number {
  const n = Number((note ?? "").trim().replace(",", "."));
  return (note ?? "").trim() && Number.isFinite(n) ? n : -Infinity;
}

/** Classe par classe, dans leur ordre ; dans chacune, par nom ou par rang. Pur. */
export function ordonner(cartes: CarteDeNote[], tri: "nom" | "rang", notes: Map<string, string>): CarteDeNote[] {
  const classes = [...new Set(cartes.map((c) => c.source))];
  const parNom = (a: CarteDeNote, b: CarteDeNote) =>
    `${a.valeurs.nom} ${a.valeurs.prenom}`.localeCompare(`${b.valeurs.nom} ${b.valeurs.prenom}`, "fr", { sensitivity: "base" });
  return [...cartes].sort(
    (a, b) =>
      classes.indexOf(a.source) - classes.indexOf(b.source) ||
      (tri === "rang" ? valeurDeRang(notes.get(b.id)) - valeurDeRang(notes.get(a.id)) || 0 : 0) ||
      parNom(a, b)
  );
}

export function GrilleDesNotes({
  lecture = 0,
  cartes,
  correcteurs,
  onChange,
  onColler,
  onQuitter,
}: {
  /** Change à chaque relecture complète : l'ordre s'y recalcule. */
  lecture?: number;
  cartes: CarteDeNote[];
  correcteurs: string[];
  onChange: (id: string, cle: Colonne, valeur: string) => void;
  /** Plusieurs notes d'un coup, à partir d'une ligne : un collage. */
  onColler: (valeurs: Array<{ id: string; note: string }>) => void;
  onQuitter: () => void;
}) {
  const t = useTranslations("sis");
  const ti = useTranslations("import");
  const [recherche, setRecherche] = useEtatDeLEcran("eleve");
  const [classe, setClasse] = useEtatDeLEcran("classe-copies");
  const [copies, setCopies] = useEtatDeLEcran("copies");
  const [correcteur, setCorrecteur] = useEtatDeLEcran("correcteur");
  const [triLu, setTri] = useEtatDeLEcran("tri");
  const tri = triLu === "rang" ? "rang" : "nom";
  const cellules = useRef(new Map<string, HTMLInputElement | HTMLSelectElement>());
  const instantane = () => new Map(cartes.map((c) => [c.id, c.valeurs.note ?? ""]));
  const [notesDuTri, setNotesDuTri] = useState(instantane);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setNotesDuTri(instantane()), [lecture, tri]);
  const trier = (voulu: "nom" | "rang") => {
    setTri(voulu === "rang" ? "rang" : "");
    setNotesDuTri(instantane());
  };

  const fautive = (c: CarteDeNote) => Object.keys(c.erreurs ?? {}).length > 0;
  const classes = useMemo(() => [...new Set(cartes.filter((c) => !c.id.startsWith("fichier:")).map((c) => c.source))], [cartes]);
  const plie = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  const ordonnees = useMemo(() => ordonner(cartes, tri, notesDuTri), [cartes, tri, notesDuTri]);
  const montrees = ordonnees.filter((c) => {
    if (classe && c.source !== classe) return false;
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
    if (e.key === "Enter" || (e.key === "ArrowDown" && col === "note")) {
      e.preventDefault();
      aller(e.shiftKey ? i - 1 : i + 1, col);
    } else if (e.key === "ArrowUp" && col === "note") {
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
          <select value={classe} onChange={(e) => setClasse(e.target.value)} aria-label={t("notes_classe")} className={filtre}>
            <option value="">{t("notes_toutes_classes")}</option>
            {classes.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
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
      </div>

      <div className="max-h-[70vh] overflow-auto rounded-md border border-border">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-muted text-xs text-muted-foreground">
            <tr>
              <th className="w-6" />
              <th className="px-2 py-1.5 text-start font-medium" aria-sort={tri === "nom" ? "ascending" : "none"}>
                <button type="button" onClick={() => trier("nom")} title={t("notes_trier_nom")} className={cn("inline-flex items-center gap-1 hover:text-foreground", tri === "nom" && "text-foreground")}>
                  {t("notes_eleve")}
                  {tri === "nom" && <ArrowDown className="h-3 w-3" />}
                </button>
              </th>
              <th className="w-20 px-2 py-1.5 text-end font-medium" aria-sort={tri === "rang" ? "descending" : "none"}>
                <button type="button" onClick={() => trier("rang")} title={t("notes_trier_rang")} className={cn("inline-flex items-center gap-1 hover:text-foreground", tri === "rang" && "text-foreground")}>
                  {tri === "rang" && <ArrowDown className="h-3 w-3" />}
                  {t("notes_note")}
                </button>
              </th>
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
              const nouvelleClasse = classes.length > 1 && !classe && (i === 0 || montrees[i - 1].source !== c.source);
              return (
                <Fragment key={c.id}>
                {nouvelleClasse && (
                  <tr className="border-t border-border bg-muted/50">
                    <th colSpan={5} scope="rowgroup" className="px-2 py-1 text-start text-xs font-semibold">{c.source}</th>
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
                      title={erreurs.note ? motif(erreurs.note) : undefined}
                      aria-label={`${t("notes_note")} — ${c.valeurs.nom} ${c.valeurs.prenom}`}
                      onChange={(e) => onChange(c.id, "note", e.target.value)}
                      onKeyDown={(e) => touche(e, i, "note")}
                      onPaste={(e) => coller(e, i)}
                      onBlur={onQuitter}
                      className={cn(cellule(!!erreurs.note), "text-end tabular-nums")}
                    />
                  </td>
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
