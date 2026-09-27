"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";

/**
 * **Former ou corriger une cohorte officielle** (chantier 0.14, lot 1) : sa
 * nature, sa série, sa période, ses classes — une ou plusieurs —, ses élèves
 * retrouvés par leur nom, ses animateurs, ses droits.
 */
export interface Nature {
  id: string;
  droitMembres: string;
  droitAnimateurs: string;
}

export interface ContexteModale {
  aujourdhui: string;
  natures: Nature[];
  series: Array<{ id: string; nature: string; libelle: string }>;
  classes: Array<{ id: string; nom: string }>;
  eleves: Array<{ id: string; nom: string; classeIds: string[] }>;
  enseignants: Array<{ id: string; nom: string }>;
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
}

const DROITS = ["editer", "lire", "commenter"];

/** Une liste à cocher, filtrée par le nom. */
function Choix({
  titre,
  items,
  choisis,
  onBascule,
  fautif,
}: {
  titre: string;
  items: Array<{ id: string; nom: string; note?: string }>;
  choisis: Set<string>;
  onBascule: (id: string) => void;
  fautif: boolean;
}) {
  const t = useTranslations("sis");
  const [filtre, setFiltre] = useState("");
  const f = filtre.trim().toLowerCase();
  const vus = f ? items.filter((i) => i.nom.toLowerCase().includes(f)) : items;

  return (
    <fieldset className="space-y-1">
      <legend className={cn("text-xs", fautif ? "text-red-500" : "text-muted-foreground")}>
        {titre} <span className="tabular-nums">{choisis.size}</span>
      </legend>
      <input
        value={filtre}
        onChange={(e) => setFiltre(e.target.value)}
        placeholder={t("cohorte_filtrer")}
        aria-label={t("cohorte_filtrer")}
        className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
      />
      <ul className="max-h-40 overflow-y-auto rounded-md border border-border">
        {vus.map((i) => (
          <li key={i.id}>
            <label className="flex items-center gap-2 px-2 py-1 text-sm hover:bg-muted">
              <input type="checkbox" checked={choisis.has(i.id)} onChange={() => onBascule(i.id)} />
              <span className="min-w-0 flex-1 truncate">{i.nom}</span>
              {i.note && <span className="text-xs text-muted-foreground">{i.note}</span>}
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}

export function ModaleCohorte({
  cohorte,
  contexte,
  onFerme,
  onEcrite,
}: {
  cohorte: CohorteExistante | null;
  contexte: ContexteModale;
  onFerme: () => void;
  onEcrite: () => void;
}) {
  const t = useTranslations("sis");
  const premiere = contexte.natures[0];
  const [nature, setNature] = useState(cohorte?.nature ?? premiere?.id ?? "");
  const [serieId, setSerieId] = useState(cohorte?.serieId ?? "");
  const [nouvelleSerie, setNouvelleSerie] = useState("");
  const [nom, setNom] = useState(cohorte?.nom ?? "");
  const [debutLe, setDebutLe] = useState(cohorte?.debutLe ?? contexte.aujourdhui);
  const [finLe, setFinLe] = useState(cohorte?.finLe ?? contexte.finDeLAnnee);
  const [classeIds, setClasseIds] = useState(new Set(cohorte?.classeIds ?? []));
  const [membres, setMembres] = useState(new Set(cohorte?.membres ?? []));
  const [animateurs, setAnimateurs] = useState(new Set(cohorte?.animateurs ?? []));
  const [droitMembres, setDroitMembres] = useState(cohorte?.droitMembres ?? premiere?.droitMembres ?? "lire");
  const [droitAnimateurs, setDroitAnimateurs] = useState(cohorte?.droitAnimateurs ?? premiere?.droitAnimateurs ?? "editer");
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<{ error: string; noms?: string[] } | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  const series = contexte.series.filter((s) => s.nature === nature);
  const nomDeClasse = useMemo(() => new Map(contexte.classes.map((c) => [c.id, c.nom])), [contexte.classes]);
  // Les élèves des classes choisies ; un membre déjà choisi reste visible.
  const eleves = contexte.eleves
    .filter((e) => e.classeIds.some((c) => classeIds.has(c)) || membres.has(e.id))
    .map((e) => ({ id: e.id, nom: e.nom, note: e.classeIds.map((c) => nomDeClasse.get(c)).join(", ") }));

  const bascule = (setter: typeof setMembres) => (id: string) =>
    setter((avant) => {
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
      const r = await apiFetch(cohorte ? `/api/sis/cohortes/${cohorte.id}` : "/api/sis/cohortes", {
        method: cohorte ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          nature,
          serieId: serieId || undefined,
          nouvelleSerie: serieId ? undefined : nouvelleSerie,
          nom,
          debutLe,
          finLe: plus.finLe ?? finLe,
          classeIds: [...classeIds],
          membres: [...membres],
          animateurs: [...animateurs],
          droitMembres,
          droitAnimateurs,
        }),
      });
      if (r.ok) return onEcrite();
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
    setEnCours(true);
    try {
      const r = await apiFetch(`/api/sis/cohortes/${cohorte.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
      if (r.ok) return onEcrite();
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      setErreur({ error: c.error ?? "indisponible" });
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Superposition>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          envoyer();
        }}
        className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{cohorte ? cohorte.nom : t("cohorte_nouvelle")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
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
                  // Les droits de la naissance suivent la nature.
                  if (n) {
                    setDroitMembres(n.droitMembres);
                    setDroitAnimateurs(n.droitAnimateurs);
                  }
                }}
                className={champ("nature")}
              >
                {contexte.natures.map((n) => (
                  <option key={n.id} value={n.id}>
                    {t(`nature_${n.id}`)}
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
                  <input type="checkbox" checked={classeIds.has(c.id)} onChange={() => bascule(setClasseIds)(c.id)} />
                  {c.nom}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Choix titre={t("champ_eleves")} items={eleves} choisis={membres} onBascule={bascule(setMembres)} fautif={champsFautifs.includes("membres")} />
            <Choix
              titre={t("champ_animateurs")}
              items={contexte.enseignants}
              choisis={animateurs}
              onBascule={bascule(setAnimateurs)}
              fautif={champsFautifs.includes("animateurs")}
            />
          </div>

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
              <button type="button" onClick={retirer} disabled={enCours} className="me-auto rounded-md px-3 py-2 text-sm text-destructive hover:bg-muted">
                {t("cohorte_retirer")}
              </button>
              <button
                type="button"
                onClick={() => envoyer({ finLe: contexte.aujourdhui })}
                disabled={enCours}
                title={t("cohorte_clore_aide")}
                className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
              >
                {t("cohorte_clore")}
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
