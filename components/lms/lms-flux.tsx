"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Loader2, Menu, MessageSquare, Pencil, Pin, PinOff, Plus, Search, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { apiFetch } from "@/lib/browser-navigation";
import { cn } from "@/lib/utils";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Link } from "@/i18n/navigation";
import { PlancheHtml } from "@/components/lms/planche-html";
import { Fil, type EtatDuFil } from "@/components/fils/fil";
import type { AnnonceVue } from "@/components/lms/types";
import { LmsNouvelleAnnonce } from "@/components/lms/lms-nouvelle-annonce";
import { ChampDeFiltres, type Filtre } from "@/components/lms/champ-de-filtres";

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
}

/** `30/09/26 22:14` — l'heure murale telle qu'elle vient, sans fuseau. */
const quand = (mural: string) => `${mural.slice(8, 10)}/${mural.slice(5, 7)}/${mural.slice(2, 4)} ${mural.slice(11, 16)}`;

export function LmsFlux({ titre, annoncer }: LmsFluxProps) {
  const t = useTranslations("lms");
  const [annonces, setAnnonces] = useState<AnnonceVue[]>([]);
  const [suite, setSuite] = useState<number | null>(null);
  const [phase, setPhase] = useState<"chargement" | "pret" | "erreur">("chargement");
  const [encore, setEncore] = useState(false);
  const [nouvelle, setNouvelle] = useState(false);
  const [frappe, setFrappe] = useState("");
  /** Les mots cherchés : la frappe, une fois posée. */
  const [mots, setMots] = useState("");
  const [filtres, setFiltres] = useState<Filtre<Critere>[]>([]);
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

  return (
    <div className="max-w-2xl mx-auto px-4 py-4 space-y-3">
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
              <CarteDAnnonce annonce={a} onRetiree={() => setAnnonces((v) => v.filter((x) => x.id !== a.id))} onChangee={() => void charger()} />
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
  );
}

/** **Le menu d'une carte** (0.34.3) : un bouton ☰, ses entrées dessous ; un clic dehors ou Échap le referme. */
function MenuDeLaCarte({ entrees }: { entrees: Array<{ cle: string; icone: ReactNode; libelle: string; geste: () => void; danger?: boolean }> }) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e: MouseEvent | TouchEvent) => {
      if (cadre.current && !cadre.current.contains(e.target as Node)) setOuvert(false);
    };
    const echap = (e: KeyboardEvent) => e.key === "Escape" && setOuvert(false);
    document.addEventListener("mousedown", dehors);
    document.addEventListener("touchstart", dehors);
    document.addEventListener("keydown", echap);
    return () => {
      document.removeEventListener("mousedown", dehors);
      document.removeEventListener("touchstart", dehors);
      document.removeEventListener("keydown", echap);
    };
  }, [ouvert]);
  if (!entrees.length) return null;
  return (
    <div ref={cadre} className="relative -me-1 shrink-0">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={ouvert}
        title={t("annonce_menu")}
        aria-label={t("annonce_menu")}
        className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <Menu className="w-4 h-4" />
      </button>
      {ouvert && (
        <div role="menu" className="absolute end-0 top-full z-30 mt-1 min-w-[10rem] rounded-md border border-border bg-background p-1 shadow-lg">
          {entrees.map((e) => (
            <button
              key={e.cle}
              type="button"
              role="menuitem"
              onClick={() => {
                setOuvert(false);
                e.geste();
              }}
              className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted", e.danger && "text-red-600 dark:text-red-400")}
            >
              {e.icone}
              {e.libelle}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CarteDAnnonce({ annonce: a, onRetiree, onChangee }: { annonce: AnnonceVue; onRetiree: () => void; onChangee: () => void }) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const [aRetirer, setARetirer] = useState(false);
  const [aModifier, setAModifier] = useState(false);
  const retirer = async () => {
    const r = await apiFetch(`/api/lms/mur/${a.id}`, { method: "DELETE", headers: getActiveAccountSlotHeaders() });
    setARetirer(false);
    if (r.ok) onRetiree();
  };
  const epingler = async () => {
    const r = await apiFetch(`/api/lms/mur/${a.id}/epingle`, { method: a.epinglee ? "DELETE" : "PUT", headers: getActiveAccountSlotHeaders() });
    if (r.ok) onChangee();
  };
  const [commentaires, setCommentaires] = useState(a.commentaires);
  const compter = useCallback((e: EtatDuFil) => setCommentaires(e.messages.filter((m) => !m.masque).length), []);
  const entrees = [
    ...(a.gestes.modifier ? [{ cle: "modifier", icone: <Pencil className="w-4 h-4" />, libelle: t("annonce_modifier"), geste: () => setAModifier(true) }] : []),
    ...(a.gestes.epingler
      ? [
          {
            cle: "epingler",
            icone: a.epinglee ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />,
            libelle: t(a.epinglee ? "annonce_desepingler" : "annonce_epingler"),
            geste: () => void epingler(),
          },
        ]
      : []),
    ...(a.gestes.retirer ? [{ cle: "retirer", icone: <Trash2 className="w-4 h-4" />, libelle: t("flux_retirer"), geste: () => setARetirer(true), danger: true }] : []),
  ];
  return (
    <article className="rounded-lg border border-border bg-background">
      <header className="border-b border-border px-4 pt-3 pb-2.5">
        <div className="flex items-start gap-2">
          {a.epinglee && <Pin className="mt-1.5 w-4 h-4 shrink-0 text-primary" aria-label={t("annonce_epinglee")} />}
          <h3 className="min-w-0 flex-1 text-lg font-semibold leading-snug break-words">{a.titre}</h3>
          <MenuDeLaCarte entrees={entrees} />
        </div>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80" title={a.auteur}>
            {a.nom}
          </span>
          <span className="ms-auto tabular-nums">{quand(a.emiseLe)}</span>
          {a.modifieeLe && <span title={quand(a.modifieeLe)}>· {t("annonce_modifiee")}</span>}
        </p>
      </header>
      <div className="space-y-2 px-4 py-3">
        {a.texte.trim() && <PlancheHtml texte={a.texte} depots={[]} compte={null} className="text-sm break-words" />}
        {a.lien && (
          <Link href={a.lien as never} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
            {t("flux_ouvrir")}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        )}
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
    </article>
  );
}
