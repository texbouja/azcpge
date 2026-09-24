"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Clock, Loader2, Megaphone, Paperclip, Plus, Search } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { heureMuraleAffichee, jourAffiche } from "@/lib/lms/affichage";
import { LmsFormulaire } from "@/components/lms/lms-formulaire";
import { LmsAnnonce } from "@/components/lms/lms-annonce";
import { LmsPublication } from "@/components/lms/lms-publication";
import type { DonneesCours, Portee, Resume } from "@/components/lms/types";
import { cn } from "@/lib/utils";

/**
 * **Le fil d'un cours, d'un espace commun, ou de ce qu'on m'a partagé** —
 * les catégories en tête, en filtres, une recherche, puis les publications,
 * la plus récente d'abord.
 */
export interface LmsCoursProps {
  portee: Portee;
  titre: string;
  donnees: DonneesCours;
  hrefBase: string;
  publicationId: string | null;
  onChange: () => void;
}

export function LmsCours({ portee, titre, donnees, hrefBase, publicationId, onChange }: LmsCoursProps) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const router = useRouter();
  const [filtre, setFiltre] = useState<string | null>(null);
  const [recherche, setRecherche] = useState("");
  const [cherchee, setCherchee] = useState("");
  const [liste, setListe] = useState<Resume[] | null>(null);
  const [publier, setPublier] = useState(false);
  const [annoncer, setAnnoncer] = useState(false);
  const [envoyes, setEnvoyes] = useState<number | null>(null);

  useEffect(() => {
    const minuterie = setTimeout(() => setCherchee(recherche.trim()), 300);
    return () => clearTimeout(minuterie);
  }, [recherche]);

  // Ce que l'on peut viser d'ici, et avec quelle matière.
  const { cibles, ciblesParDefaut, matiereId, peutPublier } = useMemo(() => {
    const annee = donnees.anneeCourante;
    if (portee.genre === "cours") {
      const siens = donnees.cours.filter((c) => c.annee === annee && c.matiereId === portee.matiereId);
      const enseigne = donnees.publier && siens.some((c) => c.classeId === portee.classeId);
      return {
        cibles: siens.map((c) => ({ id: c.classeId, nom: c.classe })),
        ciblesParDefaut: [portee.classeId],
        matiereId: portee.matiereId,
        peutPublier: enseigne,
      };
    }
    if (portee.genre === "espace") {
      const espace = donnees.espaces.find((e) => e.id === portee.id);
      const matiere = donnees.cours.find((c) => c.annee === annee && c.matiere === espace?.matiere);
      return {
        cibles: espace?.niveau ? donnees.classesDuNiveau[espace.niveau] ?? [] : [],
        ciblesParDefaut: [],
        matiereId: matiere?.matiereId ?? null,
        peutPublier: donnees.publier && !!espace,
      };
    }
    return { cibles: [], ciblesParDefaut: [], matiereId: null, peutPublier: false };
  }, [portee, donnees]);

  const charger = useCallback(async () => {
    const p = new URLSearchParams();
    if (portee.genre === "cours") {
      p.set("classeId", portee.classeId);
      p.set("matiereId", portee.matiereId);
    } else if (portee.genre === "espace") p.set("espace", portee.id);
    else p.set("partages", "1");
    if (filtre) p.set("categorie", filtre);
    if (cherchee) p.set("q", cherchee);
    const reponse = await apiFetch(`/api/lms/publications?${p}`, { headers: getActiveAccountSlotHeaders() });
    setListe(reponse.ok ? ((await reponse.json()) as { publications: Resume[] }).publications : []);
  }, [portee, filtre, cherchee]);

  useEffect(() => {
    if (!publicationId) void charger();
  }, [charger, publicationId]);

  if (publicationId) {
    return (
      <LmsPublication
        key={publicationId}
        id={publicationId}
        hrefRetour={hrefBase}
        portee={portee}
        categories={donnees.categories}
        cibles={cibles}
        fuseau={donnees.fuseau}
        onChange={onChange}
      />
    );
  }

  const puce = (id: string | null, libelle: string) => (
    <button
      key={id ?? "tout"}
      type="button"
      aria-pressed={filtre === id}
      onClick={() => setFiltre(id)}
      className={cn(
        "px-3 py-1 rounded-full text-sm border transition-colors whitespace-nowrap",
        filtre === id
          ? "bg-primary text-primary-foreground border-primary"
          : "border-border text-muted-foreground hover:bg-muted/40 hover:text-foreground"
      )}
    >
      {libelle}
    </button>
  );

  const nomDeCategorie = (id: string) => donnees.categories.find((c) => c.id === id)?.nom ?? "";

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
        {peutPublier && (
          <div className="ms-auto flex gap-2">
            {portee.genre === "cours" && (
              <button type="button" onClick={() => setAnnoncer(true)} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                <Megaphone className="w-4 h-4" />
                {t("annonce")}
              </button>
            )}
            <button type="button" onClick={() => setPublier(true)} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground">
              <Plus className="w-4 h-4" />
              {t("publier")}
            </button>
          </div>
        )}
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="search"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          placeholder={t("rechercher")}
          className="w-full rounded-md border border-border bg-background ps-9 pe-3 py-2 text-sm"
        />
      </div>

      <div role="toolbar" aria-label={t("categories")} className="flex gap-2 overflow-x-auto pb-1">
        {puce(null, t("toutes"))}
        {donnees.categories.map((c) => puce(c.id, c.nom))}
      </div>

      {envoyes !== null && <p className="text-sm text-muted-foreground">{t("annonce_envoyee", { n: envoyes })}</p>}

      {liste === null ? (
        <Loader2 className="w-6 h-6 animate-spin mx-auto my-8 text-muted-foreground" />
      ) : liste.length === 0 ? (
        <p className="text-sm text-muted-foreground py-8 text-center">{t("aucune_publication")}</p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {liste.map((p) => (
            <li key={p.id}>
              <Link href={`${hrefBase}/p/${p.id}`} className={cn("flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40", p.retireeLe && "opacity-50")}>
                <span className={cn("w-2 h-2 rounded-full flex-shrink-0", p.nouveau ? "bg-primary" : "bg-transparent")} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm truncate", p.nouveau && "font-semibold")}>{p.titre}</p>
                  <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                    <span>{nomDeCategorie(p.categorieId)}</span>
                    {p.publieeLe ? (
                      <span>{jourAffiche(p.publieeLe, donnees.fuseau, locale)}</span>
                    ) : p.programmeePour ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {heureMuraleAffichee(p.programmeePour)}
                      </span>
                    ) : null}
                    {p.retireeLe && <span>{t("etat_retiree")}</span>}
                    {p.echec && <AlertTriangle className="w-3 h-3 text-red-500" aria-label={t("echec_minuteur")} />}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground inline-flex items-center gap-1 flex-shrink-0">
                  <Paperclip className="w-3 h-3" />
                  {p.pieces}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {publier && (
        <LmsFormulaire
          portee={portee}
          matiereId={matiereId}
          categories={donnees.categories}
          cibles={cibles}
          ciblesParDefaut={ciblesParDefaut}
          onFerme={() => setPublier(false)}
          onFait={(id) => {
            setPublier(false);
            onChange();
            router.push(`${hrefBase}/p/${id}`);
          }}
        />
      )}

      {annoncer && matiereId && (
        <LmsAnnonce
          matiereId={matiereId}
          cibles={cibles}
          ciblesParDefaut={ciblesParDefaut}
          onFerme={() => setAnnoncer(false)}
          onFait={(n) => {
            setAnnoncer(false);
            setEnvoyes(n);
          }}
        />
      )}
    </div>
  );
}
