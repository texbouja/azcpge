"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { arbreDuProjet, estUneRacine, normaliser, remonterALaRacine, type Projet } from "@/lib/lms/projet";

/**
 * **Le projet du document ouvert dans l'éditeur** (chantier 0.32.15, lot 2) :
 * s'il est une racine — son en-tête déclare un `sommaire:` —, ou s'il y
 * remonte par `parent:`, l'arbre du projet, lu dans le Contenu de l'auteur ;
 * sinon rien, et la visionneuse reste celle d'un document seul.
 *
 * Le texte de la page ouverte est celui de l'éditeur, enregistré ou non ; les
 * autres pages, ce qui est enregistré.
 */
interface DocumentDeContenu {
  id: string;
  nom: string;
  /** Le dossier, depuis la racine de *Fichiers*. */
  chemin: string;
}

export interface ProjetDeLEditeur {
  arbre: Projet;
  /** La page ouverte, relative au dossier de la racine ; vide : la racine. */
  courante: string;
  nomDeLaRacine: string;
  /** L'identifiant du document d'une page du projet. */
  documentDe: (chemin: string) => string | null;
}

const sansMd = (nom: string) => nom.replace(/\.md$/i, "");
const complet = (d: DocumentDeContenu) => `${d.chemin ? `${d.chemin}/` : ""}${sansMd(d.nom)}`;

export function useProjetDeLEditeur(
  documents: readonly DocumentDeContenu[] | null,
  /** Le document ouvert, et son texte tel qu'il est dans l'éditeur. */
  ouvert: { id: string; lire: () => string } | null,
  /** Change quand un enregistrement a pu changer le sommaire : le projet se relit. */
  version: number
): ProjetDeLEditeur | null {
  const [projet, setProjet] = useState<ProjetDeLEditeur | null>(null);
  const textes = useRef(new Map<string, string>());
  /** La racine du dernier projet ouvert : une page que son sommaire nomme y reste rattachée. */
  const derniereRacine = useRef<string | null>(null);
  const parChemin = useMemo(() => new Map((documents ?? []).filter((d) => /\.md$/i.test(d.nom)).map((d) => [complet(d), d])), [documents]);

  useEffect(() => {
    textes.current.clear();
  }, [version]);

  useEffect(() => {
    if (!documents || !ouvert) return setProjet(null);
    const moi = documents.find((d) => d.id === ouvert.id);
    if (!moi) return setProjet(null);
    let vivant = true;

    const lireParId = async (id: string): Promise<string | null> => {
      if (id === ouvert.id) return ouvert.lire();
      const deja = textes.current.get(id);
      if (deja !== undefined) return deja;
      const r = await apiFetch(`/api/lms/contenu/${encodeURIComponent(id)}`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
      const lu = r?.ok ? ((await r.json().catch(() => null)) as { texte?: string } | null)?.texte ?? null : null;
      if (lu !== null) textes.current.set(id, lu);
      return lu;
    };
    /** Un chemin relatif à `dossier`, lu dans le Contenu. */
    const lireDepuis = (dossier: string) => async (chemin: string) => {
      const d = parChemin.get(dossier ? `${dossier}/${chemin}` : chemin);
      return d ? lireParId(d.id) : null;
    };

    (async () => {
      let racine: DocumentDeContenu | null = moi;
      const texte = ouvert.lire();
      if (!estUneRacine(texte)) {
        racine = null;
        // Par `parent:` d'abord.
        const remontee = await remonterALaRacine(texte, lireDepuis(moi.chemin));
        const chemin = remontee === null ? null : normaliser(remontee, moi.chemin);
        const trouvee = chemin === null ? undefined : parChemin.get(chemin);
        if (trouvee && estUneRacine((await lireParId(trouvee.id)) ?? "")) racine = trouvee;
        // Sinon, une page que le sommaire nomme sans dire son parent : la racine d'où l'on vient,
        // puis une racine de son dossier ou d'un dossier au-dessus, dont le projet la contient.
        if (!racine) {
          const candidates = [
            ...(derniereRacine.current ? documents.filter((d) => d.id === derniereRacine.current) : []),
            ...documents.filter((d) => /\.md$/i.test(d.nom) && d.id !== moi.id && (moi.chemin === d.chemin || moi.chemin.startsWith(`${d.chemin}/`))).slice(0, 30),
          ];
          for (const c of candidates) {
            const t = await lireParId(c.id);
            if (!t || !estUneRacine(t)) continue;
            const prefixe = c.chemin ? `${c.chemin}/` : "";
            const arbre = await arbreDuProjet(t, { lire: lireDepuis(c.chemin), documents: async () => [...parChemin.keys()].filter((x) => x.startsWith(prefixe)).map((x) => `${x.slice(prefixe.length)}.md`) });
            if (arbre.ordre.some((p) => p.chemin === complet(moi).slice(prefixe.length))) {
              racine = c;
              break;
            }
          }
        }
        if (!racine) return vivant && setProjet(null);
      }
      const dossierDeLaRacine = racine.chemin;
      derniereRacine.current = racine.id;
      const laRacine = racine;
      const texteDeLaRacine = await lireParId(laRacine.id);
      if (texteDeLaRacine === null) return vivant && setProjet(null);
      const prefixe = dossierDeLaRacine ? `${dossierDeLaRacine}/` : "";
      const arbre = await arbreDuProjet(texteDeLaRacine, {
        lire: lireDepuis(dossierDeLaRacine),
        documents: async () => [...parChemin.keys()].filter((c) => c.startsWith(prefixe)).map((c) => `${c.slice(prefixe.length)}.md`),
      });
      if (!vivant) return;
      const courante = laRacine.id === moi.id ? "" : complet(moi).slice(prefixe.length);
      setProjet({
        arbre,
        courante,
        nomDeLaRacine: sansMd(laRacine.nom),
        documentDe: (chemin) => (chemin === "" ? laRacine.id : (parChemin.get(`${prefixe}${chemin}`)?.id ?? null)),
      });
    })();
    return () => {
      vivant = false;
    };
    // Le texte de la page ouverte ne relit le projet qu'à l'ouverture et à l'enregistrement : pas à chaque frappe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documents, ouvert?.id, parChemin, version]);

  return projet;
}
