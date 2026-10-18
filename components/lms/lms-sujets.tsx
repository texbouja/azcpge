"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, FileCode2, FileText, Globe, Loader2, Search } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { MailtoLink } from "@/components/ui/mailto-link";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { MenuDeLaCarte } from "@/components/lms/menu-de-la-carte";
import { LecturePdf } from "@/components/lms/lecture-pdf";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { lireLesEncadres } from "@/components/lms/planche-html";
import { creerSource } from "@/lib/lms/source-de-texte";
import { normaliser } from "@/lib/lms/recherche-programme";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import type { FicheDeSujet, FichierDuSujet, Sujet } from "@/lib/lms/sujets";

/**
 * **Les sujets de concours d'une matière** (chantier 0.64) — une carte par
 * sujet : concours, filière, session, épreuve ; le rédacteur des solutions ;
 * les liens, *Sur site* quand le sujet a un texte, puis ses PDF ; les
 * chapitres. *Sur site* s'ouvre à l'adresse du sujet
 * (`<accueil>/<nœud>`), dans la visionneuse ; un PDF, dans la liseuse.
 */
type Critere = "concours" | "filiere" | "session" | "chapitre";
type SujetVu = Sujet & { redacteurNom: string | null; document: string | null };
type MatiereLue = { matiere: { id: string; nom: string }; compte: string | null; sujets: SujetVu[] };

const valeursDe = (s: Sujet) => (c: Critere) =>
  c === "concours" ? [s.fiche.concours] : c === "filiere" ? (s.fiche.filiere ? [s.fiche.filiere] : []) : c === "session" ? [String(s.fiche.session)] : s.fiche.chapitres;

/** Les valeurs du filtre, une fois chacune : concours, filières, sessions (la plus récente d'abord), chapitres. Pur. */
export function valeursDesSujets(sujets: readonly Sujet[]): Filtre<Critere>[] {
  const une = (critere: Critere, tri?: (a: string, b: string) => number) => {
    const vues = [...new Set(sujets.flatMap((s) => valeursDe(s)(critere)))];
    return (tri ? vues.sort(tri) : vues).map((valeur) => ({ critere, valeur }));
  };
  const alpha = (a: string, b: string) => a.localeCompare(b, "fr");
  return [...une("concours", alpha), ...une("filiere", alpha), ...une("session", (a, b) => b.localeCompare(a)), ...une("chapitre", alpha)];
}

/** **La recherche** : chaque mot tapé, dans la fiche ; sans accents ni casse. Pur. */
export function sujetTrouve(s: Sujet & { redacteurNom?: string | null }, frappe: string): boolean {
  const mots = normaliser(frappe).split(/\s+/).filter(Boolean);
  if (!mots.length) return true;
  const f = s.fiche;
  const ou = normaliser([f.concours, f.filiere ?? "", String(f.session), f.epreuve, f.titre ?? "", s.redacteurNom ?? "", ...f.chapitres].join(" "));
  return mots.every((m) => ou.includes(m));
}

export function LmsSujets({ matiere, accueil, sujetId }: { matiere: string; accueil: string; sujetId: string | null }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const client = useAuthStore((s) => s.client);
  const [lue, setLue] = useState<MatiereLue | null>(null);
  const [erreur, setErreur] = useState(false);
  const [filtres, setFiltres] = useState<Filtre<Critere>[]>([]);
  const [frappe, setFrappe] = useState("");
  const [pdf, setPdf] = useState<FichierDuSujet | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const position = useRef(0);

  useEffect(() => {
    let vivant = true;
    setLue(null);
    setErreur(false);
    void apiFetch(`/api/lms/sujets/matieres/${encodeURIComponent(matiere)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setLue((await r.json()) as MatiereLue) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [matiere]);

  const valeurs = useMemo(() => valeursDesSujets(lue?.sujets ?? []), [lue]);
  const retenus = useMemo(() => (lue?.sujets ?? []).filter((s) => retenuPar<Critere>(valeursDe(s), filtres) && sujetTrouve(s, frappe)), [lue, filtres, frappe]);
  const filtrerSurLeChapitre = (valeur: string) =>
    setFiltres((f) => (f.some((x) => x.critere === "chapitre" && x.valeur === valeur) ? f : [...f, { critere: "chapitre", valeur }]));

  // Revenir d'un sujet ou d'un PDF : la liste là où on l'avait laissée.
  useLayoutEffect(() => {
    const d = racine.current?.closest("main");
    if (d && !sujetId && !pdf) d.scrollTop = position.current;
  }, [sujetId, pdf, lue]);
  const retenirLaPosition = () => {
    const d = racine.current?.closest("main");
    if (d) position.current = d.scrollTop;
  };

  if (erreur) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>;
  if (!lue) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;

  if (pdf && client && lue.compte) {
    const compte = lue.compte;
    return (
      <LecturePdf
        key={pdf.noeud}
        titre={pdf.nom.replace(/\.pdf$/i, "")}
        cle={`sujet:${pdf.noeud}`}
        charger={() => client.fetchBlob(pdf.blobId, pdf.nom, pdf.type || "application/pdf", compte)}
        telecharger={async () => void (await client.downloadBlob(pdf.blobId, pdf.nom, pdf.type || "application/pdf", compte))}
        onRetour={() => setPdf(null)}
      />
    );
  }
  if (sujetId) {
    const sujet = lue.sujets.find((s) => s.surSite === sujetId);
    return sujet ? (
      <SujetSurSite sujet={sujet} onRetour={() => router.push(accueil as never)} onPdf={setPdf} />
    ) : (
      <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("introuvable")}</p>
    );
  }

  return (
    <div ref={racine} className="mx-auto max-w-3xl px-4 py-4">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-lg font-semibold">{lue.matiere.nom}</h2>
        <span className="ms-auto text-xs text-muted-foreground">{t("sujets_n", { n: retenus.length })}</span>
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
        <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`sujets_critere_${c}`)} indication={t("sujets_filtre")} />
      </div>
      {retenus.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-3">
          {retenus.map((s) => (
            <li key={s.fiche.id}>
              <CarteDeSujet
                sujet={s}
                onSurSite={() => {
                  retenirLaPosition();
                  router.push(`${accueil}/${s.surSite}` as never);
                }}
                onPdf={(f) => {
                  retenirLaPosition();
                  setPdf(f);
                }}
                onChapitre={filtrerSurLeChapitre}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Concours · filière · session : la ligne de la fiche. */
function Fiche({ fiche }: { fiche: FicheDeSujet }) {
  return (
    <span className="text-xs text-muted-foreground">
      {[fiche.concours, fiche.filiere, String(fiche.session)].filter(Boolean).join(" · ")}
    </span>
  );
}

function Redacteur({ sujet }: { sujet: SujetVu }) {
  const t = useTranslations("lms");
  if (!sujet.fiche.redacteur) return null;
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{t("sujets_redacteur")} </span>
      <MailtoLink to={sujet.fiche.redacteur} className="text-primary hover:underline" title={sujet.fiche.redacteur}>
        {sujet.redacteurNom ?? sujet.fiche.redacteur}
      </MailtoLink>
    </p>
  );
}

const lien = "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted";

function Liens({ sujet, onSurSite, onPdf }: { sujet: SujetVu; onSurSite?: () => void; onPdf: (f: FichierDuSujet) => void }) {
  const t = useTranslations("lms");
  if (!(sujet.surSite && onSurSite) && !sujet.fichiers.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {sujet.surSite && onSurSite && (
        <button type="button" onClick={onSurSite} className={lien}>
          <Globe className="h-4 w-4 text-primary" />
          {t("sujets_sur_site")}
        </button>
      )}
      {sujet.fichiers.map((f) => (
        <button key={f.noeud} type="button" onClick={() => onPdf(f)} className={lien}>
          <FileText className="h-4 w-4 text-muted-foreground" />
          {f.nom.replace(/\.pdf$/i, "")}
        </button>
      ))}
    </div>
  );
}

function CarteDeSujet({ sujet, onSurSite, onPdf, onChapitre }: { sujet: SujetVu; onSurSite: () => void; onPdf: (f: FichierDuSujet) => void; onChapitre: (c: string) => void }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const { fiche, document } = sujet;
  return (
    <article className="space-y-2 rounded-lg border border-border bg-background px-4 py-3">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Fiche fiche={fiche} />
          <h3 className="font-semibold leading-snug">{fiche.epreuve}</h3>
          {fiche.titre && <p className="text-sm italic text-muted-foreground">{fiche.titre}</p>}
        </div>
        {document && (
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
        )}
      </header>
      <Redacteur sujet={sujet} />
      <Liens sujet={sujet} onSurSite={onSurSite} onPdf={onPdf} />
      {fiche.chapitres.length > 0 && (
        <ul className="flex flex-wrap gap-1 pt-1">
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

/** **Sur site** : le texte du sujet, dans la visionneuse — son sommaire, ses solutions repliées. */
function SujetSurSite({ sujet, onRetour, onPdf }: { sujet: SujetVu; onRetour: () => void; onPdf: (f: FichierDuSujet) => void }) {
  const t = useTranslations("lms");
  const [texte, setTexte] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [encadres, setEncadres] = useState<TypeDEncadre[] | undefined>(undefined);
  const noeud = sujet.surSite;

  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/lms/sujets/textes/${encodeURIComponent(noeud ?? "")}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setTexte(((await r.json()) as { texte: string }).texte) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    void lireLesEncadres().then((e) => vivant && setEncadres(e));
    return () => {
      vivant = false;
    };
  }, [noeud]);
  const source = useMemo(() => (texte === null ? null : creerSource(texte)), [texte]);
  const { fiche } = sujet;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        <button type="button" onClick={onRetour} title={t("sujets_retour")} aria-label={t("sujets_retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>
      {erreur ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown
          source={source}
          encadres={encadres}
          lecture
          className="mx-4 mb-4 min-h-0 flex-1 rounded-md border border-border"
          avant={
            <header className="mb-5 space-y-2 border-b border-border pb-3">
              <Fiche fiche={fiche} />
              <h1 className="text-2xl font-semibold leading-tight break-words">{fiche.epreuve}</h1>
              {fiche.titre && <p className="italic text-muted-foreground">{fiche.titre}</p>}
              <Redacteur sujet={sujet} />
              <Liens sujet={sujet} onPdf={onPdf} />
            </header>
          }
        />
      )}
    </div>
  );
}
