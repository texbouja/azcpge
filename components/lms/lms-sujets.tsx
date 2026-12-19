"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, Check, Copy, Download, FileCode2, Globe, Loader2, Search, Eye } from "lucide-react";
import { IconePdf } from "@/components/icons";
import { apiFetch } from "@/lib/browser-navigation";
import { cn } from "@/lib/utils";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { toast } from "@/stores/toast-store";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { MenuDeLaCarte } from "@/components/lms/menu-de-la-carte";
import { LecturePdf } from "@/components/lms/lecture-pdf";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { lireLesEncadres } from "@/components/lms/planche-html";
import { creerSource } from "@/lib/lms/source-de-texte";
import { normaliser } from "@/lib/lms/recherche-programme";
import type { TypeDEncadre } from "@/lib/lms/encadres";
import type { FicheDeSujet, FichierDuSujet, Sujet } from "@/lib/lms/sujets";
import { useEtatDeLEcran, useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne, enLigneAvecFormules } from "@/components/lms/texte-en-ligne";
import { TexteMarkdown } from "@/components/lms/texte-markdown";

export { enLigneAvecFormules };
import { PropositionsDeSujets } from "@/components/lms/propositions-de-sujets";

/**
 * **Les sujets de concours d'une matière** (chantier 0.64) — une carte par
 * sujet : concours, filière, session, épreuve ; le rédacteur des solutions ;
 * les liens, *Sur site* quand le sujet a un texte, puis ses PDF ; les
 * chapitres. *Sur site* s'ouvre à l'adresse du sujet
 * (`<accueil>/<nœud>`), dans la visionneuse ; un PDF, dans la liseuse.
 *
 * **Un onglet par concours** (Sadik, 31 oct.) : la liste serait trop longue
 * d'un seul tenant. Le filtre garde les onglets ; chacun ne montre que ses
 * sujets retenus, et en dit le nombre.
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
  const ou = normaliser([f.concours, f.filiere ?? "", String(f.session), f.epreuve, f.titre ?? "", f.resume ?? "", s.redacteurNom ?? "", ...f.chapitres].join(" "));
  return mots.every((m) => ou.includes(m));
}

export function LmsSujets({ matiere, accueil, sujetId }: { matiere: string; accueil: string; sujetId: string | null }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const client = useAuthStore((s) => s.client);
  const [lue, setLue] = useState<MatiereLue | null>(null);
  const [erreur, setErreur] = useState<"indisponible" | "introuvable" | null>(null);
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [frappe, setFrappe] = useState("");
  const [pdf, setPdf] = useState<FichierDuSujet | null>(null);
  const racine = useRef<HTMLDivElement>(null);
  const position = useRef(0);

  useEffect(() => {
    let vivant = true;
    setLue(null);
    setErreur(null);
    void apiFetch(`/api/lms/sujets/matieres/${encodeURIComponent(matiere)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setLue((await r.json()) as MatiereLue) : setErreur(r.status === 404 ? "introuvable" : "indisponible")))
      .catch(() => vivant && setErreur("indisponible"));
    return () => {
      vivant = false;
    };
  }, [matiere]);

  const valeurs = useMemo(() => valeursDesSujets(lue?.sujets ?? []), [lue]);
  const retenus = useMemo(() => (lue?.sujets ?? []).filter((s) => retenuPar<Critere>(valeursDe(s), filtres) && sujetTrouve(s, frappe)), [lue, filtres, frappe]);
  // Les onglets : tous les concours de la matière, quel que soit le filtre ; l'onglet choisi vit dans l'adresse.
  const concours = useMemo(() => [...new Set((lue?.sujets ?? []).map((s) => s.fiche.concours))].sort((a, b) => a.localeCompare(b, "fr")), [lue]);
  const [ongletLu, setOnglet] = useEtatDeLEcran("concours");
  const onglet = concours.includes(ongletLu) ? ongletLu : (concours[0] ?? "");
  const parConcours = useMemo(() => {
    const n = new Map<string, number>();
    for (const s of retenus) n.set(s.fiche.concours, (n.get(s.fiche.concours) ?? 0) + 1);
    return n;
  }, [retenus]);
  const montres = concours.length > 1 ? retenus.filter((s) => s.fiche.concours === onglet) : retenus;
  const filtrerSurLeChapitre = (valeur: string) => {
    if (!filtres.some((x) => x.critere === "chapitre" && x.valeur === valeur)) setFiltres([...filtres, { critere: "chapitre", valeur }]);
  };

  // Revenir d'un sujet ou d'un PDF : la liste là où on l'avait laissée.
  useLayoutEffect(() => {
    const d = racine.current?.closest("main");
    if (d && !sujetId && !pdf) d.scrollTop = position.current;
  }, [sujetId, pdf, lue]);
  const retenirLaPosition = () => {
    const d = racine.current?.closest("main");
    if (d) position.current = d.scrollTop;
  };

  if (erreur) return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t(erreur)}</p>;
  if (!lue) return <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />;

  const telecharger = (f: FichierDuSujet) => {
    if (client && lue?.compte) void client.downloadBlob(f.blobId, f.nom, f.type || "application/pdf", lue.compte);
  };

  if (pdf && client && lue.compte) {
    const compte = lue.compte;
    return (
      <LecturePdf
        key={pdf.noeud}
        // Le titre du sujet, non le nom du fichier (« Tablette ») : ce qu'on lit, et de quel concours.
        titre={(() => {
          const s = lue.sujets.find((x) => x.fichiers.some((f) => f.noeud === pdf.noeud));
          return s ? titreDuSujet(s.fiche) : pdf.nom.replace(/\.pdf$/i, "");
        })()}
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
      <SujetSurSite sujet={sujet} onRetour={() => router.push(accueil as never)} onPdf={setPdf} onTelecharger={telecharger} />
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
      {/* Proposer un sujet, suivre les siens ; les valider, pour sisadmin@ (0.64.1). */}
      <PropositionsDeSujets matiere={lue.matiere.nom} chapitresConnus={valeurs.filter((v) => v.critere === "chapitre").map((v) => v.valeur)} />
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
      {concours.length > 1 && (
        <div role="tablist" aria-label={t("sujets_critere_concours")} className="-mx-1 mb-3 flex gap-1 overflow-x-auto border-b border-border px-1">
          {concours.map((c) => {
            const n = parConcours.get(c) ?? 0;
            return (
              <button
                key={c}
                type="button"
                role="tab"
                aria-selected={c === onglet}
                onClick={() => setOnglet(c)}
                className={cn(
                  "-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm",
                  c === onglet ? "border-primary font-medium text-primary" : "border-transparent text-muted-foreground hover:text-foreground",
                  n === 0 && c !== onglet && "opacity-50"
                )}
              >
                {c}
                <span className="tabular-nums text-xs text-muted-foreground">{n}</span>
              </button>
            );
          })}
        </div>
      )}
      {montres.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-3">
          {montres.map((s) => (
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
                onTelecharger={telecharger}
                onChapitre={filtrerSurLeChapitre}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** **Le titre d'un sujet** : concours · filière · session · épreuve. Pur. */
export const titreDuSujet = (f: FicheDeSujet) => [f.concours, f.filiere, String(f.session), f.epreuve].filter(Boolean).join(" · ");

/** Le titre long du sujet, ses formules rendues. */
function SousTitre({ titre, className }: { titre: string; className?: string }) {
  return <TexteEnLigne as="p" texte={titre} className={className} />;
}

/** Le rédacteur des solutions : un clic copie son adresse du centre, comme la fiche d'*Inscription*. */
function Redacteur({ sujet }: { sujet: SujetVu }) {
  const t = useTranslations("lms");
  const [copie, setCopie] = useState(false);
  const adresse = sujet.fiche.redacteur;
  if (!adresse) return null;
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(adresse);
      setCopie(true);
      toast.success(t("sujets_adresse_copiee"));
      setTimeout(() => setCopie(false), 2000);
    } catch {
      toast.error(t("sujets_copie_impossible"));
    }
  };
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm">
      <span className="text-muted-foreground">{t("sujets_redacteur")}</span>
      <button type="button" onClick={() => void copier()} title={`${adresse} — ${t("sujets_copier_adresse")}`} className="inline-flex items-center gap-1 rounded px-1 font-medium hover:bg-muted">
        {sujet.redacteurNom ?? adresse}
        {copie ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5 text-muted-foreground" />}
      </button>
    </p>
  );
}

const lien = "inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-sm hover:bg-muted";

function Liens({ sujet, onSurSite, onPdf, onTelecharger }: { sujet: SujetVu; onSurSite?: () => void; onPdf: (f: FichierDuSujet) => void; onTelecharger: (f: FichierDuSujet) => void }) {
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
        <PastilleDePdf key={f.noeud} fichier={f} onPdf={onPdf} onTelecharger={onTelecharger} />
      ))}
    </div>
  );
}

/** **Un PDF en pastille** : son nom ouvre la liseuse, puis *Lire* et *Télécharger* — les sujets, les programmes marocains. */
export function PastilleDePdf({ fichier: f, onPdf, onTelecharger }: { fichier: FichierDuSujet; onPdf: (f: FichierDuSujet) => void; onTelecharger: (f: FichierDuSujet) => void }) {
  const t = useTranslations("lms");
  return (
    <span className="inline-flex items-stretch overflow-hidden rounded-md border border-border text-sm">
      <button type="button" onClick={() => onPdf(f)} className="inline-flex items-center gap-1.5 px-2.5 py-1 hover:bg-muted">
        <IconePdf className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
        {f.nom.replace(/\.pdf$/i, "")}
      </button>
      <button type="button" onClick={() => onPdf(f)} title={t("mur_piece_lire")} aria-label={t("mur_piece_lire")} className="border-s border-border px-1.5 hover:bg-muted">
        <Eye className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
      <button type="button" onClick={() => onTelecharger(f)} title={t("telecharger")} aria-label={t("telecharger")} className="border-s border-border px-1.5 hover:bg-muted">
        <Download className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
    </span>
  );
}

function CarteDeSujet({ sujet, onSurSite, onPdf, onTelecharger, onChapitre }: { sujet: SujetVu; onSurSite: () => void; onPdf: (f: FichierDuSujet) => void; onTelecharger: (f: FichierDuSujet) => void; onChapitre: (c: string) => void }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const { fiche, document } = sujet;
  return (
    <article className="space-y-2 rounded-lg border border-border bg-background px-4 py-3">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{titreDuSujet(fiche)}</h3>
          {fiche.titre && <SousTitre titre={fiche.titre} className="text-sm italic text-muted-foreground" />}
          {fiche.resume && <TexteMarkdown texte={fiche.resume} className="mt-1 text-sm" />}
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
      <Liens sujet={sujet} onSurSite={onSurSite} onPdf={onPdf} onTelecharger={onTelecharger} />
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
function SujetSurSite({ sujet, onRetour, onPdf, onTelecharger }: { sujet: SujetVu; onRetour: () => void; onPdf: (f: FichierDuSujet) => void; onTelecharger: (f: FichierDuSujet) => void }) {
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
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold" title={titreDuSujet(fiche)}>{titreDuSujet(fiche)}</h2>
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
              <h1 className="text-2xl font-semibold leading-tight break-words">{titreDuSujet(fiche)}</h1>
              {fiche.titre && <SousTitre titre={fiche.titre} className="italic text-muted-foreground" />}
              {fiche.resume && <TexteMarkdown texte={fiche.resume} className="text-sm" />}
              <Redacteur sujet={sujet} />
              <Liens sujet={sujet} onPdf={onPdf} onTelecharger={onTelecharger} />
            </header>
          }
        />
      )}
    </div>
  );
}
