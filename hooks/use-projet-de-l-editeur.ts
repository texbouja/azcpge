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
      let dossierDeLaRacine = moi.chemin;
      let racine = moi;
      const texte = ouvert.lire();
      if (!estUneRacine(texte)) {
        const remontee = await remonterALaRacine(texte, lireDepuis(moi.chemin));
        const chemin = remontee === null ? null : normaliser(remontee, moi.chemin);
        const trouvee = chemin === null ? undefined : parChemin.get(chemin);
        const texteDeLaRacine = trouvee ? await lireParId(trouvee.id) : null;
        if (!trouvee || texteDeLaRacine === null || !estUneRacine(texteDeLaRacine)) return vivant && setProjet(null);
        racine = trouvee;
        dossierDeLaRacine = trouvee.chemin;
      }
      const texteDeLaRacine = await lireParId(racine.id);
      if (texteDeLaRacine === null) return vivant && setProjet(null);
      const prefixe = dossierDeLaRacine ? `${dossierDeLaRacine}/` : "";
      const arbre = await arbreDuProjet(texteDeLaRacine, {
        lire: lireDepuis(dossierDeLaRacine),
        documents: async () => [...parChemin.keys()].filter((c) => c.startsWith(prefixe)).map((c) => `${c.slice(prefixe.length)}.md`),
      });
      if (!vivant) return;
      const courante = racine.id === moi.id ? "" : complet(moi).slice(prefixe.length);
      setProjet({
        arbre,
        courante,
        nomDeLaRacine: sansMd(racine.nom),
        documentDe: (chemin) => (chemin === "" ? racine.id : (parChemin.get(`${prefixe}${chemin}`)?.id ?? null)),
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
