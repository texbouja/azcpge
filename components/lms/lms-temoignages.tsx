"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { numeroterLesEncadres, rendreMarkdown } from "@/lib/lms/rendu-markdown";
import { ENCADRES_INTEGRES, type TypeDEncadre } from "@/lib/lms/encadres";
import { lireLesEncadres } from "@/components/lms/planche-html";
import type { Planche, Recueil } from "@/lib/lms/temoignages";
import "katex/dist/katex.min.css";
import "@/components/lms/editeur/editeur.css";

/**
 * **Les témoignages d'une année** (chantier 0.39) — la section *Témoignages*
 * du LMS a une entrée par année. Son écran s'ouvre sur l'avant-propos du
 * recueil et ses contributeurs ; *Entrer* mène aux planches
 * (`/lms/temoignages/<année>/planches`) : une carte par planche, l'énoncé
 * visible, les témoignages repliés.
 *
 * Une carte ne rend son texte (formules, encadrés) qu'en approchant de
 * l'écran : quarante énoncés rendus d'un coup ralentiraient la page, surtout
 * au téléphone.
 */
export const HREF_TEMOIGNAGES = "/lms/temoignages";

export function LmsTemoignages({ annee, entre }: { annee: string; entre: boolean }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const [recueil, setRecueil] = useState<Recueil | null>(null);
  const [erreur, setErreur] = useState(false);
  const [encadres, setEncadres] = useState<readonly TypeDEncadre[]>(ENCADRES_INTEGRES);
  const racine = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vivant = true;
    setRecueil(null);
    setErreur(false);
    void apiFetch(`/api/lms/temoignages/${encodeURIComponent(annee)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setRecueil((await r.json()) as Recueil) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [annee]);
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

  const accueil = `${HREF_TEMOIGNAGES}/${annee}`;
  return (
    <div ref={racine} className="mx-auto max-w-3xl px-4 py-4">
      {entre ? (
        <>
          <div className="mb-3 flex items-center gap-2">
            <button type="button" onClick={() => router.push(accueil as never)} title={t("temoignages_avant_propos")} aria-label={t("temoignages_avant_propos")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h2 className="text-lg font-semibold">{recueil.avantPropos?.titre ?? annee}</h2>
            <span className="ms-auto text-xs text-muted-foreground">{t("temoignages_planches", { n: recueil.planches.length })}</span>
          </div>
          <ul className="space-y-3">
            {recueil.planches.map((p) => (
              <li key={p.fiche.id}>
                <CarteDePlanche planche={p} annee={annee} encadres={encadres} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <AvantProposDuRecueil recueil={recueil} encadres={encadres} onEntrer={() => router.push(`${accueil}/planches` as never)} />
      )}
    </div>
  );
}

function AvantProposDuRecueil({ recueil, encadres, onEntrer }: { recueil: Recueil; encadres: readonly TypeDEncadre[]; onEntrer: () => void }) {
  const t = useTranslations("lms");
  const ap = recueil.avantPropos;
  const html = useMemo(() => (ap ? rendreMarkdown(ap.texte, { encadres }) : ""), [ap, encadres]);
  return (
    <article className="mx-auto max-w-[72ch]">
      <h2 className="text-xl font-semibold leading-snug">{ap?.titre ?? recueil.annee}</h2>
      {ap && <div className="md-rendu mt-4" dangerouslySetInnerHTML={{ __html: html }} />}
      {ap && ap.contributeurs.length > 0 && (
        <section className="mt-6 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">{t("temoignages_contributeurs")}</h3>
          {ap.auteur && <p className="mt-1 text-sm text-muted-foreground">{t("temoignages_auteur", { nom: ap.auteur })}</p>}
          <ul className="mt-2 grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
            {ap.contributeurs.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
      )}
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={onEntrer} className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          {t("temoignages_entrer")}
        </button>
      </div>
    </article>
  );
}

/** Le texte d'une carte, rendu une fois qu'elle approche de l'écran. */
function CarteDePlanche({ planche, annee, encadres }: { planche: Planche; annee: string; encadres: readonly TypeDEncadre[] }) {
  const t = useTranslations("lms");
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
  const html = useMemo(() => (visible ? rendreMarkdown(planche.texte, { encadres }) : ""), [visible, planche.texte, encadres]);
  useLayoutEffect(() => {
    if (corps.current && html) numeroterLesEncadres(corps.current, encadres);
  }, [html, encadres]);

  const autreSession = String(fiche.session) !== annee;
  return (
    <article ref={ici} className="rounded-lg border border-border bg-background px-4 py-3">
      <header className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 className="font-semibold">
          {fiche.epreuve} {fiche.numero > 0 && <span className="text-muted-foreground">· {fiche.numero}</span>}
        </h3>
        {fiche.precision && <span className="text-xs text-muted-foreground">{fiche.precision}</span>}
        {autreSession && <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">{t("temoignages_session", { annee: fiche.session })}</span>}
      </header>
      {fiche.chapitres.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-1">
          {fiche.chapitres.map((c) => (
            <li key={c} className="rounded-full border border-border px-2 py-0.5 text-xs text-muted-foreground">
              {c}
            </li>
          ))}
        </ul>
      )}
      {visible ? (
        <div ref={corps} className="md-rendu" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        // Une hauteur d'attente proche de la vraie : le défilement ne saute pas quand la carte se rend.
        <div aria-hidden className={cn("rounded bg-muted/40")} style={{ height: Math.min(600, 80 + planche.texte.length / 6) }} />
      )}
    </article>
  );
}
