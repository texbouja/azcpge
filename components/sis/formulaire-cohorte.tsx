"use client";

import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

// CodeMirror ne se charge qu'au besoin : *Groupes* ne montre pas les objectifs.
const EditeurMarkdown = dynamic(() => import("@/components/lms/editeur-markdown").then((m) => m.EditeurMarkdown), { ssr: false });

/**
 * **Former ou corriger une cohorte** (chantier 0.14) — le formulaire commun
 * des cohortes officielles (*Groupes*) et de celles des professeurs (LMS,
 * 0.20.1).
 *
 * Pour toutes : nature, série, nom, période, classes, et les élèves des
 * classes cochées. Pour celles des professeurs seulement : la matière, les
 * encadrants (un champ « À »), les droits, les objectifs en Markdown
 * (0.20.6). Une cohorte officielle n'envoie
 * pas ce qu'elle ne montre pas : cela ne change pas (Sadik, 27 sept.).
 */
export interface Nature {
  id: string;
  droitMembres: string;
  droitAnimateurs: string;
  /** Le nom d'une nature d'activité (0.20.3) ; les officielles se traduisent. */
  nom?: string;
}

export interface ContexteFormulaire {
  aujourdhui: string;
  natures: Nature[];
  series: Array<{ id: string; nature: string; libelle: string }>;
  classes: Array<{ id: string; nom: string }>;
  eleves: Array<{ id: string; nom: string; classeIds: string[] }>;
  enseignants: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
  finDeLAnnee: string;
}

export interface CohorteExistante {
  id: string;
  nature: string;
  serieId: string;
  nom: string;
  debutLe: string;
  finLe: string;
  classeIds: string[];
  membres: string[];
  animateurs: string[];
  droitMembres: string;
  droitAnimateurs: string;
  matiereId?: string | null;
  objectifs?: string;
  /** Tenue par des séances en présentiel (0.20.10). */
  presentiel?: boolean;
  quiz?: boolean;
}

const DROITS = ["editer", "lire", "commenter"];

/** Les encadrants, comme le champ « À » d'un courrier : un nom choisi s'ajoute. */
function ChampEncadrants({
  enseignants,
  choisis,
  onChange,
  fautif,
}: {
  enseignants: Array<{ id: string; nom: string }>;
  choisis: string[];
  onChange: (ids: string[]) => void;
  fautif: boolean;
}) {
  const t = useTranslations("sis");
  const [saisie, setSaisie] = useState("");
  const nomDe = new Map(enseignants.map((p) => [p.id, p.nom]));
  const f = saisie.trim().toLowerCase();
  const proposes = f ? enseignants.filter((p) => !choisis.includes(p.id) && p.nom.toLowerCase().includes(f)).slice(0, 8) : [];

  return (
    <div className="space-y-1">
      <span className="text-xs text-muted-foreground">{t("champ_animateurs")}</span>
      <div className={cn("flex flex-wrap items-center gap-1 rounded-md border bg-background px-1.5 py-1", fautif ? "border-red-500" : "border-border")}>
        {choisis.map((id) => (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
            {nomDe.get(id) ?? id}
            <button
              type="button"
              onClick={() => onChange(choisis.filter((x) => x !== id))}
              aria-label={t("cohorte_encadrant_retirer")}
              title={t("cohorte_encadrant_retirer")}
              className="rounded-full hover:bg-background"
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && proposes[0]) {
              e.preventDefault();
              onChange([...choisis, proposes[0].id]);
              setSaisie("");
            }
            if (e.key === "Backspace" && !saisie && choisis.length) onChange(choisis.slice(0, -1));
          }}
          placeholder={choisis.length ? "" : t("cohorte_filtrer")}
          aria-label={t("champ_animateurs")}
          className="min-w-[8rem] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none"
        />
      </div>
      {proposes.length > 0 && (
        <ul className="rounded-md border border-border shadow-sm">
          {proposes.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onChange([...choisis, p.id]);
                  setSaisie("");
                }}
                className="w-full px-2 py-1 text-start text-sm hover:bg-muted"
              >
                {p.nom}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function FormulaireCohorte({
  mode,
  cohorte,
  contexte,
  adresse,
  retirable = true,
  natureInitiale,
  onFerme,
  onEcrite,
}: {
  mode: "officielle" | "professeur";
  cohorte: CohorteExistante | null;
  contexte: ContexteFormulaire;
  /** La route qui écrit : `/api/sis/cohortes` pour les officielles. */
  adresse: string;
  /** Un encadrant corrige sans pouvoir retirer. */
  retirable?: boolean;
  /** La nature d'où l'on part (0.20.3) : la page d'une nature ouvre la modale sur elle. */
  natureInitiale?: string;
  onFerme: () => void;
  /** L'identifiant de la cohorte formée ; rien pour une correction ou un retrait. */
  onEcrite: (id?: string) => void;
}) {
  const t = useTranslations("sis");
  const professeur = mode === "professeur";
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  // Une activité close devient une archive, sans retour : on confirme.
  const [aConfirmer, setAConfirmer] = useState(false);
  const premiere = contexte.natures.find((n) => n.id === natureInitiale) ?? contexte.natures[0];
  const [nature, setNature] = useState(cohorte?.nature ?? premiere?.id ?? "");
  const [serieId, setSerieId] = useState(cohorte?.serieId ?? "");
  const [nouvelleSerie, setNouvelleSerie] = useState("");
  const [nom, setNom] = useState(cohorte?.nom ?? "");
  const [debutLe, setDebutLe] = useState(cohorte?.debutLe ?? contexte.aujourdhui);
  const [finLe, setFinLe] = useState(cohorte?.finLe ?? contexte.finDeLAnnee);
  const [classeIds, setClasseIds] = useState(new Set(cohorte?.classeIds ?? []));
  const [membres, setMembres] = useState(new Set(cohorte?.membres ?? []));
  const [filtre, setFiltre] = useState("");
  const [animateurs, setAnimateurs] = useState(cohorte?.animateurs ?? []);
  // Une seule matière : la sienne, d'office.
  const [droitMembres, setDroitMembres] = useState(cohorte?.droitMembres ?? premiere?.droitMembres ?? "lire");
  const [droitAnimateurs, setDroitAnimateurs] = useState(cohorte?.droitAnimateurs ?? premiere?.droitAnimateurs ?? "editer");
  const [objectifs, setObjectifs] = useState(cohorte?.objectifs ?? "");
  // **Des séances en présentiel** (0.20.10) : l'activité devient une nature de l'Agenda, qui en programme les épreuves.
  const [presentiel, setPresentiel] = useState(cohorte?.presentiel ?? false);
  const [quiz, setQuiz] = useState(cohorte?.quiz ?? false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<{ error: string; noms?: string[] } | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  const series = contexte.series.filter((s) => s.nature === nature);
  const nomDeClasse = useMemo(() => new Map(contexte.classes.map((c) => [c.id, c.nom])), [contexte.classes]);
  // **Les élèves des seules classes cochées** : rien d'invisible ne reste coché.
  const eleves = contexte.eleves.filter((e) => e.classeIds.some((c) => classeIds.has(c)));
  const f = filtre.trim().toLowerCase();
  const vus = f ? eleves.filter((e) => e.nom.toLowerCase().includes(f)) : eleves;
  const tous = eleves.length > 0 && eleves.every((e) => membres.has(e.id));

  const basculerClasse = (id: string) => {
    const apres = new Set(classeIds);
    if (apres.has(id)) apres.delete(id);
    else apres.add(id);
    setClasseIds(apres);
    // Une classe décochée emporte ses élèves cochés.
    setMembres((avant) => new Set([...avant].filter((m) => contexte.eleves.find((e) => e.id === m)?.classeIds.some((c) => apres.has(c)))));
  };
  const basculerEleve = (id: string) =>
    setMembres((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      return apres;
    });

  const champ = (n: string) =>
    cn("w-full min-w-0 rounded-md border bg-background px-2 py-1.5 text-sm", champsFautifs.includes(n) ? "border-red-500" : "border-border");

  const envoyer = async (plus: { finLe?: string } = {}) => {
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);
    try {
      const r = await apiFetch(cohorte ? `${adresse}/${cohorte.id}` : adresse, {
        method: cohorte ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          nature,
          // Une activité a sa série, que le socle nomme (0.20.3) : rien à envoyer à sa naissance.
          serieId: serieId || undefined,
          nouvelleSerie: serieId || professeur ? undefined : nouvelleSerie,
          nom,
          debutLe,
          finLe: plus.finLe ?? finLe,
          classeIds: [...classeIds],
          membres: [...membres],
          // Une cohorte officielle n'envoie pas ce qu'elle ne montre pas.
          ...(professeur ? { animateurs, droitMembres, droitAnimateurs, objectifs, presentiel, quiz } : {}),
        }),
      });
      if (r.ok) return onEcrite(cohorte ? undefined : ((await r.json().catch(() => ({}))) as { id?: string }).id);
      const c = (await r.json().catch(() => ({}))) as { error?: string; champs?: string[]; noms?: string[] };
      setErreur({ error: c.error ?? "indisponible", noms: c.noms });
      setChampsFautifs(c.champs ?? (c.error === "deja_dans_la_serie" ? ["membres"] : []));
    } catch {
      setErreur({ error: "indisponible" });
    } finally {
      setEnCours(false);
    }
  };

  const retirer = async () => {
    if (!cohorte) return;
    if (!(await demander({ title: t("retirer"), message: cohorte.nom, confirmText: t("retirer"), variant: "destructive" }))) return;
    setEnCours(true);
    try {
      const r = await apiFetch(`${adresse}/${cohorte.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
      if (r.ok) return onEcrite();
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur({ error: c.error ?? "indisponible" });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Superposition>
      <ConfirmDialog {...confirmation} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          envoyer();
        }}
        className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{cohorte ? cohorte.nom : t(professeur ? "cohorte_nouvelle_professeur" : "cohorte_nouvelle")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
          {professeur ? (
            // **Une activité** (0.20.3) : son nom et sa nature sur une ligne ; sa série, le socle la tient.
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_nom")}</span>
                <input value={nom} onChange={(e) => setNom(e.target.value)} className={champ("nom")} />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_nature")}</span>
                <select
                  value={nature}
                  disabled={!!cohorte}
                  onChange={(e) => {
                    const n = contexte.natures.find((x) => x.id === e.target.value);
                    setNature(e.target.value);
                    setSerieId("");
                    if (n) {
                      setDroitMembres(n.droitMembres);
                      setDroitAnimateurs(n.droitAnimateurs);
                    }
                  }}
                  className={champ("nature")}
                >
                  {contexte.natures.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.nom ?? t(`nature_${n.id}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_nature")}</span>
                  <select
                    value={nature}
                    disabled={!!cohorte}
                    onChange={(e) => {
                      const n = contexte.natures.find((x) => x.id === e.target.value);
                      setNature(e.target.value);
                      setSerieId("");
                      if (n) {
                        setDroitMembres(n.droitMembres);
                        setDroitAnimateurs(n.droitAnimateurs);
                      }
                    }}
                    className={champ("nature")}
                  >
                    {contexte.natures.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.nom ?? t(`nature_${n.id}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_serie")}</span>
                  <select value={serieId} onChange={(e) => setSerieId(e.target.value)} className={champ("serieId")}>
                    <option value="">{t("cohorte_serie_nouvelle")}</option>
                    {series.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.libelle}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_nom")}</span>
                  <input value={nom} onChange={(e) => setNom(e.target.value)} className={champ("nom")} />
                </label>
              </div>

              {!serieId && (
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground" title={t("cohorte_serie_aide")}>
                    {t("cohorte_serie_nouvelle")}
                  </span>
                  <input value={nouvelleSerie} onChange={(e) => setNouvelleSerie(e.target.value)} className={champ("serieId")} />
                </label>
              )}
            </>
          )}

          {/* La matière n'est plus celle de l'activité, mais de ce qu'on y publie (0.20.10). */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_du")}</span>
              <input type="date" value={debutLe} onChange={(e) => setDebutLe(e.target.value)} className={champ("debutLe")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_au")}</span>
              <input type="date" value={finLe} onChange={(e) => setFinLe(e.target.value)} className={champ("finLe")} />
            </label>
          </div>

          <fieldset className="space-y-1">
            <legend className={cn("text-xs", champsFautifs.includes("classeIds") ? "text-red-500" : "text-muted-foreground")}>
              {t("champ_classes")}
            </legend>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {contexte.classes.map((c) => (
                <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={classeIds.has(c.id)} onChange={() => basculerClasse(c.id)} />
                  {c.nom}
                </label>
              ))}
            </div>
          </fieldset>

          {classeIds.size > 0 && (
            <fieldset className="space-y-1">
              <legend className={cn("text-xs", champsFautifs.includes("membres") ? "text-red-500" : "text-muted-foreground")}>
                {t("champ_eleves")} <span className="tabular-nums">{membres.size}</span>
              </legend>
              <div className="flex items-center gap-2">
                <label className="inline-flex shrink-0 items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={tous}
                    onChange={() => setMembres(tous ? new Set() : new Set(eleves.map((e) => e.id)))}
                  />
                  {t("cohorte_tous")}
                </label>
                <input
                  value={filtre}
                  onChange={(e) => setFiltre(e.target.value)}
                  placeholder={t("cohorte_filtrer")}
                  aria-label={t("cohorte_filtrer")}
                  className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
                />
              </div>
              <ul className="max-h-48 overflow-y-auto rounded-md border border-border">
                {vus.map((e) => (
                  <li key={e.id}>
                    <label className="flex items-center gap-2 px-2 py-1 text-sm hover:bg-muted">
                      <input type="checkbox" checked={membres.has(e.id)} onChange={() => basculerEleve(e.id)} />
                      <span className="min-w-0 flex-1 truncate">{e.nom}</span>
                      {classeIds.size > 1 && (
                        <span className="text-xs text-muted-foreground">{e.classeIds.map((c) => nomDeClasse.get(c)).join(", ")}</span>
                      )}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}

          {professeur && (
            <>
              <ChampEncadrants
                enseignants={contexte.enseignants}
                choisis={animateurs}
                onChange={setAnimateurs}
                fautif={champsFautifs.includes("animateurs")}
              />

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_droit_membres")}</span>
                  <select value={droitMembres} onChange={(e) => setDroitMembres(e.target.value)} className={champ("droitMembres")}>
                    {DROITS.map((d) => (
                      <option key={d} value={d}>
                        {t(`droit_${d}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs text-muted-foreground">{t("champ_droit_animateurs")}</span>
                  <select value={droitAnimateurs} onChange={(e) => setDroitAnimateurs(e.target.value)} className={champ("droitAnimateurs")}>
                    {DROITS.map((d) => (
                      <option key={d} value={d}>
                        {t(`droit_${d}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2">
                <label className="flex items-center gap-2 text-sm" title={t("champ_presentiel_aide")}>
                  <input type="checkbox" checked={presentiel} onChange={(e) => setPresentiel(e.target.checked)} />
                  {t("champ_presentiel")}
                </label>
                {/* Les quiz (0.68.2) : un DS, devoir sur table, n'en a pas. */}
                <label className="flex items-center gap-2 text-sm" title={t("champ_quiz_aide")}>
                  <input type="checkbox" checked={quiz} onChange={(e) => setQuiz(e.target.checked)} />
                  {t("champ_quiz")}
                </label>
              </div>

              <div className="space-y-1">
                <span className={cn("text-xs", champsFautifs.includes("objectifs") ? "text-red-500" : "text-muted-foreground")}>{t("champ_objectifs")}</span>
                <div className="min-h-[10rem] overflow-hidden rounded-md border border-border">
                  <EditeurMarkdown valeur={objectifs} onChange={setObjectifs} />
                </div>
              </div>
            </>
          )}

          {erreur && (
            <p role="alert" className="text-sm text-red-500">
              {t(`erreur_${erreur.error}`)}
              {erreur.noms && erreur.noms.length > 0 && <> {erreur.noms.join(", ")}</>}
            </p>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
          {cohorte && (
            <>
              {retirable && (
                <button type="button" onClick={retirer} disabled={enCours} className="me-auto rounded-md px-3 py-2 text-sm text-destructive hover:bg-muted">
                  {t("cohorte_retirer")}
                </button>
              )}
              <button
                type="button"
                onClick={() => (professeur && !aConfirmer ? setAConfirmer(true) : envoyer({ finLe: contexte.aujourdhui }))}
                disabled={enCours}
                title={t("cohorte_clore_aide")}
                className={cn(
                  "rounded-md border px-3 py-2 text-sm",
                  aConfirmer ? "border-destructive text-destructive hover:bg-destructive/10" : "border-border hover:bg-muted"
                )}
              >
                {t(aConfirmer ? "cohorte_clore_confirmer" : "cohorte_clore")}
              </button>
            </>
          )}
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
