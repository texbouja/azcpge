"use client";

import { useSisStore } from "@/stores/sis-store";
import { peutExporterLesNotes } from "@/lib/sis/export-des-notes";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Info, Loader2, Pin } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { tableauDeColles, type ClasseDeColles, type TableauDeColles } from "@/lib/sis/tableau-de-colles";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran, useListeDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { ChoixDesClasses, ChoixDesMatieres } from "@/components/sis/choix-des-releves";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";

/**
 * **Le relevé des colles d'une classe** (chantier 0.22, lot 9 ; 0.22.1).
 *
 * Une matière à la fois — celles du professeur, toutes pour qui tient le
 * temps. Une ligne par élève, **une colonne par semaine de colle**, dans
 * l'ordre : chaque case porte la note et le colleur, si bien qu'un professeur
 * suit ses élèves aussi chez les autres colleurs. Une semaine n'a de note que
 * pour les élèves qui y passent ; elle garde sa colonne, l'ordre en dépend.
 * La dernière colonne porte la moyenne sur 20 de la période, avec le calcul de
 * la fiche — celui que le devoir « Colles » reprend.
 */
interface Etat {
  annee: string;
  aujourdhui: string;
  /** Les matières gardées en notes brutes (0.22.20). */
  sansAjustement?: string[];
  /** L'ajustement des colles est en marche (0.22.21). */
  ajustement?: boolean;
  /** La direction pose la moyenne d'un élève qui n'en a pas (29 nov.). */
  peutPoser?: boolean;
  trimestres: Array<{ rang: number; debut: string; fin: string }>;
  classes: ClasseDeColles[];
}

/** `JJ/MM` d'un jour mural, sans passer par une date. */
const jourCourt = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function Colles() {
  // L'export des notes n'est pas aux professeurs, quel que soit l'écran (27 nov.).
  const exporte = useSisStore((s) => peutExporterLesNotes(s.session?.ecrans));
  const t = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState(false);
  // Les mêmes choix que *Relevés de l'écrit* (0.04.11) : des classes à
  // boutons, des matières à cases ; la sélection vit dans l'adresse.
  const [classesCochees, cocherClasses] = useListeDeLEcran("classes");
  const [matieresCochees, cocherMatieres] = useListeDeLEcran("matieres");
  // L'écran s'ouvre sur le trimestre du jour : c'est là que la direction pose une moyenne (29 nov.).
  const [choixDuTrimestre, setTrimestre] = useEtatDeLEcran("trimestre", "en-cours");

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/colles", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(true);
      const frais = (await r.json()) as Etat;
      setEtat(frais);
    } catch {
      setErreur(true);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  // Sans choix, la première classe qui colle : une classe sans colloscope n'a rien à montrer.
  const classesVues = useMemo(() => {
    if (!etat) return [];
    const connues = etat.classes.filter((c) => classesCochees.includes(c.id));
    return connues.length ? connues : [etat.classes.find((x) => x.matieres.length > 0) ?? etat.classes[0]].filter(Boolean);
  }, [etat, classesCochees]);
  const lesMatieres = useMemo(
    () => [...new Map(classesVues.flatMap((c) => c.matieres).map((m) => [m.id, m])).values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr")),
    [classesVues]
  );
  const trimestre =
    choixDuTrimestre === "annee"
      ? ""
      : choixDuTrimestre === "en-cours"
        ? String(etat?.trimestres.find((x) => etat.aujourdhui >= x.debut && etat.aujourdhui <= x.fin)?.rang ?? "")
        : choixDuTrimestre;
  const bornes = etat?.trimestres.find((x) => String(x.rang) === trimestre) ?? null;

  /** Un tableau par classe et par matière retenues. */
  const tableaux = useMemo(() => {
    if (!etat) return [];
    return classesVues.flatMap((c) =>
      c.matieres
        .filter((m) => !matieresCochees.length || matieresCochees.includes(m.id))
        .map((m) => ({ classe: c, matiere: m, tableau: tableauDeColles(c, m.id, bornes, etat.aujourdhui) }))
    );
  }, [etat, classesVues, matieresCochees, bornes]);

  /**
   * **Poser la moyenne d'un élève qui n'en a pas** (Sadik, 29 nov. 2026) —
   * sur la colonne « Colle » du trimestre, par la saisie des notes ; vide, elle
   * s'efface. Rend le code d'erreur, ou `null`.
   */
  const poser = async (devoirId: string, personneId: string, valeur: string): Promise<string | null> => {
    try {
      const r = await apiFetch(`/api/sis/devoirs/${encodeURIComponent(devoirId)}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ personneId, valeur: valeur.trim() === "" ? null : valeur.trim().replace(",", ".") }),
      });
      if (!r.ok) return ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "indisponible";
      await charger();
      return null;
    } catch {
      return "indisponible";
    }
  };

  /** **Le fichier exporté** : ce qui est montré (0.04.11) ; son nom vient de la route. */
  const obtenir = async (): Promise<ObtenuDExport> => {
    const q = new URLSearchParams({ classes: classesVues.map((c) => c.id).join(",") });
    if (matieresCochees.length) q.set("matieres", matieresCochees.join(","));
    if (trimestre) q.set("trimestre", trimestre);
    const r = await apiFetch(`/api/sis/releves/colles/export?${q}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return r.status === 404 ? "rien" : "echec";
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "colles.xlsx";
    return { blob: await r.blob(), nom };
  };

  if (erreur) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("erreur_indisponible")}</p>;
  if (!etat) return <Loader2 className="w-6 h-6 animate-spin mx-auto my-10 text-muted-foreground" />;
  if (!etat.classes.length) return <p className="px-4 py-6 text-sm text-muted-foreground">{t("colles_ecran_vide")}</p>;

  const choix = "rounded-md border border-border bg-background px-2 py-1.5 text-sm";

  return (
    <div className="mx-auto max-w-6xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        {/* Sur téléphone, la barre du haut porte déjà le titre. */}
        <h2 className="hidden sm:block me-2 text-base font-semibold">{t("ecran_colles")}</h2>
        <ChoixDesClasses classes={etat.classes} cochees={classesVues.map((c) => c.id)} onCocher={cocherClasses} />
        <ChoixDesMatieres matieres={lesMatieres} cochees={matieresCochees} onCocher={cocherMatieres} />
        <select value={trimestre || "annee"} onChange={(e) => setTrimestre(e.target.value)} aria-label={t("colles_periode")} className={choix}>
          <option value="annee">{t("colles_annee")}</option>
          {etat.trimestres.map((x) => (
            <option key={x.rang} value={String(x.rang)}>
              {t("colles_trimestre", { n: x.rang })}
            </option>
          ))}
        </select>
        <div className="ms-auto">
          {exporte && <MenuDExport obtenir={obtenir} desactive={!tableaux.length} />}
        </div>
      </div>

      {etat.ajustement && <CalculDeLaMoyenne brutes={etat.sansAjustement ?? []} />}

      {tableaux.every((x) => x.tableau.semaines.length === 0) ? (
        <p className="text-sm text-muted-foreground">{t("colles_aucune")}</p>
      ) : (
        tableaux
          .filter((x) => x.tableau.semaines.length > 0)
          .map((x) => (
            <section key={`${x.classe.id}-${x.matiere.id}`} className="space-y-1.5">
              {tableaux.length > 1 && (
                <h3 className="text-sm font-semibold">
                  {x.classe.nom} <span className="font-normal text-muted-foreground">{x.matiere.nom}</span>
                </h3>
              )}
              <TableDeColles tableau={x.tableau} nombre={nombre} poser={etat.peutPoser ? poser : null} />
            </section>
          ))
      )}
    </div>
  );
}

/**
 * **Le calcul de la moyenne**, en clair (Sadik, 29 nov. 2026) : une exception
 * voulue à « l'écran ne commente pas ». L'ajustement par le biais du colleur
 * (0.22.20) change la moyenne sans changer aucune case ; professeurs et
 * direction doivent pouvoir le lire là où ils voient le chiffre. L'ajustement
 * coupé (0.22.21), la moyenne est celle des notes : l'encadré se tait.
 */
function CalculDeLaMoyenne({ brutes }: { brutes: string[] }) {
  const t = useTranslations("sis");
  const points = ["sur20", "biais", "reduction", "cases", "posee"] as const;
  return (
    <aside className="max-w-[72ch] rounded-md border border-sky-500/30 bg-sky-500/5 px-3 py-2.5 text-sm">
      <p className="flex items-center gap-1.5 font-medium">
        <Info className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" aria-hidden />
        {t("colles_calcul_titre")}
      </p>
      <ul className="mt-1.5 list-disc space-y-1 ps-5 text-muted-foreground">
        {points.map((p) => (
          <li key={p}>{t(`colles_calcul_${p}`)}</li>
        ))}
        {brutes.length > 0 && <li>{t("colles_calcul_brutes", { matieres: brutes.join(", ") })}</li>}
      </ul>
    </aside>
  );
}

/** Le tableau d'une classe dans une matière : les élèves, leurs semaines, la moyenne. */
function TableDeColles({
  tableau,
  nombre,
  poser,
}: {
  tableau: TableauDeColles;
  nombre: (n: number) => string;
  poser: ((devoirId: string, personneId: string, valeur: string) => Promise<string | null>) | null;
}) {
  const t = useTranslations("sis");
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border bg-muted/40">
            <th className="sticky left-0 z-10 bg-muted px-3 py-2 text-left font-medium">{t("colles_eleve")}</th>
            {tableau.semaines.map((s) => (
              <th key={s.lundi} className="px-2 py-1.5 text-center font-medium">
                <div className="tabular-nums">{s.rang ? t("colloscope_semaine", { n: s.rang }) : "·"}</div>
                <div className="text-[11px] font-normal tabular-nums text-muted-foreground">{jourCourt(s.lundi)}</div>
              </th>
            ))}
            <th className="sticky right-0 z-10 bg-muted px-2 py-2 text-end font-medium sm:px-3" title={t("colles_moyenne_aide")}>
              {t("colles_moyenne")}
            </th>
          </tr>
        </thead>
        <tbody>
          {tableau.lignes.map((l) => (
            <tr key={l.personneId} className="border-b border-border last:border-0">
              <td className="sticky left-0 z-10 max-w-[8.5rem] truncate whitespace-nowrap bg-background px-3 py-1.5 sm:max-w-none" title={l.eleve}>
                {l.eleve}
              </td>
              {tableau.semaines.map((s) => (
                <td key={s.lundi} className="px-2 py-1 text-center align-top">
                  {(l.parSemaine.get(s.lundi) ?? []).map((c) => (
                    <div
                      key={c.id}
                      title={[
                        t("colles_case_titre", { jour: jourCourt(c.jour), colleur: c.colleur ?? "—" }),
                        c.absent ? t("colles_absent") : `${nombre(c.note ?? 0)} / ${nombre(c.bareme)}`,
                        c.observations,
                      ]
                        .filter(Boolean)
                        .join("\n")}
                      className="leading-tight"
                    >
                      <div className={cn("tabular-nums", c.absent ? "text-xs text-destructive" : "font-medium")}>
                        {c.absent ? t("colles_absent_court") : nombre(c.note ?? 0)}
                      </div>
                      <div className="max-w-[6.5rem] truncate text-[11px] text-muted-foreground">{c.colleurNom ?? c.colleur ?? "—"}</div>
                    </div>
                  ))}
                </td>
              ))}
              <td className="sticky right-0 z-10 bg-background px-2 py-1.5 text-end font-medium tabular-nums sm:px-3">
                {poser && l.aPoser ? (
                  <MoyennePosee
                    key={`${l.aPoser}-${l.moyenne}`}
                    valeur={l.moyenne}
                    dispense={l.dispense}
                    nombre={nombre}
                    onPoser={(v) => poser(l.aPoser as string, l.personneId, v)}
                  />
                ) : l.moyenne === null ? (
                  <span className="text-muted-foreground" title={l.dispense ? t("colles_dispense_aide") : undefined}>
                    {l.dispense ? t("conseils_dispense_court") : "—"}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    {l.posee && <Pin className="h-3 w-3 text-amber-600" aria-label={t("colles_moyenne_posee")} />}
                    {nombre(l.moyenne)}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * **La moyenne que la direction pose** — pour l'élève sans colle notée sur le
 * trimestre, ou dispensé de la matière. Elle s'écrit en quittant la case ;
 * vide, elle s'efface. Une case non posée d'un dispensé dit « disp. ».
 */
function MoyennePosee({
  valeur,
  dispense,
  nombre,
  onPoser,
}: {
  valeur: number | null;
  dispense: boolean;
  nombre: (n: number) => string;
  onPoser: (valeur: string) => Promise<string | null>;
}) {
  const t = useTranslations("sis");
  const initiale = valeur === null ? "" : nombre(valeur);
  const [texte, setTexte] = useState(initiale);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const ecrire = async () => {
    if (texte.trim() === initiale) return;
    const n = Number(texte.trim().replace(",", "."));
    if (texte.trim() !== "" && !(Number.isFinite(n) && n >= 0 && n <= 20)) {
      setErreur("moyenne_sur_20");
      return;
    }
    setEnCours(true);
    const code = await onPoser(texte);
    setEnCours(false);
    setErreur(code);
  };

  const message = erreur ? (t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")) : null;
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {valeur !== null && <Pin className="h-3 w-3 shrink-0 text-amber-600" aria-label={t("colles_moyenne_posee")} />}
      <input
        value={texte}
        onChange={(e) => {
          setTexte(e.target.value);
          setErreur(null);
        }}
        onBlur={() => void ecrire()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setTexte(initiale);
            setErreur(null);
          }
        }}
        disabled={enCours}
        inputMode="decimal"
        placeholder={dispense ? t("conseils_dispense_court") : "—"}
        aria-label={t("colles_moyenne_a_poser")}
        title={message ?? t("colles_moyenne_a_poser_aide")}
        className={cn(
          "w-14 rounded border border-dashed border-border bg-background px-1.5 py-0.5 text-end text-sm tabular-nums",
          "placeholder:text-xs placeholder:text-muted-foreground focus:border-solid focus:outline-none focus:ring-1 focus:ring-ring",
          erreur && "border-destructive text-destructive"
        )}
      />
    </span>
  );
}
