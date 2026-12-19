"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeft, FileCode2, Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { creerSource } from "@/lib/lms/source-de-texte";
import { HREF_MUR_PROGRAMMES } from "@/lib/mur/adresses";
import { VisionneuseMarkdown } from "@/components/lms/visionneuse-markdown";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { MenuDeLaCarte } from "@/components/lms/menu-de-la-carte";
import type { FicheDeProgramme } from "@/lib/lms/programmes-officiels";
import { useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";

/**
 * **Les programmes officiels** (chantier 0.38) — dans le *Mur du centre* : une
 * carte par programme, le filtre (filière, matière, niveau) ; un clic ouvre
 * le programme à son adresse (`/mur/programmes/<id>`), dans l'afficheur des
 * articles. Le menu ☰ : *Voir dans l'éditeur*, la copie de *Files*, en
 * lecture — pour en copier le Markdown.
 */
type Critere = "filiere" | "matiere" | "niveau";
const HREF_PROGRAMMES = HREF_MUR_PROGRAMMES;
const niveauEnMots = (n: number) => (n === 1 ? "1re année" : "2e année");

export function LmsProgrammes({ titre, programmeId }: { titre: string; programmeId: string | null }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const [programmes, setProgrammes] = useState<FicheDeProgramme[] | null>(null);
  const [valeurs, setValeurs] = useState<Filtre<Critere>[]>([]);
  // Les filtres vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<Critere>();
  const [erreur, setErreur] = useState(false);
  const racine = useRef<HTMLDivElement>(null);
  const position = useRef(0);

  useEffect(() => {
    void apiFetch("/api/lms/programmes/officiels", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return setErreur(true);
        const c = (await r.json()) as { programmes: FicheDeProgramme[]; valeurs: Filtre<Critere>[] };
        setProgrammes(c.programmes);
        setValeurs(c.valeurs);
      })
      .catch(() => setErreur(true));
  }, []);

  const retenus = useMemo(
    () => (programmes ?? []).filter((p) => retenuPar<Critere>((c) => (c === "filiere" ? [p.filiere] : c === "matiere" ? [p.matiere] : [niveauEnMots(p.niveau)]), filtres)),
    [programmes, filtres]
  );

  const defileur = () => racine.current?.closest("main") ?? null;
  const ouvrir = (id: string) => {
    position.current = defileur()?.scrollTop ?? 0;
    router.push(`${HREF_PROGRAMMES}/${id}` as never);
  };
  useLayoutEffect(() => {
    const d = defileur();
    if (d) d.scrollTop = programmeId ? 0 : position.current;
  }, [programmeId]);

  return (
    <div ref={racine} className={cn(programmeId && "h-full")}>
      {programmeId && <LectureDuProgramme key={programmeId} id={programmeId} onRetour={() => router.push(HREF_PROGRAMMES as never)} />}
      <div className={cn("max-w-3xl mx-auto px-4 py-4 space-y-3", programmeId && "hidden")}>
        <h2 className="hidden md:block text-lg font-semibold">{titre}</h2>
        <ChampDeFiltres valeurs={valeurs} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`programmes_critere_${c}`)} indication={t("programmes_filtre")} />
        {erreur ? (
          <p className="text-sm text-red-500">{t("indisponible")}</p>
        ) : !programmes ? (
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
        ) : retenus.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          <ParAnnee elements={retenus} niveau={(p) => p.niveau} cle={(p) => p.id} carte={(p) => (
                <button
                  type="button"
                  onClick={() => ouvrir(p.id)}
                  className="flex h-full w-full flex-col items-start gap-1 rounded-lg border border-border bg-background px-4 py-3 text-start transition-colors hover:border-primary/40"
                >
                  <span className="text-lg font-semibold leading-snug">{p.matiere}</span>
                  <span className="text-xs text-muted-foreground">{p.classe}</span>
                  <TexteEnLigne texte={p.titre} className="mt-1 text-sm text-foreground/90" />
                  {p.source && <span className="mt-auto pt-1 text-xs text-muted-foreground">{p.source}</span>}
                </button>
          )} />
        )}
      </div>
    </div>
  );
}

/**
 * **Les cartes, par année** (0.38.1) — *Première année*, puis *Deuxième
 * année* ; une année sans carte retenue ne paraît pas.
 */
export function ParAnnee<T>({ elements, niveau, cle, carte }: { elements: readonly T[]; niveau: (e: T) => number; cle: (e: T) => string; carte: (e: T) => ReactNode }) {
  const t = useTranslations("lms");
  return (
    <div className="space-y-5">
      {[1, 2].map((n) => {
        const ici = elements.filter((e) => niveau(e) === n);
        if (!ici.length) return null;
        return (
          <section key={n} className="space-y-2">
            <h3 className="text-sm font-semibold text-muted-foreground">{t(n === 1 ? "programmes_premiere_annee" : "programmes_deuxieme_annee")}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {ici.map((e) => (
                <li key={cle(e)}>{carte(e)}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** **Un programme ouvert** : l'afficheur des articles, et le menu ☰ — *Voir dans l'éditeur*. */
function LectureDuProgramme({ id, onRetour }: { id: string; onRetour: () => void }) {
  const t = useTranslations("lms");
  const router = useRouter();
  const [lu, setLu] = useState<{ fiche: FicheDeProgramme; texte: string; document: string | null } | null>(null);
  const [erreur, setErreur] = useState(false);
  useEffect(() => {
    let vivant = true;
    void apiFetch(`/api/lms/programmes/officiels/${encodeURIComponent(id)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (!vivant ? undefined : r.ok ? setLu(await r.json()) : setErreur(true)))
      .catch(() => vivant && setErreur(true));
    return () => {
      vivant = false;
    };
  }, [id]);
  const texte = lu?.texte;
  const source = useMemo(() => (texte === undefined ? null : creerSource(texte)), [texte]);
  const document = lu?.document;
  const entrees = document
    ? [
        {
          cle: "editeur",
          icone: <FileCode2 className="w-4 h-4" />,
          libelle: t("programmes_voir_dans_l_editeur"),
          geste: () => router.push(`/lms/editeurs/markdown?doc=${encodeURIComponent(document)}` as never),
        },
      ]
    : [];

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 px-4 py-2">
        <button type="button" onClick={onRetour} title={t("retour")} aria-label={t("retour")} className="-ms-1.5 rounded p-1.5 hover:bg-muted">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold" title={lu?.fiche.titre}>{lu?.fiche.titre}</h2>
        <MenuDeLaCarte entrees={entrees} />
      </div>
      {erreur ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("indisponible")}</p>
      ) : !lu || !source ? (
        <Loader2 className="mx-auto my-10 h-6 w-6 animate-spin text-muted-foreground" />
      ) : (
        <VisionneuseMarkdown
          source={source}
          lecture
          className="mx-4 mb-4 min-h-0 flex-1 rounded-md border border-border"
          avant={
            <header className="mb-5 border-b border-border pb-3">
              <p className="text-xs text-muted-foreground">
                {lu.fiche.filiere} · {lu.fiche.matiere} · {lu.fiche.classe} · {niveauEnMots(lu.fiche.niveau)}
              </p>
              {lu.fiche.source && <p className="mt-0.5 text-xs text-muted-foreground">{lu.fiche.source}</p>}
            </header>
          }
        />
      )}
    </div>
  );
}
