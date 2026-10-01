"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { normaliser } from "@/lib/lms/recherche-programme";
import { GENRES_DE_PERIODE, periodeDe, periodeVoisine, type GenreDePeriode, type Periode, type TrimestreDuCentre } from "@/lib/lms/periode";
import { TexteDeMessage } from "@/components/fils/texte";
import { DisqueCategorie } from "@/components/lms/lms-categorie";
import { Pieces, type Piece } from "@/components/lms/lms-cahier";
import { enMarkdown, type ModeDeTexte } from "@/components/lms/editeur-de-texte";
import type { Notion } from "@/components/lms/champ-de-notions";
import type { Categorie } from "@/components/lms/types";

/**
 * **Le LMS de la direction** (chantiers 0.26, 0.26.1) — deux écrans,
 * *Publications* et *Cahiers de texte* ; une section par cours (matière ·
 * classe), tous les cours à l'écran, sur une période.
 * La direction ne lit pas un cours : elle compare — les maths de toutes les
 * MPSI, la semaine d'une classe, ce qui n'avance pas (Sadik, 1ᵉʳ oct.).
 *
 * - le temps : semaine, mois, trimestre ; le jour en plus pour le cahier,
 *   qui est journalier quand une publication vit une semaine ou plus ;
 *   ← → pour voisiner ;
 * - un seul champ de filtre, à critères cumulables : matière, niveau,
 *   classe, enseignant. Deux critères différents se cumulent, deux valeurs
 *   d'un même critère s'additionnent ;
 * - un cours vide sur la période garde sa section — c'est l'information ;
 * - les sections sont pliées : l'en-tête porte le compte, le toucher déplie.
 *
 * Chaque écran retient son genre de période ; les filtres sont communs.
 */
interface SeanceVue {
  id: string;
  type: string;
  debut: string;
  fin: string;
  groupe: string | null;
  /** Finie à l'heure du centre : le même compte que l'en-tête. */
  passee: boolean;
  entree: { mode: ModeDeTexte; notions: Notion[]; travail: string; travailPour: string | null; pieces: Piece[] } | null;
}

interface CoursVu {
  classeId: string;
  classe: string;
  niveau: string;
  matiereId: string;
  matiere: string;
  rang: number;
  enseignants: string[];
  publications: Array<{ id: string; titre: string; categorieId: string; publieeLeMurale: string }>;
  seances: SeanceVue[];
  passees: number;
  sansEntree: number;
}

interface Vue {
  aujourdhui: string;
  lmsId: string | null;
  trimestres: TrimestreDuCentre[];
  cours: CoursVu[];
}

type Critere = "matiere" | "niveau" | "classe" | "enseignant";
interface Filtre {
  critere: Critere;
  valeur: string;
}

type Quoi = "publications" | "cahier";

const MEMOIRE = "azcpge.lms.direction.v2";
const GENRES: Record<Quoi, GenreDePeriode[]> = {
  publications: GENRES_DE_PERIODE.filter((g) => g !== "jour"),
  cahier: GENRES_DE_PERIODE,
};

interface Memoire {
  filtres?: Filtre[];
  genres?: Partial<Record<Quoi, GenreDePeriode>>;
}

function lireLaMemoire(): Memoire {
  try {
    return JSON.parse(localStorage.getItem(MEMOIRE) ?? "{}");
  } catch {
    return {};
  }
}

const valeursDe = (c: CoursVu, critere: Critere): string[] =>
  critere === "matiere" ? [c.matiere] : critere === "niveau" ? [c.niveau] : critere === "classe" ? [c.classe] : c.enseignants;

/** Deux critères différents se cumulent ; deux valeurs d'un même critère s'additionnent. */
function retenu(c: CoursVu, filtres: Filtre[]): boolean {
  const parCritere = new Map<Critere, string[]>();
  for (const f of filtres) parCritere.set(f.critere, [...(parCritere.get(f.critere) ?? []), f.valeur]);
  return [...parCritere].every(([critere, valeurs]) => valeursDe(c, critere).some((v) => valeurs.includes(v)));
}

const enDate = (j: string) => new Date(Date.UTC(+j.slice(0, 4), +j.slice(5, 7) - 1, +j.slice(8, 10)));
const jourEnMots = (j: string, locale: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { timeZone: "UTC", ...options }).format(enDate(j));

export function LmsDirection({ quoi, categories }: { quoi: Quoi; categories: Categorie[] }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const memoire = useRef(lireLaMemoire());
  const genreRetenu = memoire.current.genres?.[quoi];
  const [genre, setGenre] = useState<GenreDePeriode>(genreRetenu && GENRES[quoi].includes(genreRetenu) ? genreRetenu : "semaine");
  const [periode, setPeriode] = useState<Periode | null>(null);
  const [filtres, setFiltres] = useState<Filtre[]>(memoire.current.filtres ?? []);
  const [depliees, setDepliees] = useState<Set<string>>(new Set());
  const basculer = (k: string) =>
    setDepliees((d) => {
      const n = new Set(d);
      if (!n.delete(k)) n.add(k);
      return n;
    });
  const [vue, setVue] = useState<Vue | null>(null);
  const [charge, setCharge] = useState(false);
  const [erreur, setErreur] = useState(false);

  useEffect(() => {
    try {
      // Relue à l'écriture : l'autre écran tient son propre genre.
      const avant = lireLaMemoire();
      localStorage.setItem(MEMOIRE, JSON.stringify({ filtres, genres: { ...avant.genres, [quoi]: genre } }));
    } catch {
      /* préférence de confort : sans stockage, l'écran reprend ses défauts */
    }
  }, [quoi, genre, filtres]);

  const charger = useCallback(async (p: Periode | null) => {
    setCharge(true);
    const q = `?quoi=${quoi}` + (p ? `&du=${p.du}&au=${p.au}` : "");
    const r = await apiFetch(`/api/lms/direction${q}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setCharge(false);
    if (!r?.ok) return setErreur(true);
    const v = (await r.json()) as Vue;
    setErreur(false);
    setVue(v);
    // Premier passage : la période en cours, connue avec le jour du centre.
    if (!p) setPeriode(periodeDe(genre, v.aujourdhui, v.trimestres));
  }, [quoi, genre]);

  useEffect(() => {
    if (!periode) void charger(null);
    else void charger(periode);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relire à chaque période, pas à chaque genre
  }, [periode?.du, periode?.au]);

  const changerDeGenre = (g: GenreDePeriode) => {
    setGenre(g);
    if (vue) setPeriode(periodeDe(g, periode && vue.aujourdhui >= periode.du && vue.aujourdhui <= periode.au ? vue.aujourdhui : periode?.du ?? vue.aujourdhui, vue.trimestres));
  };

  const visibles = useMemo(
    () =>
      (vue?.cours ?? [])
        .filter((c) => retenu(c, filtres))
        // Une matière d'un bloc, ses classes à la suite : c'est ce qu'on compare.
        .sort((a, b) => a.rang - b.rang || a.matiere.localeCompare(b.matiere, "fr") || a.classe.localeCompare(b.classe, "fr", { numeric: true })),
    [vue, filtres]
  );

  const libelleDePeriode = (p: Periode) =>
    p.genre === "jour"
      ? jourEnMots(p.du, locale, { weekday: "short", day: "2-digit", month: "2-digit" })
      : p.genre === "semaine"
        ? `${jourEnMots(p.du, locale, { day: "2-digit", month: "2-digit" })} – ${jourEnMots(p.au, locale, { day: "2-digit", month: "2-digit" })}`
        : p.genre === "mois"
          ? jourEnMots(p.du, locale, { month: "long", year: "numeric" })
          : t("direction_trimestre", { n: p.rang ?? 0 });

  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
          {GENRES[quoi].map((g) => (
            <button key={g} type="button" role="tab" aria-selected={genre === g} onClick={() => changerDeGenre(g)} className={cn("rounded px-2.5 py-1", genre === g ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {t(g === "trimestre" ? "direction_trimestre_onglet" : `direction_${g}`)}
            </button>
          ))}
        </div>
        {periode && vue && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setPeriode(periodeVoisine(periode, -1, vue.trimestres))} title={t("direction_precedente")} className="rounded p-1.5 hover:bg-muted">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[8rem] text-center text-sm font-medium capitalize tabular-nums">{libelleDePeriode(periode)}</span>
            <button type="button" onClick={() => setPeriode(periodeVoisine(periode, 1, vue.trimestres))} title={t("direction_suivante")} className="rounded p-1.5 hover:bg-muted">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
        {charge && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">{t("direction_cours", { n: visibles.length })}</span>
      </div>

      <ChampDeFiltres cours={vue?.cours ?? []} filtres={filtres} onChange={setFiltres} />

      {!vue ? (
        <div className="py-10 text-center">{erreur ? <button type="button" onClick={() => void charger(periode)} className="text-sm underline">{t("reessayer")}</button> : <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}</div>
      ) : (
        <div className="space-y-3">
          {visibles.map((c) => {
            const k = `${c.classeId}|${c.matiereId}`;
            const ouverte = depliees.has(k);
            return (
              <section key={k} className="rounded-lg border border-border">
                <button type="button" onClick={() => basculer(k)} aria-expanded={ouverte} className="flex w-full flex-wrap items-baseline gap-x-2 px-3 py-2 text-left">
                  <ChevronDown className={cn("h-4 w-4 flex-none self-center text-muted-foreground transition-transform", !ouverte && "-rotate-90")} />
                  <span className="text-sm font-semibold">{`${c.matiere} · ${c.classe}`}</span>
                  <span className="truncate text-xs text-muted-foreground">{c.enseignants.join(", ")}</span>
                  <span className="ml-auto flex gap-3 text-xs tabular-nums text-muted-foreground">
                    {quoi === "cahier" ? (
                      <>
                        <span>{t("cahier_seances", { n: c.passees })}</span>
                        <span className={cn(c.sansEntree > 0 && "font-medium text-destructive")}>{t("cahier_sans_entree", { n: c.sansEntree })}</span>
                      </>
                    ) : (
                      <span>{t("direction_publications", { n: c.publications.length })}</span>
                    )}
                  </span>
                </button>
                {ouverte && (
                  <div className="border-t border-border px-3 py-2">
                    {quoi === "publications" ? <PublicationsDuCours cours={c} categories={categories} /> : <CahierDuCours cours={c} lmsId={vue.lmsId} />}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PublicationsDuCours({ cours, categories }: { cours: CoursVu; categories: Categorie[] }) {
  const locale = useLocale();
  if (!cours.publications.length) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <ul className="space-y-1">
      {cours.publications.map((p) => {
        const categorie = categories.find((k) => k.id === p.categorieId);
        return (
          <li key={p.id}>
            <Link href={`/lms/cours/${cours.classeId}/${cours.matiereId}/p/${p.id}`} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted/60">
              {categorie && <DisqueCategorie categorie={categorie} petit />}
              <span className="min-w-0 flex-1 truncate">{p.titre}</span>
              <span className="text-xs tabular-nums text-muted-foreground">{jourEnMots(p.publieeLeMurale, locale, { day: "2-digit", month: "2-digit" })}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function CahierDuCours({ cours, lmsId }: { cours: CoursVu; lmsId: string | null }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [ouverte, setOuverte] = useState<string | null>(null);
  if (!cours.seances.length) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <ul className="divide-y divide-border">
      {cours.seances.map((s) => {
        const detail = !!s.entree && (s.entree.travail.trim() !== "" || s.entree.pieces.length > 0);
        return (
          <li key={s.id} className="py-1.5">
            <button type="button" onClick={() => setOuverte(ouverte === s.id ? null : s.id)} disabled={!detail} className="flex w-full items-start gap-3 text-left text-sm disabled:cursor-default">
              <span className="w-24 flex-none text-xs capitalize tabular-nums text-muted-foreground">
                {jourEnMots(s.debut, locale, { weekday: "short", day: "2-digit", month: "2-digit" })}
                {s.type === "tp" && <span className="ml-1 rounded bg-muted px-1">TP</span>}
              </span>
              <span className="min-w-0 flex-1">
                {s.entree && s.entree.notions.length > 0 ? (
                  <span className="flex flex-wrap gap-x-3 gap-y-0.5">
                    {s.entree.notions.map((n, i) => (
                      <span key={i} className={cn("min-w-0 [&_p]:inline", n.genre === "titre" && "font-medium")}>
                        <TexteDeMessage texte={n.texte} />
                      </span>
                    ))}
                  </span>
                ) : s.entree ? (
                  <span className="text-muted-foreground">·</span>
                ) : s.passee ? (
                  <span className="text-xs text-destructive">{t("cahier_manque")}</span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </span>
            </button>
            {ouverte === s.id && s.entree && (
              <div className="mt-2 space-y-2 pl-[6.75rem]">
                {s.entree.travail.trim() !== "" && (
                  <div className="rounded-md border border-border bg-muted/30 px-3 py-2">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">{t("cahier_travail")}</p>
                    <TexteDeMessage texte={enMarkdown(s.entree.mode, s.entree.travail)} />
                  </div>
                )}
                {s.entree.pieces.length > 0 && <Pieces pieces={s.entree.pieces} lmsId={lmsId} />}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Le champ unique : on tape, il propose les valeurs connues et leur critère ; chaque choix devient une étiquette. */
function ChampDeFiltres({ cours, filtres, onChange }: { cours: CoursVu[]; filtres: Filtre[]; onChange: (f: Filtre[]) => void }) {
  const t = useTranslations("lms");
  const [frappe, setFrappe] = useState("");
  const [actif, setActif] = useState(0);
  const [ouvert, setOuvert] = useState(false);

  const valeurs = useMemo(() => {
    const toutes: Filtre[] = [];
    const vu = new Set<string>();
    for (const c of cours)
      for (const critere of ["matiere", "niveau", "classe", "enseignant"] as Critere[])
        for (const valeur of valeursDe(c, critere)) {
          const k = `${critere}|${valeur}`;
          if (!vu.has(k)) {
            vu.add(k);
            toutes.push({ critere, valeur });
          }
        }
    return toutes;
  }, [cours]);

  const propositions = useMemo(() => {
    const f = normaliser(frappe);
    if (!f) return [];
    return valeurs
      .filter((v) => !filtres.some((x) => x.critere === v.critere && x.valeur === v.valeur))
      .filter((v) => normaliser(v.valeur).split(" ").some((mot) => mot.startsWith(f)) || normaliser(v.valeur).startsWith(f))
      .slice(0, 8);
  }, [frappe, valeurs, filtres]);

  const ajouter = (v: Filtre) => {
    onChange([...filtres, v]);
    setFrappe("");
    setActif(0);
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1.5">
        {filtres.map((f, i) => (
          <span key={`${f.critere}|${f.valeur}`} className="inline-flex items-center gap-1 rounded bg-muted px-2 py-0.5 text-sm">
            <span className="text-xs text-muted-foreground">{t(`direction_critere_${f.critere}`)}</span>
            {f.valeur}
            <button type="button" onClick={() => onChange(filtres.filter((_, j) => j !== i))} title={t("retirer")} className="rounded text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <input
          value={frappe}
          onChange={(e) => {
            setFrappe(e.target.value);
            setActif(0);
            setOuvert(true);
          }}
          onFocus={() => setOuvert(true)}
          onBlur={() => setOuvert(false)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActif((a) => Math.min(a + 1, propositions.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActif((a) => Math.max(a - 1, 0));
            } else if (e.key === "Enter" && propositions[actif]) {
              e.preventDefault();
              ajouter(propositions[actif]);
            } else if (e.key === "Backspace" && !frappe && filtres.length) {
              onChange(filtres.slice(0, -1));
            }
          }}
          role="combobox"
          aria-expanded={ouvert && propositions.length > 0}
          placeholder={filtres.length ? "" : t("direction_filtre")}
          className="min-w-[8rem] flex-1 bg-transparent py-0.5 text-sm outline-none"
        />
      </div>
      {ouvert && propositions.length > 0 && (
        <ul role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-background shadow-lg">
          {propositions.map((p, i) => (
            <li
              key={`${p.critere}|${p.valeur}`}
              role="option"
              aria-selected={i === actif}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => ajouter(p)}
              className={cn("flex cursor-pointer items-baseline gap-2 px-3 py-2 text-sm", i === actif ? "bg-muted" : "hover:bg-muted/60")}
            >
              <span className="flex-1">{p.valeur}</span>
              <span className="text-xs text-muted-foreground">{t(`direction_critere_${p.critere}`)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
