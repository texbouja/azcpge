"use client";

import { proposerDAnnuler } from "@/lib/annulable";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, ArrowUpRight, Loader2, MessageSquare, Pencil, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { creerSource } from "@/lib/lms/source-de-texte";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { PlancheHtml } from "@/components/lms/planche-html";
import { adresseDuFichier, imagesDuMur, liensDuMur, ListeDesPieces } from "@/components/lms/pieces-du-mur";
import { HREF_MUR_ANNONCES } from "@/lib/mur/adresses";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import type { AnnonceVue } from "@/components/lms/types";
import { LmsNouvelleAnnonce } from "@/components/lms/lms-nouvelle-annonce";
import { MenuDeLaCarte, type EntreeDuMenu } from "@/components/lms/menu-de-la-carte";
import { ChampDeFiltres, type Filtre } from "@/components/lms/champ-de-filtres";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";

type Critere = "matiere" | "classe" | "auteur";

/**
 * **Les annonces** (chantier 0.34, lot 2 ; le *Flux* jusqu'à 0.34.1) — ce que
 * qui lit peut lire, la plus récente en tête. Une carte : qui, quand, à qui,
 * le titre, le texte, le lien de ce qu'elle annonce. *Nouvelle annonce* est
 * un bouton de l'écran, à qui peut annoncer (0.34.1). La recherche en texte
 * intégral et le filtre (matière, classe, auteur) se tiennent au serveur.
 */
export interface LmsFluxProps {
  titre: string;
  annoncer: boolean;
  /** L'annonce ouverte (`/mur/annonces/<id>`, 0.34.4, 0.60) ; nulle, le mur. */
  annonceId?: string | null;
}
const HREF_ANNONCES = HREF_MUR_ANNONCES;

/** `30/09/26 22:14` — l'heure murale telle qu'elle vient, sans fuseau. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)} ${mural.slice(11, 16)}`;

export function LmsFlux({ titre, annoncer, annonceId = null }: LmsFluxProps) {
  const t = useTranslations("lms");
  const router = useRouter();
  const racine = useRef<HTMLDivElement>(null);
  /** La position du mur, rendue au retour d'une annonce ouverte. */
  const position = useRef(0);
  const [annonces, setAnnonces] = useState<AnnonceVue[]>([]);
  const [suite, setSuite] = useState<number | null>(null);
  const [phase, setPhase] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [encore, setEncore] = useState(false);
  const [nouvelle, setNouvelle] = useState(false);
  const [frappe, setFrappe] = useState("");
  /** Les mots cherchés : la frappe, une fois posée. */
  const [mots, setMots] = useState("");
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [valeurs, setValeurs] = useState<Filtre<Critere>[]>([]);
  /** La dernière lecture demandée : une réponse lente d'avant ne l'écrase pas. */
  const demande = useRef(0);

  useEffect(() => {
    const minuterie = window.setTimeout(() => setMots(frappe.trim()), 300);
    return () => window.clearTimeout(minuterie);
  }, [frappe]);

  const lire = useCallback(
    async (depuis: number) => {
      const q = new URLSearchParams({ depuis: String(depuis) });
      if (mots) q.set("q", mots);
      for (const f of filtres) q.append("f", `${f.critere}:${f.valeur}`);
      const reponse = await apiFetch(`/api/lms/mur?${q}`, { headers: getActiveAccountSlotHeaders() });
      if (!reponse.ok) throw new Error(String(reponse.status));
      return (await reponse.json()) as { annonces: AnnonceVue[]; suite: number | null; valeurs?: Filtre<Critere>[] };
    },
    [mots, filtres]
  );

  const charger = useCallback(async () => {
    const n = ++demande.current;
    try {
      const page = await lire(0);
      if (n !== demande.current) return;
      setAnnonces(page.annonces);
      setSuite(page.suite);
      if (page.valeurs) setValeurs(page.valeurs);
      setPhase("pret");
    } catch {
      if (n === demande.current) setPhase("erreur");
    }
  }, [lire]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const plus = async () => {
    if (suite === null) return;
    setEncore(true);
    const n = demande.current;
    try {
      const page = await lire(suite);
      if (n !== demande.current) return;
      // Une annonce parue entre deux pages décale les rangs : on ne la montre qu'une fois.
      setAnnonces((avant) => [...avant, ...page.annonces.filter((a) => !avant.some((x) => x.id === a.id))]);
      setSuite(page.suite);
    } finally {
      setEncore(false);
    }
  };

  const defileur = () => racine.current?.closest("main") ?? null;
  const ouvrir = (id: string) => {
    position.current = defileur()?.scrollTop ?? 0;
    router.push(`${HREF_ANNONCES}/${id}` as never);
  };
  const revenir = () => router.push(HREF_ANNONCES as never);
  useLayoutEffect(() => {
    const d = defileur();
    if (d) d.scrollTop = annonceId ? 0 : position.current;
  }, [annonceId]);

  return (
    <div ref={racine} className={cn(annonceId && "h-full")}>
      {annonceId && (
        <LectureDAnnonce
          key={annonceId}
          id={annonceId}
          onRetour={revenir}
          onChangee={() => void charger()}
          onRetiree={() => {
            void charger();
            revenir();
          }}
        />
      )}
    <div className={cn("max-w-2xl mx-auto px-4 py-4 space-y-3", annonceId && "hidden")}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        {annoncer && (
          <button
            type="button"
            onClick={() => setNouvelle(true)}
            className="ms-auto inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            {t("nouvelle_annonce")}
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="search"
          value={frappe}
          onChange={(e) => setFrappe(e.target.value)}
          placeholder={t("rechercher")}
          className="w-full rounded-md border border-border bg-background ps-9 pe-3 py-2 text-sm"
        />
      </div>
      <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`mur_critere_${c}`)} indication={t("mur_filtre")} />

      {phase === "chargement" ? (
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
      ) : phase === "erreur" ? (
        <p className="text-sm text-red-500">{t("indisponible")}</p>
      ) : annonces.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-3">
          {annonces.map((a) => (
            <li key={a.id}>
              <CarteDAnnonce annonce={a} onRetiree={() => setAnnonces((v) => v.filter((x) => x.id !== a.id))} onChangee={() => void charger()} onLire={() => ouvrir(a.id)} />
            </li>
          ))}
        </ul>
      )}

      {nouvelle && (
        <LmsNouvelleAnnonce
          onFerme={() => setNouvelle(false)}
          onPubliee={() => {
            setNouvelle(false);
            void charger();
          }}
        />
      )}

      {suite !== null && (
        <div className="flex justify-center">
          <button type="button" onClick={() => void plus()} disabled={encore} className="inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60">
            {encore && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("flux_plus")}
          </button>
        </div>
      )}
    </div>
    </div>
  );
}

/** **Le menu d'une annonce** (0.34.3) — ses entrées, et les fenêtres qu'elles ouvrent : la carte et la lecture le partagent. */
function useMenuDAnnonce(a: AnnonceVue, onChangee: () => void, onRetiree: () => void) {
  const t = useTranslations("lms");
  const tc = useTranslations("common");
  const [aRetirer, setARetirer] = useState(false);
  const [aModifier, setAModifier] = useState(false);
  const retirer = async () => {
    const r = await apiFetch(`/api/lms/mur/${a.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
    setARetirer(false);
    if (!r.ok) return;
    onRetiree();
    // Le retrait se défait (0.96) : l'annonce revient telle qu'elle était.
    proposerDAnnuler(
      { fait: t("annonce_retiree"), annuler: tc("geste_annuler"), defait: tc("geste_defait"), echec: tc("geste_echec") },
      async () => (await apiFetch(`/api/lms/mur/${a.id}/retablir`, { method: "POST", headers: getActiveAccountSlotHeaders() })).ok,
      onChangee
    );
  };
  const epingler = async () => {
    const r = await apiFetch(`/api/lms/mur/${a.id}/epingle`, { method: a.epinglee ? "DELETE" : "PUT", headers: getActiveAccountSlotHeaders() });
    if (r.ok) onChangee();
  };
  const entrees: EntreeDuMenu[] = [
    ...(a.gestes.modifier ? [{ cle: "modifier", icone: <Pencil className="w-4 h-4" />, libelle: t("annonce_modifier"), geste: () => setAModifier(true) }] : []),
    ...(a.gestes.epingler
      ? [{ cle: "epingler", icone: a.epinglee ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />, libelle: t(a.epinglee ? "annonce_desepingler" : "annonce_epingler"), geste: () => void epingler() }]
      : []),
    ...(a.gestes.retirer ? [{ cle: "retirer", icone: <Trash2 className="w-4 h-4" />, libelle: t("flux_retirer"), geste: () => setARetirer(true), danger: true }] : []),
  ];
  const fenetres = (
    <>
      {aModifier && (
        <LmsNouvelleAnnonce
          modifier={a.id}
          onFerme={() => setAModifier(false)}
          onPubliee={() => {
            setAModifier(false);
            onChangee();
          }}
        />
      )}
      <ConfirmDialog
        isOpen={aRetirer}
        onClose={() => setARetirer(false)}
        onConfirm={() => void retirer()}
        title={t("flux_retirer")}
        message={a.titre}
        confirmText={t("flux_retirer")}
        cancelText={t("annuler")}
        variant="destructive"
      />
    </>
  );
  return { entrees, fenetres };
}

/** L'auteur, l'heure, *modifiée* : le sous-titre d'une annonce, en données. */
function SousTitre({ a }: { a: AnnonceVue }) {
  const t = useTranslations("lms");
  return (
    <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground/80" title={a.auteur}>
        {a.nom}
      </span>
      <span className="ms-auto tabular-nums">{quand(a.emiseLe)}</span>
      {a.modifieeLe && <span title={quand(a.modifieeLe)}>· {t("annonce_modifiee")}</span>}
    </p>
  );
}

function LienDeLAnnonce({ a }: { a: AnnonceVue }) {
  const t = useTranslations("lms");
  if (!a.lien) return null;
  return (
    <Link href={a.lien as never} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
      {t("flux_ouvrir")}
      <ArrowUpRight className="w-3.5 h-3.5" />
    </Link>
  );
}

function CarteDAnnonce({ annonce: a, onRetiree, onChangee, onLire }: { annonce: AnnonceVue; onRetiree: () => void; onChangee: () => void; onLire: () => void }) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const [commentaires, setCommentaires] = useState(a.commentaires);
  const compter = useCallback((e: EtatDuFil) => setCommentaires(e.messages.filter((m) => !m.masque).length), []);
  const { entrees, fenetres } = useMenuDAnnonce(a, onChangee, onRetiree);
  // **Lire la suite** (0.34.4) : une annonce trop longue se coupe sur la carte, et s'ouvre en entier.
  const cadre = useRef<HTMLDivElement>(null);
  const [depasse, setDepasse] = useState(false);
  useEffect(() => {
    const c = cadre.current;
    if (!c) return;
    const mesurer = () => setDepasse(c.scrollHeight > c.clientHeight + 4);
    mesurer();
    const o = new ResizeObserver(mesurer);
    o.observe(c);
    if (c.firstElementChild) o.observe(c.firstElementChild);
    return () => o.disconnect();
  }, [a.texte]);
  const imagesDeLaCarte = useMemo(() => imagesDuMur("annonce", a.id, a.fichiers, null), [a.id, a.fichiers]);
  return (
    <article className="rounded-lg border border-border bg-background">
      <header className="border-b border-border px-4 pt-3 pb-2.5">
        <div className="flex items-start gap-2">
          {a.epinglee && <Pin className="mt-1.5 w-4 h-4 shrink-0 text-primary" aria-label={t("annonce_epinglee")} />}
          <TexteEnLigne as="h3" texte={a.titre} className="min-w-0 flex-1 text-lg font-semibold leading-snug break-words" />
          <MenuDeLaCarte entrees={entrees} />
        </div>
        <SousTitre a={a} />
      </header>
      <div className="space-y-2 px-4 py-3">
        {/* L'illustration (0.66), en tête de la carte ; le texte de la carte ne la répète pas. */}
        {a.illustration && <img src={adresseDuFichier("annonce", a.id, a.illustration)} alt="" loading="lazy" className="max-h-56 w-full rounded-md bg-muted object-cover" />}
        {a.texte.trim() && (
          <div className="relative">
            <div ref={cadre} className="max-h-[20rem] overflow-hidden">
              <PlancheHtml texte={a.texte} depots={[]} compte={null} images={imagesDeLaCarte} className="text-sm break-words" />
            </div>
            {depasse && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent" />}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {depasse && (
            <button type="button" onClick={onLire} className="text-sm font-medium text-primary hover:underline">
              {t("annonce_lire_la_suite")}
            </button>
          )}
          <LienDeLAnnonce a={a} />
        </div>
      </div>
      <footer className="border-t border-border px-4 py-2">
        <button
          type="button"
          onClick={() => setOuvert((o) => !o)}
          aria-expanded={ouvert}
          title={t("flux_commentaires")}
          className="inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span className="tabular-nums">{commentaires}</span>
        </button>
        {ouvert && (
          <div className="pt-2">
            <Fil adresse={`/api/lms/mur/${a.id}/fil`} onChange={compter} />
          </div>
        )}
      </footer>
      {fenetres}
    </article>
  );
}

/**
 * **Une annonce ouverte** (0.34.4) — comme un article du blog : sur toute la
 * largeur, à son adresse (`/mur/annonces/<id>`), dans la mesure et le
 * défilement de la visionneuse ; son lien et son fil après le texte.
 */
function LectureDAnnonce({ id, onRetour, onChangee, onRetiree }: { id: string; onRetour: () => void; onChangee: () => void; onRetiree: () => void }) {
  const t = useTranslations("lms");
  const [a, setA] = useState<AnnonceVue | null>(null);
  const [erreur, setErreur] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/lms/mur/${id}/lire`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setA((await r.json()) as AnnonceVue) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [id, version]);
  const texte = a?.texte;
  const source = useMemo(() => (texte === undefined ? null : creerSource(texte)), [texte]);
  const imagesDuTexte = useMemo(() => (a ? imagesDuMur("annonce", a.id, a.fichiers, a.illustration) : undefined), [a]);
  const liensDuTexte = useMemo(() => (a ? liensDuMur("annonce", a.id, a.fichiers) : undefined), [a]);
  const menu = useMenuDAnnonce(
    a ?? ({ id, titre: "", epinglee: false, gestes: { modifier: false, retirer: false, epingler: false } } as AnnonceVue),
    () => {
      onChangee();
      setVersion((v) => v + 1);
    },
    onRetiree
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        <button type="button" onClick={onRetour} title={t("retour")} aria-label={t("retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold" title={a?.titre}>{a?.titre}</h2>
        {a && <MenuDeLaCarte entrees={menu.entrees} />}
      </div>
      {erreur ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !a || !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown
          source={source}
          images={imagesDuTexte}
          liens={liensDuTexte}
          lecture
          className="mx-4 mb-4 min-h-0 flex-1 rounded-md border border-border"
          avant={
            <header className="mb-5 border-b border-border pb-3">
              <div className="flex items-start gap-2">
                {a.epinglee && <Pin className="mt-2 w-5 h-5 shrink-0 text-primary" />}
                <TexteEnLigne as="h1" texte={a.titre} className="min-w-0 flex-1 text-2xl font-semibold leading-tight break-words" />
              </div>
              <SousTitre a={a} />
              {/* Les pièces jointes en tête, sous le titre (27 oct.) : visibles sans dérouler l'annonce. */}
              <ListeDesPieces genre="annonce" id={a.id} fichiers={a.fichiers} enTete />
            </header>
          }
          apres={
            <>
              <div className="mt-4">
                <LienDeLAnnonce a={a} />
              </div>
              <section className="mt-6 border-t border-border pt-3">
                <h2 className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium">
                  <MessageSquare className="w-4 h-4" />
                  {t("flux_commentaires")}
                </h2>
                <Fil adresse={`/api/lms/mur/${a.id}/fil`} />
              </section>
            </>
          }
        />
      )}
      {menu.fenetres}
    </div>
  );
}
