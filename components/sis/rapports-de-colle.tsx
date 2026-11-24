"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, ChevronLeft, ChevronRight, Loader2, PencilLine, Printer } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { periodeDe, periodeVoisine, type GenreDePeriode, type Periode, type TrimestreDuCentre } from "@/lib/lms/periode";
import { ChampDeFiltres, type Filtre } from "@/components/lms/champ-de-filtres";
import { CarteDeRapport, type RapportAffiche } from "@/components/lms/carte-de-rapport";
import { LmsEvaluation } from "@/components/lms/lms-evaluation";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Rapports de colle, l'écran de la direction** (chantier 0.22.2, lot 6) —
 * une carte par élève et par colle, dès la validation, énoncé compris. La
 * période en tête (jour, semaine, mois, trimestre, année) ; un seul champ de
 * filtre, à critères cumulables : matière, niveau, classe, colleur, élève.
 * Le filtre se tient au serveur, qui borne ce qu'il montre d'un coup.
 * Deux onglets, colles et simulations (0.33.1) : la période et le filtre
 * passent de l'un à l'autre.
 */
type Critere = "matiere" | "niveau" | "classe" | "colleur" | "eleve";
const GENRES: GenreDePeriode[] = ["jour", "semaine", "mois", "trimestre", "annee"];
type Nature = "colle" | "simulation";
const NATURES: Nature[] = ["colle", "simulation"];
const MEMOIRE = "azcpge.sis.rapports-de-colle.v1";

interface Rapport extends RapportAffiche {
  id: string;
  creneauId: string;
  semaine: string;
  classe: string;
  eleve: string;
}

interface Vue {
  aujourdhui: string;
  trimestres: TrimestreDuCentre[];
  lmsId: string | null;
  valeurs: Filtre<Critere>[];
  total: number;
  limite?: number;
  rapports: Rapport[];
}

function lireLaMemoire(): { nature?: Nature; genre?: GenreDePeriode; filtres?: Filtre<Critere>[] } {
  try {
    return JSON.parse(localStorage.getItem(MEMOIRE) ?? "{}");
  } catch {
    return {};
  }
}

const enDate = (j: string) => new Date(Date.UTC(+j.slice(0, 4), +j.slice(5, 7) - 1, +j.slice(8, 10)));

export function RapportsDeColle() {
  const t = useTranslations("sis");
  const tl = useTranslations("lms");
  const locale = useLocale();
  const memoire = useRef(lireLaMemoire());
  const [nature, setNature] = useState<Nature>(memoire.current.nature === "simulation" ? "simulation" : "colle");
  const [genre, setGenre] = useState<GenreDePeriode>(memoire.current.genre && GENRES.includes(memoire.current.genre) ? memoire.current.genre : "semaine");
  const [filtres, setFiltres] = useState<Filtre<Critere>[]>(memoire.current.filtres ?? []);
  const [periode, setPeriode] = useState<Periode | null>(null);
  /** Le genre au moment où la réponse arrive : choisi pendant le premier chargement, il n'est pas perdu. */
  const genreRef = useRef(genre);
  genreRef.current = genre;
  const [vue, setVue] = useState<Vue | null>(null);
  /** La colle ouverte pour la corriger (0.22.18) : son écran d'évaluation, par-dessus. */
  const [aCorriger, setACorriger] = useState<{ creneauId: string; semaine: string; titre: string } | null>(null);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [impression, setImpression] = useState<"en_cours" | "trop" | "echec" | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(MEMOIRE, JSON.stringify({ nature, genre, filtres }));
    } catch {
      /* préférence de confort : sans stockage, l'écran reprend ses défauts */
    }
  }, [nature, genre, filtres]);

  const charger = useCallback(async (p: Periode | null, f: Filtre<Critere>[], n: Nature) => {
    setCharge(true);
    const q = new URLSearchParams({ nature: n });
    if (p) {
      q.set("du", p.du);
      q.set("au", p.au);
    }
    for (const x of f) q.append("f", `${x.critere}:${x.valeur}`);
    const r = await apiFetch(`/api/sis/rapports-de-colle?${q}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setCharge(false);
    if (!r?.ok) return setErreur(true);
    const v = (await r.json()) as Vue;
    setErreur(false);
    setVue(v);
    // Premier passage : la période retenue dans l'adresse (précédent, suivant —
    // 0.11.1), sinon celle en cours, connue avec le jour du centre.
    const retenu = new URLSearchParams(window.location.search).get("du");
    if (!p) setPeriode(periodeDe(genreRef.current, retenu && /^\d{4}-\d{2}-\d{2}$/.test(retenu) ? retenu : v.aujourdhui, v.trimestres));
  }, []);

  const [, retenirLeJour] = useEtatDeLEcran("du");
  useEffect(() => {
    if (periode) retenirLeJour(periode.du);
  }, [periode, retenirLeJour]);

  useEffect(() => {
    void charger(periode, filtres, nature);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relire à chaque période, à chaque filtre, à chaque onglet
  }, [periode?.du, periode?.au, filtres, nature]);

  /** **Imprimer** : un PDF, un rapport par page, sous la période et le filtre actifs (lot 7). */
  const imprimer = async () => {
    if (!periode) return;
    setImpression("en_cours");
    const q = new URLSearchParams({ du: periode.du, au: periode.au, nature });
    for (const x of filtres) q.append("f", `${x.critere}:${x.valeur}`);
    const r = await apiFetch(`/api/sis/rapports-de-colle/pdf?${q}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (!r?.ok) return setImpression(r?.status === 413 ? "trop" : "echec");
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapports-${nature === "simulation" ? "des-simulations" : "de-colle"}-${periode.du}-${periode.au}.pdf`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setImpression(null);
  };

  const changerDeGenre = (g: GenreDePeriode) => {
    setGenre(g);
    if (vue) setPeriode(periodeDe(g, periode && vue.aujourdhui >= periode.du && vue.aujourdhui <= periode.au ? vue.aujourdhui : periode?.du ?? vue.aujourdhui, vue.trimestres));
  };

  const mots = (j: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...o }).format(enDate(j));
  const libelleDePeriode = (p: Periode) =>
    p.genre === "jour"
      ? mots(p.du, { weekday: "short", day: "2-digit", month: "2-digit" })
      : p.genre === "semaine"
        ? `${mots(p.du, { day: "2-digit", month: "2-digit" })} – ${mots(p.au, { day: "2-digit", month: "2-digit" })}`
        : p.genre === "mois"
          ? mots(p.du, { month: "long", year: "numeric" })
          : p.genre === "trimestre"
            ? tl("direction_trimestre", { n: p.rang ?? 0 })
            : `${p.du.slice(0, 4)}–${p.au.slice(0, 4)}`;

  if (aCorriger) {
    const revenir = () => {
      setACorriger(null);
      void charger(periode, filtres, nature);
    };
    return (
      <div className="fixed inset-0 z-40 flex flex-col bg-background">
        <LmsEvaluation
          key={`${aCorriger.creneauId}|${aCorriger.semaine}`}
          creneauId={aCorriger.creneauId}
          semaine={aCorriger.semaine}
          entete={(partir) => (
            <header className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-2 py-2 sm:px-4">
              <button type="button" onClick={() => partir(revenir)} title={tl("rapports_de_colle")} aria-label={tl("rapports_de_colle")} className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                <ArrowLeft className="h-4 w-4" />
              </button>
              <span className="min-w-0 truncate text-sm font-medium">{aCorriger.titre}</span>
            </header>
          )}
          onFerme={revenir}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <div role="tablist" className="flex gap-4 border-b border-border text-sm">
        {NATURES.map((n) => (
          <button
            key={n}
            type="button"
            role="tab"
            aria-selected={nature === n}
            onClick={() => setNature(n)}
            className={cn("-mb-px border-b-2 px-1 pb-2", nature === n ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t(`rapports_onglet_${n}`)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden sm:block me-2 text-base font-semibold">{t("ecran_rapports_colles")}</h2>
        <div role="tablist" className="inline-flex flex-wrap rounded-md border border-border p-0.5 text-sm">
          {GENRES.map((g) => (
            <button key={g} type="button" role="tab" aria-selected={genre === g} onClick={() => changerDeGenre(g)} className={cn("rounded px-2.5 py-1", genre === g ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {g === "annee" ? t("rapports_annee") : tl(g === "trimestre" ? "direction_trimestre_onglet" : `direction_${g}`)}
            </button>
          ))}
        </div>
        {periode && vue && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setPeriode(periodeVoisine(periode, -1, vue.trimestres))} disabled={periode.genre === "annee"} title={tl("direction_precedente")} className="rounded p-1.5 hover:bg-muted disabled:opacity-30">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[8rem] text-center text-sm font-medium capitalize tabular-nums">{libelleDePeriode(periode)}</span>
            <button type="button" onClick={() => setPeriode(periodeVoisine(periode, 1, vue.trimestres))} disabled={periode.genre === "annee"} title={tl("direction_suivante")} className="rounded p-1.5 hover:bg-muted disabled:opacity-30">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
        {charge && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {vue && (
          <span className="ms-auto text-xs tabular-nums text-muted-foreground" title={vue.total > vue.rapports.length ? t("rapports_bornes_titre", { n: vue.rapports.length }) : undefined}>
            {vue.total > vue.rapports.length ? t("rapports_bornes", { n: vue.rapports.length, total: vue.total }) : t("rapports_compte", { n: vue.total })}
          </span>
        )}
        {impression === "trop" && <span className="text-xs text-destructive">{t("rapports_impression_trop")}</span>}
        {impression === "echec" && <span className="text-xs text-destructive">{tl("indisponible")}</span>}
        <button
          type="button"
          onClick={() => void imprimer()}
          disabled={!vue || vue.total === 0 || impression === "en_cours"}
          title={t("rapports_imprimer_titre")}
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted disabled:opacity-40"
        >
          {impression === "en_cours" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
          {t("rapports_imprimer")}
        </button>
      </div>

      <ChampDeFiltres valeurs={vue?.valeurs ?? []} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`rapports_critere_${c}`)} indication={t("rapports_filtre")} />

      {!vue ? (
        <div className="py-10 text-center">{erreur ? <button type="button" onClick={() => void charger(periode, filtres, nature)} className="text-sm underline">{tl("reessayer")}</button> : <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}</div>
      ) : vue.rapports.length === 0 ? (
        <p className="text-sm text-muted-foreground">{tl("rapports_aucun")}</p>
      ) : (
        <div className="space-y-3">
          {vue.rapports.map((r) => (
            <CarteDeRapport
              key={r.id}
              rapport={r}
              lmsId={vue.lmsId}
              avant={
                <span className="basis-full text-base font-semibold sm:basis-auto">
                  {r.eleve} <span className="text-sm font-normal text-muted-foreground">{r.classe}</span>
                </span>
              }
              pied={
                r.nature === "colle" && (
                  <button
                    type="button"
                    onClick={() => setACorriger({ creneauId: r.creneauId, semaine: r.semaine, titre: `${r.matiere} · ${r.classe} · ${r.colleur ?? ""}` })}
                    title={tl("rapports_corriger_titre")}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs hover:bg-muted"
                  >
                    <PencilLine className="h-3.5 w-3.5" />
                    {tl("rapports_corriger")}
                  </button>
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
