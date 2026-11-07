"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { Superposition } from "@/components/sis/superposition";
import { cn } from "@/lib/utils";
import { ChampsDesPieces, usePiecesDuMur } from "@/components/lms/pieces-du-mur";
import type { AnnonceAModifier, PublicPossible } from "@/components/lms/types";
import { publicDansLaModale } from "@/lib/lms/public-dans-la-modale";
import { EditeurEnDeuxVolets } from "@/components/lms/editeur-en-deux-volets";
import { useAuthStore } from "@/stores/auth-store";
import { garderBrouillon, lireBrouillon, oublierBrouillon } from "@/lib/lms/brouillons";
import { useEnregistrementAuto } from "@/hooks/use-enregistrement-auto";
import { EtatDEnregistrementAffiche } from "@/components/lms/etat-d-enregistrement";
import type { EditionDAnnonce } from "@/db/schema/annonces";

/** L'éditeur de *Planche* (0.34.2), chargé à l'ouverture de la modale. */

/**
 * **Nouvelle annonce** (chantier 0.34, lot 3) — la modale : les élèves par
 * classe, les professeurs par matière, sur la forme de la modale d'une
 * activité ; puis le titre et le texte.
 *
 * **Ce qui s'écrit s'enregistre seul** (0.34.7) : une annonce neuve sur
 * l'appareil, jusqu'à *Publier* — elle ne paraît qu'une fois, et prévient
 * son public ; une annonce parue, dans sa version en édition, que *Publier*
 * recopie.
 */
export interface LmsNouvelleAnnonceProps {
  onFerme: () => void;
  onPubliee: () => void;
  /** **Modifier** l'annonce de cet identifiant (0.34.3) : la modale se remplit de ce qu'elle est. */
  modifier?: string;
}

const basculer = (ensemble: Set<string>, id: string) => {
  const apres = new Set(ensemble);
  if (apres.has(id)) apres.delete(id);
  else apres.add(id);
  return apres;
};

/**
 * **Des personnes par groupe** — des classes ou des matières, en cases ;
 * dessous, les personnes des groupes cochés, *Tous* et un filtre. Cocher un
 * groupe coche ses personnes ; le décocher emporte celles qu'aucun autre
 * groupe coché ne montre. En tête, une case pour tous les groupes d'un
 * coup (0.34.2).
 */
function ChoixParGroupe({
  legende,
  toutLibelle,
  groupes,
  personnes,
  groupesCoches,
  coches,
  onChange,
  fautif,
}: {
  legende: string;
  /** « Toutes les classes », « Tous les enseignants ». */
  toutLibelle: string;
  groupes: Array<{ id: string; nom: string }>;
  personnes: Array<{ id: string; nom: string; groupeIds: string[] }>;
  groupesCoches: Set<string>;
  coches: Set<string>;
  onChange: (groupes: Set<string>, coches: Set<string>) => void;
  fautif: boolean;
}) {
  const t = useTranslations("lms");
  const [filtre, setFiltre] = useState("");
  const nomDuGroupe = useMemo(() => new Map(groupes.map((g) => [g.id, g.nom])), [groupes]);
  const visibles = personnes.filter((p) => p.groupeIds.some((g) => groupesCoches.has(g)));
  const f = filtre.trim().toLowerCase();
  const vues = f ? visibles.filter((p) => p.nom.toLowerCase().includes(f)) : visibles;
  const tous = visibles.length > 0 && visibles.every((p) => coches.has(p.id));

  const toutCoche = groupes.length > 0 && groupes.every((g) => groupesCoches.has(g.id));
  const basculerTout = () =>
    toutCoche
      ? onChange(new Set(), new Set())
      : onChange(new Set(groupes.map((g) => g.id)), new Set([...coches, ...personnes.filter((p) => p.groupeIds.length > 0).map((p) => p.id)]));

  const basculerGroupe = (id: string) => {
    const apres = basculer(groupesCoches, id);
    const du = personnes.filter((p) => p.groupeIds.includes(id)).map((p) => p.id);
    const restent = new Set(personnes.filter((p) => p.groupeIds.some((g) => apres.has(g))).map((p) => p.id));
    const nouveaux = apres.has(id) ? new Set([...coches, ...du]) : new Set([...coches].filter((p) => restent.has(p)));
    onChange(apres, nouveaux);
  };

  return (
    <fieldset className="min-w-0 space-y-1">
      <legend className={cn("text-xs", fautif ? "text-red-500" : "text-muted-foreground")}>
        {legende} {coches.size > 0 && <span className="tabular-nums">{coches.size}</span>}
      </legend>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <label className="inline-flex items-center gap-1.5 text-sm font-medium">
          <input type="checkbox" checked={toutCoche} onChange={basculerTout} />
          {toutLibelle}
        </label>
        {groupes.map((g) => (
          <label key={g.id} className="inline-flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={groupesCoches.has(g.id)} onChange={() => basculerGroupe(g.id)} />
            {g.nom}
          </label>
        ))}
      </div>
      {groupesCoches.size > 0 && (
        <>
          <div className="flex items-center gap-2 pt-1">
            <label className="inline-flex shrink-0 items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={tous}
                onChange={() => onChange(groupesCoches, tous ? new Set() : new Set(visibles.map((p) => p.id)))}
              />
              {t("annonce_tous")}
            </label>
            <input
              value={filtre}
              onChange={(e) => setFiltre(e.target.value)}
              placeholder={t("annonce_filtrer")}
              aria-label={t("annonce_filtrer")}
              className="w-full rounded-md border border-border bg-background px-2 py-1 text-sm"
            />
          </div>
          <ul className="max-h-40 overflow-y-auto rounded-md border border-border">
            {vues.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2 px-2 py-1 text-sm hover:bg-muted">
                  <input type="checkbox" checked={coches.has(p.id)} onChange={() => onChange(groupesCoches, basculer(coches, p.id))} />
                  <span className="min-w-0 flex-1 truncate">{p.nom}</span>
                  {groupesCoches.size > 1 && (
                    <span className="truncate text-xs text-muted-foreground">
                      {p.groupeIds.filter((g) => groupesCoches.has(g)).map((g) => nomDuGroupe.get(g)).join(", ")}
                    </span>
                  )}
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </fieldset>
  );
}

/** La clé de l'annonce neuve, gardée sur l'appareil. */
const NEUVE = "annonce-neuve";

const lueSurLAppareil = (compte: string, cle: string): EditionDAnnonce | null => {
  try {
    const garde = lireBrouillon(compte, cle);
    return garde ? (JSON.parse(garde) as EditionDAnnonce) : null;
  } catch {
    return null;
  }
};

export function LmsNouvelleAnnonce({ onFerme, onPubliee, modifier }: LmsNouvelleAnnonceProps) {
  const t = useTranslations("lms");
  const compte = useAuthStore((s) => s.username) ?? "";
  /** Une annonce neuve, laissée en cours : reprise avant que l'éditeur ne lise son texte. */
  const [garde] = useState(() => (modifier || !compte ? null : lueSurLAppareil(compte, NEUVE)));
  const [possible, setPossible] = useState<PublicPossible | null>(null);
  const [classes, setClasses] = useState(new Set<string>(garde?.classeIds ?? []));
  const [eleves, setEleves] = useState(new Set<string>(garde?.eleves ?? []));
  const [matieres, setMatieres] = useState(new Set<string>(garde?.matieres ?? []));
  const [professeurs, setProfesseurs] = useState(new Set<string>(garde?.professeurs ?? []));
  const [titre, setTitre] = useState(garde?.titre ?? "");
  const [texte, setTexte] = useState(garde?.texte ?? "");
  /** La version en édition diffère de l'annonce parue. */
  const [ecart, setEcart] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  /** L'annonce d'un cours garde le public du cours : il ne s'y choisit pas. */
  const [origine, setOrigine] = useState("libre");
  /** L'éditeur prend son texte à sa création : il attend celui de l'annonce à modifier. */
  const [pret, setPret] = useState(!modifier);
  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";

  useEffect(() => {
    apiFetch("/api/lms/mur/public", { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? setPossible((await r.json()) as PublicPossible) : setErreur("indisponible")))
      .catch(() => setErreur("indisponible"));
  }, []);

  // **Modifier** : l'annonce relue, son public replacé dans les listes.
  useEffect(() => {
    if (!modifier || !possible) return;
    apiFetch(`/api/lms/mur/${modifier}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok) return setErreur("indisponible");
        const a = (await r.json()) as AnnonceAModifier;
        const p = publicDansLaModale(a, possible);
        // La version en édition, s'il y en a une, l'emporte sur l'annonce parue.
        const e = a.edition;
        setTitre(e?.titre ?? a.titre);
        setTexte(e?.texte ?? a.texte);
        setOrigine(a.origine);
        setClasses(e ? new Set(e.classeIds) : p.classes);
        setEleves(e ? new Set(e.eleves) : p.eleves);
        setMatieres(e ? new Set(e.matieres) : p.matieres);
        setProfesseurs(e ? new Set(e.professeurs) : p.professeurs);
        setEcart(!!e);
        setPret(true);
      })
      .catch(() => setErreur("indisponible"));
  }, [modifier, possible]);

  const personnesEleves = useMemo(() => (possible?.eleves ?? []).map((e) => ({ id: e.id, nom: e.nom, groupeIds: e.classeIds })), [possible]);
  const personnesProfesseurs = useMemo(
    () =>
      (possible?.professeurs ?? []).map((p) => ({
        id: p.id,
        nom: p.nom,
        groupeIds: (possible?.matieres ?? []).filter((m) => m.professeurIds.includes(p.id)).map((m) => m.id),
      })),
    [possible]
  );

  // Les fichiers (0.66) : envoyés une fois l'annonce écrite. Si leur envoi
  // échoue, l'annonce existe : un nouvel essai la modifie, sans la recréer.
  const pieces = usePiecesDuMur("annonce", modifier ?? null);
  const [creee, setCreee] = useState<string | null>(null);
  const cible = modifier ?? creee;

  const ecrit = { titre, texte, classeIds: [...classes], eleves: [...eleves], matieres: [...matieres], professeurs: [...professeurs] };
  const ecrireLaVersion = async (corps: typeof ecrit, garder: boolean): Promise<"fait" | "local"> => {
    if (!modifier) {
      garderBrouillon(compte, NEUVE, JSON.stringify(corps));
      return "local";
    }
    const r = await apiFetch(`/api/lms/mur/${modifier}/edition`, {
      method: "PUT",
      keepalive: garder,
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify(corps),
    });
    if (!r.ok) throw new Error(String(r.status));
    setEcart(true);
    return "fait";
  };
  const enregistrement = useEnregistrementAuto({ ecrit, pret: pret && !!possible, ecrire: ecrireLaVersion, surLAppareil: !modifier });

  const fermer = async () => {
    await enregistrement.sauver();
    onFerme();
  };

  const publier = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnCours(true);
    setErreur(null);
    setFautifs([]);
    try {
      // La version en édition d'abord : Publier la vide, rien ne doit la reposer après.
      await enregistrement.sauver();
      const r = await apiFetch(cible ? `/api/lms/mur/${cible}` : "/api/lms/mur", {
        method: cible ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ titre, texte, classeIds: [...classes], eleves: [...eleves], professeurs: [...professeurs] }),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[] };
      if (r.ok) {
        enregistrement.publie();
        if (!modifier) oublierBrouillon(compte, NEUVE);
        const id = cible ?? c.id ?? null;
        if (id) {
          setCreee(id);
          const refus = await pieces.envoyer(id);
          if (refus) return setErreur(refus);
        }
        return onPubliee();
      }
      setErreur(c.error ?? "indisponible");
      setFautifs(c.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;
  const duCours = origine === "cours";
  const vide = !duCours && eleves.size === 0 && professeurs.size === 0;

  return (
    <Superposition>
      <form onSubmit={publier} className="w-full max-w-2xl max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg lg:max-w-6xl">
        <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3">
          <h2 className="text-base font-semibold">{t(modifier ? "modifier_annonce" : "nouvelle_annonce")}</h2>
        </header>
        <div className="space-y-4 px-4 py-4">
          {!possible || !pret ? (
            !erreur && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground mx-auto" />
          ) : duCours ? null : (
            <>
              <ChoixParGroupe
                legende={t("annonce_eleves")}
                toutLibelle={t("annonce_toutes_classes")}
                groupes={possible.classes}
                personnes={personnesEleves}
                groupesCoches={classes}
                coches={eleves}
                onChange={(g, c) => {
                  setClasses(g);
                  setEleves(c);
                }}
                fautif={fautifs.includes("public")}
              />
              <ChoixParGroupe
                legende={t("annonce_professeurs")}
                toutLibelle={t("annonce_tous_enseignants")}
                groupes={possible.matieres}
                personnes={personnesProfesseurs}
                groupesCoches={matieres}
                coches={professeurs}
                onChange={(g, c) => {
                  setMatieres(g);
                  setProfesseurs(c);
                }}
                fautif={fautifs.includes("public")}
              />
            </>
          )}
          <label className="block space-y-1">
            <span className={cn("text-xs", fautifs.includes("titre") ? "text-red-500" : "text-muted-foreground")}>{t("champ_titre")}</span>
            <input dir="auto" value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} required className={champ} />
          </label>
          <div className="space-y-1">
            <span className={cn("text-xs", fautifs.includes("texte") ? "text-red-500" : "text-muted-foreground")}>{t("champ_texte")}</span>
            <div className={cn("overflow-hidden rounded-md border", fautifs.includes("texte") ? "border-red-500" : "border-border")}>
              {pret && <EditeurEnDeuxVolets valeur={texte} onChange={setTexte} />}
            </div>
          </div>
          <ChampsDesPieces pieces={pieces} />
          {cleErreur && <p className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}
        </div>
        <footer className="sticky bottom-0 flex flex-wrap justify-end gap-2 border-t border-border bg-background px-4 py-3">
          <EtatDEnregistrementAffiche etat={enregistrement.etat} nonPublie={ecart} titreLocal={t("annonce_garde_local_titre")} className="me-auto" />
          <button type="button" onClick={() => void fermer()} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("fermer")}
          </button>
          <button
            type="submit"
            disabled={enCours || vide || !possible || !pret || !texte.trim()}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("publier")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
