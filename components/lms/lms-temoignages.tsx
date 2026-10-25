"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, FileCode2, Loader2, Search } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { numeroterLesEncadres, rendreMarkdown } from "@/lib/lms/rendu-markdown";
import { usePreambule } from "@/hooks/use-preambule";
import { ENCADRES_INTEGRES, type TypeDEncadre } from "@/lib/lms/encadres";
import { lireLesEncadres } from "@/components/lms/planche-html";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { MenuDeLaCarte } from "@/components/lms/menu-de-la-carte";
import { normaliser } from "@/lib/lms/recherche-programme";
import { nomsInclus } from "@/lib/sis/inclusions";
import { imageBlobUrl } from "@/lib/file-preview";
import { useAuthStore } from "@/stores/auth-store";
import type { Planche, RecueilDUneMatiere } from "@/lib/lms/temoignages";
import "katex/dist/katex.min.css";
import "@/components/lms/editeur/editeur.css";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Les témoignages d'une matière** (chantiers 0.39, 0.60) — la section
 * *Témoignages* a une entrée par matière. Son écran s'ouvre sur *Entrer*,
 * puis une section par année : l'avant-propos de son recueil et ses
 * contributeurs. *Entrer* mène aux planches de toutes les années
 * (`<accueil>/planches`) : une carte par planche, l'énoncé visible, les
 * témoignages repliés, les chapitres en bas.
 *
 * Une carte ne rend son texte (formules, encadrés) qu'en approchant de
 * l'écran : quarante énoncés rendus d'un coup ralentiraient la page, surtout
 * au téléphone.
 */
/** Les critères du filtre (0.39, lot 4 ; l'année, 0.60) : l'année, le concours, l'épreuve, le chapitre. */
type Critere = "annee" | "concours" | "epreuve" | "chapitre";
const valeursDe = (p: Planche) => (c: Critere) =>
  c === "annee" ? [p.fiche.annee] : c === "concours" ? [p.fiche.concours] : c === "epreuve" ? [p.fiche.epreuve] : p.fiche.chapitres;

/** Les valeurs possibles, une fois chacune : années, concours, épreuves, puis chapitres par ordre alphabétique. Pur. */
export function valeursDuFiltre(planches: readonly Planche[]): Filtre<Critere>[] {
  const une = (critere: Critere, tri?: (a: string, b: string) => number) => {
    const vues = [...new Set(planches.flatMap((p) => valeursDe(p)(critere)))];
    return (tri ? vues.sort(tri) : vues).map((valeur) => ({ critere, valeur }));
  };
  return [...une("annee"), ...une("concours"), ...une("epreuve"), ...une("chapitre", (a, b) => a.localeCompare(b, "fr"))];
}

/** **La recherche** : chaque mot tapé, dans l'énoncé, les témoignages, l'épreuve ou les chapitres ; sans accents ni casse. Pur. */
export function trouveeParLaRecherche(p: Planche, frappe: string): boolean {
  const mots = normaliser(frappe).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const ou = normaliser([p.fiche.epreuve, p.fiche.precision ?? "", ...p.fiche.chapitres, p.texte].join(" "));
  return mots.every((m) => ou.includes(m));
}

/** Le recueil tel que l'écran le reçoit : les documents de Files, par `<année>/<fichier>`, à qui ouvre les *Éditeurs* (0.61). */
type Figure = { nom: string; blobId: string; type: string };
type RecueilLu = RecueilDUneMatiere & { documents?: Record<string, string>; images?: Record<string, Figure[]>; compte?: string | null };

/** Les figures déjà lues, par version : une adresse d'objet par blob, pour toute la page. */
const figuresLues = new Map<string, Promise<string>>();

export function LmsTemoignages({ matiere, accueil, entre }: { matiere: string; accueil: string; entre: boolean }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const [recueil, setRecueil] = useState<RecueilLu | null>(null);
  const [erreur, setErreur] = useState(false);
  const [encadres, setEncadres] = useState<readonly TypeDEncadre[]>(ENCADRES_INTEGRES);
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [frappe, setFrappe] = useState("");
  const racine = useRef<HTMLDivElement>(null);
  const valeurs = useMemo(() => valeursDuFiltre(recueil?.planches ?? []), [recueil]);
  const retenues = useMemo(
    () => (recueil?.planches ?? []).filter((p) => retenuPar<Critere>(valeursDe(p), filtres) && trouveeParLaRecherche(p, frappe)),
    [recueil, filtres, frappe]
  );
  const filtrerSurLeChapitre = (valeur: string) => {
    if (!filtres.some((x) => x.critere === "chapitre" && x.valeur === valeur)) setFiltres([...filtres, { critere: "chapitre", valeur }]);
  };

  useEffect(() => {
    let vivant = true;
    setRecueil(null);
    setErreur(false);
    void apiFetch(`/api/lms/temoignages/matieres/${encodeURIComponent(matiere)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setRecueil((await r.json()) as RecueilLu) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [matiere]);
  useEffect(() => {
    void lireLesEncadres().then(setEncadres);
  }, []);
  // Entrer, ou revenir : la page repart de son haut.
  useLayoutEffect(() => {
    const d = racine.current?.closest("main");
    if (d) d.scrollTop = 0;
  }, [entre]);

  if (erreur) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!recueil) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;

  const plusieursAnnees = recueil.annees.length > 1;
  return (
    <div ref={racine} className="mx-auto max-w-3xl px-4 py-4">
      {entre ? (
        <>
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => router.push(accueil as never)} title={t("temoignages_avant_propos")} aria-label={t("temoignages_avant_propos")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">{recueil.matiere.nom}</h2>
            <span className="ms-auto text-xs text-muted-foreground">{t("temoignages_planches", { n: retenues.length })}</span>
          </div>
          <div className="mb-3 space-y-2">
            <div className="relative">
              <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={frappe}
                onChange={(e) => setFrappe(e.target.value)}
                placeholder={t("rechercher")}
                className="w-full rounded-md border border-border bg-background py-2 pe-3 ps-9 text-sm"
              />
            </div>
            <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`temoignages_critere_${c}`)} indication={t("temoignages_filtre")} />
          </div>
          {retenues.length === 0 ? (
            <p className="text-sm text-muted-foreground">—</p>
          ) : (
            <ul className="space-y-3">
              {retenues.map((p) => (
                <li key={`${p.fiche.annee}/${p.fiche.id}`}>
                  <CarteDePlanche
                    planche={p}
                    document={recueil.documents?.[`${p.fiche.annee}/${p.fiche.id}`] ?? null}
                    figures={recueil.images?.[p.fiche.annee] ?? []}
                    compte={recueil.compte ?? null}
                    montrerLaSession={plusieursAnnees}
                    encadres={encadres}
                    onChapitre={filtrerSurLeChapitre}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <AvantProposDuRecueil recueil={recueil} encadres={encadres} onEntrer={() => router.push(`${accueil}/planches` as never)} />
      )}
    </div>
  );
}

function AvantProposDuRecueil({ recueil, encadres, onEntrer }: { recueil: RecueilDUneMatiere; encadres: readonly TypeDEncadre[]; onEntrer: () => void }) {
  const t = useTranslations("lms");
  return (
    <div className="mx-auto max-w-[72ch]">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-semibold leading-snug">{recueil.matiere.nom}</h2>
        <button type="button" onClick={onEntrer} className="ms-auto rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          {t("temoignages_entrer")}
        </button>
      </div>
      {recueil.annees.map((a) => (
        <AvantProposDUneAnnee key={a.annee} annee={a} encadres={encadres} />
      ))}
    </div>
  );
}

/** La longueur d'un avant-propos avant *Continuer* : quelques paragraphes. */
const AMORCE = 600;

/** **Le début d'un avant-propos** : ses paragraphes entiers, jusqu'à `seuil` caractères ; nul s'il est assez court. Pur. */
export function amorceDe(texte: string, seuil = AMORCE): string | null {
  const paragraphes = texte.split(/\n\s*\n/);
  let n = 0;
  let longueur = 0;
  while (n < paragraphes.length && longueur < seuil) longueur += paragraphes[n++].length;
  return n < paragraphes.length ? paragraphes.slice(0, n).join("\n\n") : null;
}

function AvantProposDUneAnnee({ annee, encadres }: { annee: RecueilDUneMatiere["annees"][number]; encadres: readonly TypeDEncadre[] }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const ap = annee.avantPropos;
  const [entier, setEntier] = useState(false);
  const amorce = useMemo(() => (ap ? amorceDe(ap.texte) : null), [ap]);
  const montre = ap ? (entier || amorce === null ? ap.texte : amorce) : "";
  const macros = usePreambule();
  const html = useMemo(() => (montre ? rendreMarkdown(montre, { encadres, macros }) : ""), [montre, encadres, macros]);
  return (
    <section className="mt-6 border-t border-border pt-4">
      <h3 className="text-lg font-semibold leading-snug">{ap?.titre ?? annee.annee}</h3>
      {ap && <div className="md-rendu mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
      {ap && amorce !== null && !entier && (
        <button type="button" onClick={() => setEntier(true)} className="mt-2 text-sm font-medium text-primary hover:underline">
          {t("temoignages_continuer")}
        </button>
      )}
      {ap && ap.contributeurs.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-semibold">{t("temoignages_contributeurs")}</h4>
          {ap.auteurs.length > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">{t("temoignages_auteur", { nom: new Intl.ListFormat(locale, { type: "conjunction" }).format(ap.auteurs) })}</p>
          )}
          <ul className="mt-2 grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
            {ap.contributeurs.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Le texte d'une carte, rendu une fois qu'elle approche de l'écran. */
function CarteDePlanche({
  planche,
  document,
  figures,
  compte,
  montrerLaSession,
  encadres,
  onChapitre,
}: {
  planche: Planche;
  /** Le fichier de Files (0.61) : l'éditeur l'ouvre, en écriture pour qui peut le corriger. */
  document: string | null;
  /** Les images du dossier de son année (0.64) : celles que son texte inclut se rendent. */
  figures: readonly Figure[];
  compte: string | null;
  montrerLaSession: boolean;
  encadres: readonly TypeDEncadre[];
  onChapitre: (chapitre: string) => void;
}) {
  const t = useTranslations("lms");
  const router = useRouter();
  const { fiche } = planche;
  const ici = useRef<HTMLElement>(null);
  const corps = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ici.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") return setVisible(true);
    const o = new IntersectionObserver((vus) => vus.some((v) => v.isIntersecting) && setVisible(true), { rootMargin: "800px 0px" });
    o.observe(el);
    return () => o.disconnect();
  }, [visible]);
  // Les figures que le texte inclut (`![[nom]]`), lues une fois la carte proche de l'écran.
  const client = useAuthStore((s) => s.client);
  const [images, setImages] = useState<ReadonlyMap<string, string>>(new Map());
  useEffect(() => {
    if (!visible || !client || !compte || !figures.length) return;
    const voulues = nomsInclus(planche.texte, new Set(figures.map((f) => f.nom)));
    if (!voulues.length) return;
    let vivant = true;
    void Promise.all(
      figures
        .filter((f) => voulues.includes(f.nom))
        .map(async (f) => {
          let url = figuresLues.get(f.blobId);
          if (!url) {
            // Une SVG en data: (imageBlobUrl) : ouverte seule, son origine est opaque, ses scripts n'atteignent rien.
            url = client.fetchBlob(f.blobId, f.nom, f.type, compte).then((b) => imageBlobUrl(b, f.type));
            figuresLues.set(f.blobId, url);
            url.catch(() => figuresLues.delete(f.blobId));
          }
          return [f.nom, await url] as const;
        })
    )
      .then((paires) => vivant && setImages(new Map(paires)))
      .catch(() => undefined);
    return () => {
      vivant = false;
    };
  }, [visible, client, compte, figures, planche.texte]);
  const macros = usePreambule();
  const html = useMemo(() => (visible ? rendreMarkdown(planche.texte, { encadres, images, macros }) : ""), [visible, planche.texte, encadres, images, macros]);
  useLayoutEffect(() => {
    if (corps.current && html) numeroterLesEncadres(corps.current, encadres);
  }, [html, encadres]);

  // La session se montre quand plusieurs années se mêlent, ou quand le recueil reprend une épreuve plus ancienne.
  const session = montrerLaSession || String(fiche.session) !== fiche.annee;
  return (
    <article ref={ici} className="rounded-lg border border-border bg-background px-4 py-3">
      <header className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 className="font-semibold">
          {fiche.epreuve} {fiche.numero > 0 && <span className="text-muted-foreground">· {fiche.numero}</span>}
        </h3>
        {fiche.precision && <span className="text-xs text-muted-foreground">{fiche.precision}</span>}
        {session && <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">{t("temoignages_session", { annee: fiche.session })}</span>}
        {document && (
          <span className="ms-auto self-center">
            <MenuDeLaCarte
              entrees={[
                {
                  cle: "editeur",
                  icone: <FileCode2 className="h-4 w-4" />,
                  libelle: t("programmes_voir_dans_l_editeur"),
                  geste: () => router.push(`/lms/editeurs/markdown?doc=${encodeURIComponent(document)}` as never),
                },
              ]}
            />
          </span>
        )}
      </header>
      {visible ? (
        <div ref={corps} className="md-rendu" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        // Une hauteur d'attente proche de la vraie : le défilement ne saute pas quand la carte se rend.
        <div aria-hidden className={cn("rounded bg-muted/40")} style={{ height: Math.min(600, 80 + planche.texte.length / 6) }} />
      )}
      {fiche.chapitres.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1">
          {fiche.chapitres.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => onChapitre(c)}
                title={t("temoignages_filtrer_chapitre")}
                className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
