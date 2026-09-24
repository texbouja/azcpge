"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Loader2, Pencil, Phone, Plus, RefreshCw, Search, Send, Upload, Users, X } from "lucide-react";
import { FormulairePersonne } from "@/components/sis/formulaire-personne";
import { ImportFichier } from "@/components/import/import-fichier";
import { IMPORT_CANDIDATS, IMPORT_ELEVES } from "@/lib/import/declarations";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **Une grille de l'annuaire — une classe, les candidats, ou les enseignants.**
 *
 * Le même composant sert les trois : ce qui change est la **portée**, pas
 * l'écran. Les droits restent ceux d'`inscriptions` — une ligne de droits par
 * classe serait à refaire à chaque rentrée.
 *
 * **L'état vit dans les boutons, pas dans des colonnes.** Une colonne qui ne
 * fait qu'annoncer un état occupe une place permanente pour une information
 * qu'on lit une fois : *Inviter* grisé dit « déjà invitée », *Synchroniser*
 * actif dit « l'annuaire ne l'a pas suivie ». La place gagnée va au téléphone,
 * qui est ce qu'on ouvre l'écran pour trouver.
 */
export interface Ligne {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  statut: string;
  etatInvitation: string;
  mailSecondaire: string | null;
  classe: string | null;
  classeId: string | null;
  annee: string | null;
  statutCursus: string | null;
  groupeTp: string | null;
  telephone: string | null;
  compte: "lie" | "muet" | "absent";
  roles: string[];
  aSynchroniser: boolean;
  /** Le titre officiel, pour qui en porte un — déduit de sa fonction. */
  titre: string | null;
  /** Le rang au concours d'accès au centre — il appartient à la personne. */
  rangAdmission: string | null;
  /** Les matières enseignées : un professeur en a une, ses classes plusieurs. */
  matieres: string | null;
}

/**
 * **Ce que la deuxième colonne porte, selon la grille qu'on regarde.**
 *
 * Elle ne dit pas la même chose d'un élève, d'un professeur et d'un membre de
 * l'administration : une colonne unique qui vaudrait pour les trois ne
 * vaudrait pour aucun.
 */
function deuxiemeColonne(portee: string): "statut" | "titre" | "matieres" | null {
  if (portee === "administration") return "titre";
  if (portee === "enseignants") return "matieres";
  if (portee === "candidats") return null;

  return "statut";
}

export interface GrilleProps {
  /** `''` (tout), `candidats`, `enseignants`, ou l'identifiant d'une classe. */
  portee: string;
  /** Le titre de la grille — la classe, ou le groupe. */
  titre: string;
  /**
   * Le statut posé d'office par le bouton d'ajout de cette grille. Dans les
   * Enseignants, le rôle est implicite : on ne le choisit pas dans une liste.
   */
  statutImplicite?: string;
  /** La classe où l'ajout inscrit d'office — celle de la grille. */
  classeImplicite?: string | null;
}

export function Grille({ portee, titre, statutImplicite, classeImplicite }: GrilleProps) {
  const t = useTranslations("sis");
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [edite, setEdite] = useState<{ id: string | null } | null>(null);
  const [rechargement, setRechargement] = useState(0);
  const [importer, setImporter] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [invitationEnCours, setInvitationEnCours] = useState(false);
  const [compteRendu, setCompteRendu] = useState<Array<{ id: string; etat: string; code?: string }> | null>(null);
  const [recherche, setRecherche] = useState("");
  // Le filtre de cursus ne se pose qu'où il a un sens : dans une classe de
  // deuxième année, ou dans la grille des élèves.
  const [cursus, setCursus] = useState("");

  // Le filtre ne part au serveur qu'une fois la frappe retombée : une requête
  // par caractère chargerait la base pour des résultats qu'on ne lit pas.
  const [filtre, setFiltre] = useState("");

  useEffect(() => {
    const minuteur = setTimeout(() => setFiltre(recherche.trim()), 250);
    return () => clearTimeout(minuteur);
  }, [recherche]);

  // Changer de grille vide la sélection : cocher dans MPSI1 puis inviter
  // depuis MP2 serait un geste qu'on n'a pas voulu.
  useEffect(() => {
    setSelection(new Set());
    setCompteRendu(null);
    setCursus("");
  }, [portee]);

  useEffect(() => {
    let vivant = true;

    (async () => {
      setLignes(null);
      setErreur(null);

      const parametres = new URLSearchParams();
      if (portee) parametres.set("portee", portee);
      if (filtre) parametres.set("q", filtre);
      if (cursus) parametres.set("cursus", cursus);

      try {
        const reponse = await apiFetch(`/api/sis/personnes?${parametres}`, {
          headers: getActiveAccountSlotHeaders(),
        });

        if (!vivant) return;

        if (!reponse.ok) {
          // Le garde rend 404 hors de portée : l'écran ne dit pas « refusé »,
          // il dit « rien ici ». Cacher ne fait pas interdire, mais ce qui est
          // interdit n'a pas à se décrire.
          setErreur(reponse.status === 404 ? "sans_acces" : "indisponible");
          return;
        }

        const corps = (await reponse.json()) as { personnes: Ligne[]; peutEcrire?: boolean };
        setLignes(corps.personnes ?? []);
        setPeutEcrire(!!corps.peutEcrire);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [rechargement, portee, filtre, cursus]);

  const relire = useCallback(() => {
    setLignes(null);
    setRechargement((n) => n + 1);
  }, []);

  /**
   * **Inviter une personne et en inviter quarante est le même geste** : une
   * liste d'identifiants, longue d'un ou de quarante. Le compte rendu est
   * rendu ligne à ligne — une invitation qui échoue ne se perd pas dans un
   * « 39 sur 40 ».
   */
  const inviter = async (ids: string[]) => {
    if (ids.length === 0) return;

    setInvitationEnCours(true);
    setCompteRendu(null);

    try {
      const reponse = await apiFetch("/api/sis/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ ids }),
      });

      if (!reponse.ok) {
        setEchec("indisponible");
        return;
      }

      const corps = (await reponse.json()) as { resultats: Array<{ id: string; etat: string; code?: string }> };
      setCompteRendu(corps.resultats ?? []);
      setSelection(new Set());
      relire();
    } catch {
      setEchec("indisponible");
    } finally {
      setInvitationEnCours(false);
    }
  };

  /**
   * **Synchroniser est un geste, jamais un effet de bord.** Éditer touche
   * notre base ; porter le changement à l'annuaire est un second geste,
   * explicite, au nom de qui clique (FOUNDATIONS). Tant que l'annuaire a
   * refusé, le fait n'existe pas.
   */
  const synchroniser = async (ids: string[]) => {
    if (ids.length === 0) return;

    setEnCours(ids.length === 1 ? ids[0] : "lot");
    setEchec(null);

    try {
      for (const id of ids) {
        const reponse = await apiFetch(`/api/sis/personnes/${id}/compte`, {
          method: "POST",
          headers: getActiveAccountSlotHeaders(),
        });

        if (!reponse.ok) {
          const corps = (await reponse.json().catch(() => ({}))) as { code?: string };
          setEchec(corps.code ?? "indisponible");
          break;
        }
      }

      // Rien n'est écrit en base : on relit l'annuaire, qui seul fait foi.
      relire();
      setSelection(new Set());
    } catch {
      setEchec("indisponible");
    } finally {
      setEnCours(null);
    }
  };

  const colonne = deuxiemeColonne(portee);
  const cochees = useMemo(() => [...selection], [selection]);
  const basculer = (id: string) =>
    setSelection((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      return apres;
    });

  if (erreur === "sans_acces") {
    return <Vide icone={Users} message={t("inscriptions_vide")} />;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {/* **Le titre ne s'écrit pas deux fois.** Sur téléphone la barre du
            haut le porte déjà ; n'en reste ici que l'effectif, qu'elle ne dit
            pas. Au bureau, où cette barre n'existe pas, le titre est ici. */}
        <h2 className="text-base font-semibold me-auto">
          <span className="hidden sm:inline">{titre}</span>
          {lignes && (
            <span className="text-sm font-normal text-muted-foreground sm:ms-2">{lignes.length}</span>
          )}
        </h2>

        <label className="relative">
          <Search className="absolute start-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={t("filtrer")}
            aria-label={t("filtrer")}
            className="w-44 sm:w-56 rounded-md border border-border bg-background ps-8 pe-2 py-2 text-sm"
          />
        </label>

        {colonne === "statut" && (
          <select
            value={cursus}
            onChange={(e) => setCursus(e.target.value)}
            aria-label={t("colonne_statut")}
            className="rounded-md border border-border bg-background px-2 py-2 text-sm"
          >
            <option value="">{t("cursus_tous")}</option>
            <option value="a_preciser">{t("cursus_a_preciser")}</option>
            {["3/2", "5/2", "7/2"].map((v) => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>
        )}

        {peutEcrire && cochees.length > 0 && (
          <>
            <button
              onClick={() => inviter(cochees)}
              disabled={invitationEnCours}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
            >
              {invitationEnCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t("inviter_lot", { nombre: cochees.length })}
            </button>
            <button
              onClick={() => synchroniser(cochees)}
              disabled={enCours !== null}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
            >
              {enCours === "lot" ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {t("synchroniser_lot", { nombre: cochees.length })}
            </button>
          </>
        )}

        {peutEcrire && (portee === "candidats" || portee === "eleves") && (
          <button
            onClick={() => setImporter(true)}
            className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted"
          >
            <Upload className="w-4 h-4" />
            {t("importer")}
          </button>
        )}

        {peutEcrire && (
          <button
            onClick={() => setEdite({ id: null })}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("ajouter")}
          </button>
        )}
      </div>

      {/* **L'import**, sur le chemin commun (chantier 0.13) : chez les
          candidats, une classe renseignée en fait un élève ; chez les élèves,
          la classe est exigée (0.13.2). */}
      {importer && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-lg border border-border bg-background shadow-lg">
            <header className="flex items-center border-b border-border px-4 py-3">
              <h2 className="text-base font-semibold">{t("importer")}</h2>
              <button onClick={() => setImporter(false)} className="ms-auto p-1 rounded hover:bg-muted" aria-label={t("fermer")}>
                <X className="w-4 h-4" />
              </button>
            </header>
            <div className="p-4">
              <ImportFichier
                declaration={portee === "eleves" ? IMPORT_ELEVES : IMPORT_CANDIDATS}
                action={portee === "eleves" ? "eleves" : "candidats"}
                onEnregistre={() => setRechargement((n) => n + 1)}
              />
            </div>
          </div>
        </div>
      )}

      {echec && (
        <p role="alert" className="mx-4 mt-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t("poussee_echec")}
        </p>
      )}

      {compteRendu && compteRendu.length > 0 && (
        <ul className="mx-4 mt-3 rounded-md border border-border divide-y divide-border text-sm">
          {compteRendu.map((r) => (
            <li key={r.id} className="px-3 py-1.5">
              {t(`invitation_resultat_${r.etat}`)}
            </li>
          ))}
        </ul>
      )}

      <div className="flex-1 min-h-0 overflow-auto p-4">
        {erreur ? (
          <Vide icone={AlertTriangle} message={t("indisponible")} />
        ) : lignes === null ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : lignes.length === 0 ? (
          <Vide icone={Users} message={filtre ? t("filtre_sans_resultat") : t("grille_vide")} />
        ) : (
          <>
            {/* Sur téléphone, des cartes : un tableau de cette largeur ne se
                tient pas au doigt, il se fait défiler de côté. */}
            <ul className="sm:hidden space-y-2">
              {lignes.map((ligne) => (
                <Carte
                  key={ligne.id}
                  ligne={ligne}
                  peutEcrire={peutEcrire}
                  enCours={enCours === ligne.id}
                  onEditer={() => setEdite({ id: ligne.id })}
                  onInviter={() => inviter([ligne.id])}
                  onSynchroniser={() => synchroniser([ligne.id])}
                />
              ))}
            </ul>

            <table className="hidden sm:table w-full text-sm border border-border rounded-md overflow-hidden">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  <th className="w-10 px-3 py-2" />
                  <th className="px-3 py-2 text-start font-medium">{t("colonne_nom")}</th>
                  {colonne && (
                    <th className="px-3 py-2 text-start font-medium">{t(`colonne_${colonne}`)}</th>
                  )}
                  {/* Le rang du concours d'accès suit la personne dès sa
                      candidature : il paraît donc aussi chez les candidats. */}
                  {(portee === "candidats" || colonne === "statut") && (
                    <th className="px-3 py-2 text-start font-medium w-20">{t("colonne_rang")}</th>
                  )}
                  <th className="px-3 py-2 text-start font-medium">{t("colonne_telephone")}</th>
                  <th className="px-3 py-2 text-end font-medium">{t("colonne_actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {lignes.map((ligne) => (
                  <tr key={ligne.id} className="hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        checked={selection.has(ligne.id)}
                        onChange={() => basculer(ligne.id)}
                        aria-label={`${ligne.prenom} ${ligne.nom}`}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{`${ligne.prenom} ${ligne.nom}`}</div>
                      <div className="text-xs text-muted-foreground">{ligne.email}</div>
                    </td>
                    {colonne && (
                      <td className="px-3 py-2">
                        {(colonne === "titre" ? ligne.titre : colonne === "matieres" ? ligne.matieres : ligne.statutCursus) ?? "—"}
                      </td>
                    )}
                    {(portee === "candidats" || colonne === "statut") && (
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">{ligne.rangAdmission ?? "—"}</td>
                    )}
                    <td className="px-3 py-2 whitespace-nowrap">
                      {ligne.telephone ? (
                        <a href={`tel:${ligne.telephone.replace(/\s/g, "")}`} className="hover:underline">
                          {ligne.telephone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <Actions
                        ligne={ligne}
                        peutEcrire={peutEcrire}
                        enCours={enCours === ligne.id}
                        onEditer={() => setEdite({ id: ligne.id })}
                        onInviter={() => inviter([ligne.id])}
                        onSynchroniser={() => synchroniser([ligne.id])}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {edite && (
        <FormulairePersonne
          personneId={edite.id}
          statutImplicite={statutImplicite}
          classeImplicite={classeImplicite ?? undefined}
          onFerme={() => setEdite(null)}
          onInscrit={() => {
            setEdite(null);
            relire();
          }}
        />
      )}
    </div>
  );
}

function Vide({ icone: Icone, message }: { icone: typeof Users; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <Icone className="w-10 h-10 text-muted-foreground" aria-hidden />
      <p className="text-sm text-muted-foreground max-w-sm">{message}</p>
    </div>
  );
}

/**
 * Les trois gestes d'une ligne, **et leur état**. Le grisé n'est pas
 * décoratif : il porte l'information qu'une colonne portait avant.
 */
function Actions({
  ligne,
  peutEcrire,
  enCours,
  onEditer,
  onInviter,
  onSynchroniser,
}: {
  ligne: Ligne;
  peutEcrire: boolean;
  enCours: boolean;
  onEditer: () => void;
  onInviter: () => void;
  onSynchroniser: () => void;
}) {
  const t = useTranslations("sis");

  if (!peutEcrire) return null;

  // Sans adresse personnelle, pas de canal : le bouton le dit avant le clic.
  const invitable = ligne.etatInvitation === "jamaisInvitee" && !!ligne.mailSecondaire;

  return (
    <div className="flex items-center justify-end gap-1">
      <button
        onClick={onInviter}
        disabled={!invitable}
        title={
          ligne.etatInvitation !== "jamaisInvitee"
            ? t("deja_invitee")
            : ligne.mailSecondaire
              ? t("inviter")
              : t("sans_canal")
        }
        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted disabled:opacity-40"
      >
        <Send className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">{t("inviter")}</span>
      </button>

      <button
        onClick={onSynchroniser}
        disabled={!ligne.aSynchroniser || enCours}
        title={ligne.aSynchroniser ? t("a_synchroniser") : t("deja_synchronisee")}
        className={cn(
          "inline-flex items-center gap-1 rounded-md border px-2 py-1.5 text-xs hover:bg-muted disabled:opacity-40",
          ligne.aSynchroniser ? "border-primary text-primary" : "border-border"
        )}
      >
        {enCours ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
        <span className="hidden lg:inline">{t("synchroniser")}</span>
      </button>

      <button
        onClick={onEditer}
        title={t("editer")}
        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs hover:bg-muted"
      >
        <Pencil className="w-3.5 h-3.5" />
        <span className="sr-only">{t("editer")}</span>
      </button>
    </div>
  );
}

function Carte({
  ligne,
  peutEcrire,
  enCours,
  onEditer,
  onInviter,
  onSynchroniser,
}: {
  ligne: Ligne;
  peutEcrire: boolean;
  enCours: boolean;
  onEditer: () => void;
  onInviter: () => void;
  onSynchroniser: () => void;
}) {
  const t = useTranslations("sis");

  return (
    <li className="rounded-md border border-border p-3">
      <div className="flex items-baseline gap-2">
        <span className="font-medium">{`${ligne.prenom} ${ligne.nom}`}</span>
        {ligne.statutCursus && <span className="text-xs text-muted-foreground">{ligne.statutCursus}</span>}
        {ligne.rangAdmission && (
          <span className="text-xs text-muted-foreground">{t("rang_court", { rang: ligne.rangAdmission })}</span>
        )}
        {ligne.titre && <span className="text-xs text-muted-foreground">{ligne.titre}</span>}
      </div>
      <div className="text-xs text-muted-foreground break-all">{ligne.email}</div>
      {ligne.matieres && <div className="mt-1 text-xs text-muted-foreground">{ligne.matieres}</div>}

      {ligne.telephone && (
        <a href={`tel:${ligne.telephone.replace(/\s/g, "")}`} className="mt-2 inline-flex items-center gap-1.5 text-sm">
          <Phone className="w-3.5 h-3.5" aria-hidden />
          {ligne.telephone}
        </a>
      )}

      <div className="mt-3">
        <Actions
          ligne={ligne}
          peutEcrire={peutEcrire}
          enCours={enCours}
          onEditer={onEditer}
          onInviter={onInviter}
          onSynchroniser={onSynchroniser}
        />
      </div>
    </li>
  );
}
