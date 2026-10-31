"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Loader2 } from "lucide-react";
import { ChampDeFiltres, type Filtre } from "@/components/lms/champ-de-filtres";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran, useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **L'audimat** (chantier 0.80, lot 4) — la fréquentation de la plateforme :
 * les chiffres d'une période, sa courbe, puis par partie, par écran (qui se
 * déplie en pages), par rôle, par classe, par personne. Un clic sur une
 * personne la pose en filtre : c'est son parcours.
 */
type Critere = "partie" | "ecran" | "role" | "classe" | "personne";
type Raccourci = "jour" | "semaine" | "mois" | "trimestre";

interface Mesure {
  pages: number;
  visites: number;
  temps: number;
}
interface Vue {
  du: string;
  au: string;
  unite: "hour" | "day";
  vide: boolean;
  totaux?: { personnes: number; visites: number; pages: number; temps: number; avis?: number; precedent: { personnes: number; visites: number; pages: number; temps: number } };
  serie?: Array<{ quand: string; pages: number; personnes: number }>;
  appareils?: Array<{ nom: string; personnes: number }>;
  parties?: Array<Mesure & { partie: string; personnes: number }>;
  ecrans?: Array<Mesure & { ecran: string; partie: string; detail: Array<Mesure & { page: string }> }>;
  roles?: Array<Mesure & { nom: string; personnes: number }>;
  classes?: Array<Mesure & { nom: string; personnes: number }>;
  personnes?: Array<Mesure & { id: string; nom: string; role: string; classe: string | null }>;
  options: { ecrans: string[]; personnes: Array<{ id: string; nom: string }>; roles: string[]; classes: string[] };
}

const PARTIES = ["mur", "lms", "sis", "mail", "calendar", "contacts", "files", "settings", "accueil", "autre"];

/** Un jour du calendrier, décalé : l'arithmétique des dates se fait en UTC, sans fuseau. */
const decaler = (jour: string, jours: number) => new Date(Date.parse(`${jour}T00:00:00Z`) + jours * 86400000).toISOString().slice(0, 10);

function duree(secondes: number): string {
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  return `${h} h ${String(minutes % 60).padStart(2, "0")}`;
}

function ecart(courant: number, precedent: number): string | null {
  if (!precedent) return null;
  const e = Math.round(((courant - precedent) / precedent) * 100);
  return `${e > 0 ? "+" : ""}${e} %`;
}

export function Audimat() {
  const t = useTranslations("sis");
  const [aujourdhui, setAujourdhui] = useState<string | null>(null);
  // Les bornes et les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [du, setDu] = useEtatDeLEcran("du");
  const [au, setAu] = useEtatDeLEcran("au");
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [vue, setVue] = useState<Vue | null>(null);
  const [charge, setCharge] = useState(true);
  const [erreur, setErreur] = useState(false);
  const [deplies, setDeplies] = useState<Set<string>>(new Set());

  useEffect(() => {
    let vivant = true;
    setCharge(true);
    const p = new URLSearchParams();
    if (du) p.set("du", du);
    if (au) p.set("au", au);
    const personnes = new Map((vue?.options.personnes ?? []).map((x) => [x.nom, x.id]));
    for (const f of filtres) {
      if (f.critere === "partie") p.append("partie", PARTIES.find((x) => t(`audimat_partie_${x}`) === f.valeur) ?? f.valeur);
      else if (f.critere === "role") p.append("role", (vue?.options.roles ?? []).find((x) => t(`audimat_role_${x}`) === f.valeur) ?? f.valeur);
      else if (f.critere === "personne") p.append("personne", personnes.get(f.valeur) ?? f.valeur);
      else p.append(f.critere, f.valeur);
    }
    (async () => {
      try {
        const r = await apiFetch(`/api/audimat?${p}`, { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;
        if (!r.ok) throw new Error(String(r.status));
        const v = (await r.json()) as Vue;
        setVue(v);
        setErreur(false);
        // Le premier chargement dit le jour du centre : les raccourcis en partent.
        if (!aujourdhui) {
          setAujourdhui(v.au);
          setDu(v.du);
          setAu(v.au);
        }
      } catch {
        if (vivant) setErreur(true);
      } finally {
        if (vivant) setCharge(false);
      }
    })();
    return () => {
      vivant = false;
    };
    // Les options servent à traduire les filtres, pas à relancer la lecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [du, au, filtres]);

  const raccourci = (r: Raccourci) => {
    if (!aujourdhui) return;
    setAu(aujourdhui);
    setDu(decaler(aujourdhui, { jour: 0, semaine: -6, mois: -29, trimestre: -89 }[r]));
  };
  const raccourciActif = (r: Raccourci) => au === aujourdhui && du === (aujourdhui && decaler(aujourdhui, { jour: 0, semaine: -6, mois: -29, trimestre: -89 }[r]));

  const valeurs = useMemo<Filtre<Critere>[]>(() => {
    if (!vue) return [];
    return [
      ...PARTIES.map((x) => ({ critere: "partie" as const, valeur: t(`audimat_partie_${x}`) })),
      ...vue.options.ecrans.map((x) => ({ critere: "ecran" as const, valeur: x })),
      ...vue.options.roles.map((x) => ({ critere: "role" as const, valeur: t(`audimat_role_${x}`) })),
      ...vue.options.classes.map((x) => ({ critere: "classe" as const, valeur: x })),
      ...vue.options.personnes.map((x) => ({ critere: "personne" as const, valeur: x.nom })),
    ];
  }, [vue, t]);

  const poser = (critere: Critere, valeur: string) => {
    if (!filtres.some((f) => f.critere === critere && f.valeur === valeur)) setFiltres([...filtres, { critere, valeur }]);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden sm:block text-base font-semibold me-2">{t("ecran_audimat")}</h2>
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
          {(["jour", "semaine", "mois", "trimestre"] as const).map((r) => (
            <button key={r} type="button" role="tab" aria-selected={raccourciActif(r)} onClick={() => raccourci(r)} className={cn("rounded px-2.5 py-1", raccourciActif(r) ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {t(`audimat_${r}`)}
            </button>
          ))}
        </div>
        <input type="date" value={du} max={au || undefined} onChange={(e) => setDu(e.target.value)} aria-label={t("journal_du")} title={t("journal_du")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
        <input type="date" value={au} min={du || undefined} max={aujourdhui ?? undefined} onChange={(e) => setAu(e.target.value)} aria-label={t("journal_au")} title={t("journal_au")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
        {charge && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`audimat_critere_${c}`)} indication={t("audimat_filtre")} />

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t("audimat_indisponible")}
        </p>
      )}

      {!vue ? (
        !erreur && (
          <div className="flex justify-center py-16">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        )
      ) : vue.vide || !vue.totaux ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("audimat_vide")}</p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {([
              ["personnes", vue.totaux.personnes, vue.totaux.precedent.personnes, String(vue.totaux.personnes)],
              ["visites", vue.totaux.visites, vue.totaux.precedent.visites, String(vue.totaux.visites)],
              ["pages", vue.totaux.pages, vue.totaux.precedent.pages, String(vue.totaux.pages)],
              ["temps", vue.totaux.temps, vue.totaux.precedent.temps, duree(vue.totaux.temps)],
            ] as const).map(([cle, v, avant, affiche]) => (
              <div key={cle} className="rounded-md border border-border px-3 py-2">
                <dt className="text-xs text-muted-foreground">{t(`audimat_${cle}`)}</dt>
                <dd className="flex items-baseline gap-2">
                  <span className="text-xl font-semibold tabular-nums">{affiche}</span>
                  {ecart(v, avant) && (
                    <span className="text-xs tabular-nums text-muted-foreground" title={t("audimat_precedente")}>
                      {ecart(v, avant)}
                    </span>
                  )}
                </dd>
              </div>
            ))}
            {/* Les pages ouvertes depuis un avis — notification ou courrier (0.04.8). */}
            <div className="rounded-md border border-border px-3 py-2" title={t("audimat_avis_aide")}>
              <dt className="text-xs text-muted-foreground">{t("audimat_avis")}</dt>
              <dd className="text-xl font-semibold tabular-nums">{vue.totaux.avis ?? 0}</dd>
            </div>
          </dl>

          <Courbe serie={vue.serie ?? []} unite={vue.unite} libelle={(p, n) => t("audimat_tranche", { pages: p, personnes: n })} />

          <div className="grid gap-4 md:grid-cols-2">
            <Tableau
              titre={t("audimat_par_partie")}
              lignes={(vue.parties ?? []).map((x) => ({ cle: x.partie, nom: t(`audimat_partie_${x.partie}`), pages: x.pages, temps: x.temps, personnes: x.personnes }))}
              onChoisir={(l) => poser("partie", l.nom)}
              t={t}
            />
            <Tableau
              titre={t("audimat_par_role")}
              lignes={(vue.roles ?? []).map((x) => ({ cle: x.nom, nom: t(`audimat_role_${x.nom}`), pages: x.pages, temps: x.temps, personnes: x.personnes }))}
              onChoisir={(l) => poser("role", l.nom)}
              t={t}
            />
          </div>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold">{t("audimat_par_ecran")}</h3>
            <div className="rounded-md border border-border">
            <EnTete colonnes={["ecrans", "temps"]} t={t} />
            <ul className="divide-y divide-border">
              {(vue.ecrans ?? []).map((e) => {
                const ouvert = deplies.has(e.ecran);
                const max = vue.ecrans?.[0]?.pages || 1;
                return (
                  <li key={e.ecran}>
                    <div className="flex items-center gap-2 ps-1 pe-3 py-1.5 text-sm">
                      <button
                        type="button"
                        onClick={() => setDeplies((d) => { const n = new Set(d); if (n.has(e.ecran)) n.delete(e.ecran); else n.add(e.ecran); return n; })}
                        disabled={e.detail.length < 2}
                        aria-expanded={ouvert}
                        title={t("audimat_pages_de_l_ecran")}
                        className="rounded p-0.5 text-muted-foreground hover:bg-muted disabled:invisible"
                      >
                        <ChevronRight className={cn("h-4 w-4 transition-transform", ouvert && "rotate-90")} />
                      </button>
                      <button type="button" onClick={() => poser("ecran", e.ecran)} title={t("audimat_filtrer_sur")} className="min-w-0 flex-1 truncate text-start font-mono text-xs hover:underline">
                        {e.ecran}
                      </button>
                      <Barre part={e.pages / max} />
                      <span className="w-16 text-end tabular-nums">{e.pages}</span>
                      <span className="w-16 text-end tabular-nums text-muted-foreground">{duree(e.temps)}</span>
                    </div>
                    {ouvert && (
                      <ul className="pb-1 ps-8">
                        {e.detail.map((d) => (
                          <li key={d.page} className="flex items-center gap-2 ps-2 pe-3 py-0.5 text-xs text-muted-foreground">
                            <span className="min-w-0 flex-1 truncate font-mono">{d.page}</span>
                            <span className="w-16 text-end tabular-nums">{d.pages}</span>
                            <span className="w-16 text-end tabular-nums">{duree(d.temps)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <Tableau
              titre={t("audimat_par_classe")}
              lignes={(vue.classes ?? []).map((x) => ({ cle: x.nom, nom: x.nom, pages: x.pages, temps: x.temps, personnes: x.personnes }))}
              onChoisir={(l) => poser("classe", l.nom)}
              t={t}
            />
            <Tableau
              titre={t("audimat_par_appareil")}
              lignes={(vue.appareils ?? []).map((x) => ({ cle: x.nom, nom: t.has(`audimat_appareil_${x.nom}`) ? t(`audimat_appareil_${x.nom}`) : x.nom, personnes: x.personnes }))}
              t={t}
            />
          </div>

          <section className="space-y-1">
            <h3 className="text-sm font-semibold">{t("audimat_par_personne")}</h3>
            <div className="rounded-md border border-border">
            <EnTete colonnes={["temps", "ecrans"]} t={t} />
            <ul className="divide-y divide-border">
              {(vue.personnes ?? []).map((x) => {
                const max = vue.personnes?.[0]?.temps || 1;
                return (
                  <li key={x.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                    <button type="button" onClick={() => poser("personne", x.nom)} title={t("audimat_parcours")} className="min-w-0 flex-1 truncate text-start hover:underline">
                      {x.nom}
                      <span className="ms-2 text-xs text-muted-foreground">{[t(`audimat_role_${x.role}`), x.classe].filter(Boolean).join(" · ")}</span>
                    </button>
                    <Barre part={x.temps / max} />
                    <span className="w-16 text-end tabular-nums">{duree(x.temps)}</span>
                    <span className="w-16 text-end tabular-nums text-muted-foreground">{x.pages}</span>
                  </li>
                );
              })}
            </ul>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** Les colonnes d'une liste, nommées une fois : les mêmes largeurs que ses lignes. */
function EnTete({ colonnes, t }: { colonnes: Array<"personnes" | "ecrans" | "temps">; t: ReturnType<typeof useTranslations> }) {
  return (
    <div className="flex items-center gap-2 border-b border-border px-3 py-1 text-[11px] text-muted-foreground">
      <span className="flex-1" />
      <span className="hidden w-20 sm:block" />
      {colonnes.map((c) => (
        <span key={c} className={cn("w-16 text-end", c === "temps" && colonnes.length > 2 && "hidden sm:inline")}>{t(`audimat_col_${c}`)}</span>
      ))}
    </div>
  );
}

/** La part d'une ligne, en barre d'une seule teinte : la magnitude, pas l'identité. */
function Barre({ part }: { part: number }) {
  return (
    <span className="hidden h-1.5 w-20 flex-none overflow-hidden rounded-full bg-muted sm:block" aria-hidden>
      <span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.max(2, Math.round(part * 100))}%` }} />
    </span>
  );
}

function Tableau({
  titre,
  lignes,
  onChoisir,
  t,
}: {
  titre: string;
  lignes: Array<{ cle: string; nom: string; pages?: number; temps?: number; personnes: number }>;
  onChoisir?: (l: { nom: string }) => void;
  t: ReturnType<typeof useTranslations>;
}) {
  if (lignes.length === 0) return null;
  const mesure = (l: (typeof lignes)[number]) => l.pages ?? l.personnes;
  const max = Math.max(...lignes.map(mesure), 1);
  return (
    <section className="space-y-1">
      <h3 className="text-sm font-semibold">{titre}</h3>
      <div className="rounded-md border border-border">
        <EnTete colonnes={lignes[0].pages === undefined ? ["personnes"] : ["personnes", "ecrans", "temps"]} t={t} />
        <ul className="divide-y divide-border">
        {lignes.map((l) => (
          <li key={l.cle} className="flex items-center gap-2 px-3 py-1.5 text-sm">
            {onChoisir ? (
              <button type="button" onClick={() => onChoisir(l)} title={t("audimat_filtrer_sur")} className="min-w-0 flex-1 truncate text-start hover:underline">{l.nom}</button>
            ) : (
              <span className="min-w-0 flex-1 truncate">{l.nom}</span>
            )}
            <Barre part={mesure(l) / max} />
            <span className="w-16 text-end tabular-nums">{l.personnes}</span>
            {l.pages !== undefined && <span className="w-16 text-end tabular-nums text-muted-foreground">{l.pages}</span>}
            {l.temps !== undefined && <span className="hidden w-16 text-end tabular-nums text-muted-foreground sm:inline">{duree(l.temps)}</span>}
          </li>
        ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * **La fréquentation dans le temps** — des colonnes, une seule série : les
 * écrans vus par tranche. Le survol dit la tranche, les écrans, les
 * personnes. Les tranches vides comptent : elles disent les heures creuses.
 */
function Courbe({ serie, unite, libelle }: { serie: Array<{ quand: string; pages: number; personnes: number }>; unite: "hour" | "day"; libelle: (pages: number, personnes: number) => string }) {
  const [survol, setSurvol] = useState<number | null>(null);
  if (serie.length === 0) return null;
  const max = Math.max(...serie.map((s) => s.pages), 1);
  const H = 120;
  const largeur = 100 / serie.length;
  const etiquette = (quand: string) => (unite === "hour" ? `${quand.slice(11, 13)} h` : `${quand.slice(8, 10)}/${quand.slice(5, 7)}`);
  const pas = Math.ceil(serie.length / 8);
  const actif = survol !== null ? serie[survol] : null;
  return (
    <figure className="relative rounded-md border border-border px-3 pb-2 pt-3">
      <div className="mb-1 h-5 text-xs tabular-nums text-muted-foreground">
        {actif ? `${unite === "hour" ? `${actif.quand.slice(8, 10)}/${actif.quand.slice(5, 7)} ${actif.quand.slice(11, 13)} h` : etiquette(actif.quand)} — ${libelle(actif.pages, actif.personnes)}` : `${max}`}
      </div>
      <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="h-32 w-full" role="img" aria-label={serie.map((s) => `${etiquette(s.quand)} ${s.pages}`).join(", ")} onMouseLeave={() => setSurvol(null)}>
        <line x1="0" x2="100" y1={H - 0.5} y2={H - 0.5} className="stroke-border" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        {serie.map((s, i) => {
          const h = (s.pages / max) * (H - 4);
          return (
            <Fragment key={s.quand}>
              <rect x={i * largeur} y={0} width={largeur} height={H} fill="transparent" onMouseEnter={() => setSurvol(i)} onTouchStart={() => setSurvol(i)} />
              {h > 0 && (
                <rect x={i * largeur + largeur * 0.12} y={H - h} width={largeur * 0.76} height={h} rx="0.6" className={cn("pointer-events-none", survol === i ? "fill-primary" : "fill-primary/70")} />
              )}
            </Fragment>
          );
        })}
      </svg>
      <div className="relative mt-1 h-4 text-[10px] tabular-nums text-muted-foreground">
        {serie.map((s, i) =>
          i % pas === 0 ? (
            <span key={s.quand} className="absolute -translate-x-1/2" style={{ left: `${(i + 0.5) * largeur}%` }}>
              {etiquette(s.quand)}
            </span>
          ) : null
        )}
      </div>
    </figure>
  );
}
