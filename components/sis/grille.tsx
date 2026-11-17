"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Loader2, Plus, RefreshCw, Send, Upload, Users, X } from "lucide-react";
import { ChampDeFiltres, retenuPar, type Filtre } from "@/components/lms/champ-de-filtres";
import { correspond } from "@/lib/sis/filtre-texte";
import { CartePersonne, estInvitable, type CarteModifiee, type Classe, type Matiere } from "@/components/sis/carte-personne";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ImportFichier } from "@/components/import/import-fichier";
import { IMPORT_CANDIDATS, IMPORT_ELEVES } from "@/lib/import/declarations";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatDeLEcran, useFiltresDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Une grille de l'annuaire — une classe, les candidats, ou les enseignants.**
 *
 * Le même composant sert les trois : ce qui change est la **portée**, pas
 * l'écran. Les droits restent ceux d'`inscriptions` — une ligne de droits par
 * classe serait à refaire à chaque rentrée.
 *
 * **Une carte par personne** (chantier 0.13.2), la même au poste et au
 * téléphone : le tableau et la fenêtre d'édition sont partis. Les champs
 * s'éditent dans la carte dépliée ; **Enregistrer écrit toutes les cartes
 * modifiées**, d'un geste, et celles qui échouent restent à l'écran avec leur
 * erreur.
 *
 * **L'état vit dans les boutons.** *Inviter* grisé dit « déjà invitée »,
 * *Synchroniser* actif dit « l'annuaire ne l'a pas suivie ».
 */
const CRITERES_DE_GRILLE = ["classe", "statut", "nom", "matiere"] as const;
/** `texte` : ce qu'on a tapé, cherché mot à mot dans tout ce que la carte montre. */
type CritereDeGrille = (typeof CRITERES_DE_GRILLE)[number] | "texte";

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
  groupeColle?: string | null;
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
  /** Où en est son accès (0.18) : invitée, rejointe, refusée… */
  acces?: {
    etat: "a_inviter" | "refusee" | "invitee" | "expiree" | "rejoint";
    le: string | null;
    derniereConnexion: string | null;
    cause: string | null;
  };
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
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());
  /** Les personnes à inscrire, en tête de liste jusqu'à ce qu'elles soient écrites. */
  const [nouvelles, setNouvelles] = useState<string[]>([]);
  const [classesDispo, setClassesDispo] = useState<Classe[]>([]);
  const [matieresDispo, setMatieresDispo] = useState<Matiere[]>([]);
  /** Les cartes modifiées, par identifiant : ce qu'Enregistrer écrira. */
  const registre = useRef(new Map<string, CarteModifiee>());
  const [modifiees, setModifiees] = useState(0);
  const [enregistrement, setEnregistrement] = useState(false);
  const [aConfirmer, setAConfirmer] = useState<string[] | null>(null);
  const silencieux = useRef(false);
  const [rechargement, setRechargement] = useState(0);
  const [importer, setImporter] = useState(false);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [echec, setEchec] = useState<string | null>(null);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [invitationEnCours, setInvitationEnCours] = useState(false);
  const [compteRendu, setCompteRendu] = useState<Array<{ id: string; etat: string; code?: string }> | null>(null);
  // **Le filtre à critères cumulables**, celui des autres écrans : deux
  // critères se cumulent (MP2 et 5/2), deux valeurs d'un même critère
  // s'additionnent (MP1 ou MP2). Il se joue sur la grille chargée.
  // Filtres et statut vivent dans l'adresse : précédent et suivant les rouvrent (0.11.1).
  const [filtres, setFiltres] = useFiltresDeLEcran<CritereDeGrille>();
  /** Le statut d'accès (0.18) : à inviter, à relancer, rejointes. */
  const [acces, setAcces] = useEtatDeLEcran("acces");

  // Changer de grille vide la sélection : cocher dans MPSI1 puis inviter
  // depuis MP2 serait un geste qu'on n'a pas voulu. Au montage, rien ne
  // change : les filtres relus de l'adresse restent.
  const porteeVue = useRef(portee);
  useEffect(() => {
    if (porteeVue.current === portee) return;
    porteeVue.current = portee;
    setSelection(new Set());
    setCompteRendu(null);
    setFiltres([]);
    setOuvertes(new Set());
    setNouvelles([]);
  }, [portee, setFiltres]);

  useEffect(() => {
    (async () => {
      try {
        const [rc, rm] = await Promise.all([
          apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() }),
          apiFetch("/api/sis/matieres", { headers: getActiveAccountSlotHeaders() }),
        ]);
        if (rc.ok) setClassesDispo(((await rc.json()) as { classes: Classe[] }).classes ?? []);
        if (rm.ok) setMatieresDispo(((await rm.json()) as { matieres: Matiere[] }).matieres ?? []);
      } catch {
        // Sans classes, on inscrit sans classe : c'est un état licite.
      }
    })();
  }, []);

  useEffect(() => {
    let vivant = true;

    (async () => {
      // Après un enregistrement, la liste se relit sans se vider : les
      // cartes en erreur gardent ce qu'on y a saisi.
      if (!silencieux.current) setLignes(null);
      silencieux.current = false;
      setErreur(null);

      const parametres = new URLSearchParams();
      if (portee) parametres.set("portee", portee);
      if (acces) parametres.set("acces", acces);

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
  }, [rechargement, portee, acces]);

  // Relire sans vider : une carte en cours de saisie ne perd rien.
  const relire = useCallback(() => {
    silencieux.current = true;
    setRechargement((n) => n + 1);
  }, []);

  /**
   * **Inviter une personne et en inviter quarante est le même geste** : une
   * liste d'identifiants, longue d'un ou de quarante. Le compte rendu est
   * rendu ligne à ligne — une invitation qui échoue ne se perd pas dans un
   * « 39 sur 40 ».
   */
  /** Le nom d'une ligne, pour le compte rendu : `{nom}` n'était jamais donné. */
  const nomDe = (id: string) => {
    const l = (lignes ?? []).find((x) => x.id === id);
    return l ? `${l.prenom} ${l.nom}` : "—";
  };

  /**
   * **Réinitialiser** (0.15.3) : une personne entrée, une confirmation. Le
   * compte rendu dit si le lien est parti ; le mot de passe est retiré dès
   * avant l'envoi.
   */
  const [aReinitialiser, setAReinitialiser] = useState<string | null>(null);
  /** Les invitations à envoyer, en attente de l'avertissement (0.96) : un courrier ne se reprend pas. */
  const [aInviter, setAInviter] = useState<string[] | null>(null);
  const reinitialiser = async (id: string) => {
    setAReinitialiser(null);
    setInvitationEnCours(true);
    setCompteRendu(null);
    try {
      const r = await apiFetch(`/api/sis/personnes/${id}/reinitialisation`, { method: "POST", headers: getActiveAccountSlotHeaders() });
      const corps = (await r.json().catch(() => ({}))) as { error?: string };
      setCompteRendu([{ id, etat: r.ok ? "reinitialisee" : corps.error === "sans_adresse" ? "sans_adresse" : "reinitialisation_refusee" }]);
      relire();
    } catch {
      setEchec("indisponible");
    } finally {
      setInvitationEnCours(false);
    }
  };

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

  const aPreciser = t("cursus_a_preciser");
  const valeursDe = useCallback(
    (l: Ligne) => (critere: CritereDeGrille): string[] => {
      if (critere === "classe") return l.classe ? [l.classe] : [];
      if (critere === "statut") return l.statutCursus ? [l.statutCursus] : l.classe ? [aPreciser] : [];
      if (critere === "nom") return [`${l.prenom} ${l.nom}`];
      if (critere === "matiere") return l.matieres ? l.matieres.split(", ") : [];
      return [];
    },
    [aPreciser]
  );
  /** Les valeurs que la grille porte : un critère sans valeur ne se propose pas. */
  const valeursPossibles = useMemo(() => {
    const vues = new Map<string, Filtre<CritereDeGrille>>();
    for (const l of lignes ?? [])
      for (const critere of CRITERES_DE_GRILLE)
        for (const valeur of valeursDe(l)(critere)) vues.set(`${critere}|${valeur}`, { critere, valeur });
    const rang = (f: Filtre<CritereDeGrille>) => CRITERES_DE_GRILLE.findIndex((c) => c === f.critere);
    return [...vues.values()].sort((a, b) => rang(a) - rang(b) || a.valeur.localeCompare(b.valeur, "fr"));
  }, [lignes, valeursDe]);
  const visibles = useMemo(
    () =>
      (lignes ?? []).filter(
        (l) =>
          retenuPar(valeursDe(l), filtres.filter((f) => f.critere !== "texte")) &&
          filtres
            .filter((f) => f.critere === "texte")
            .every((f) => correspond(f.valeur, [l.prenom, l.nom, l.email, l.mailSecondaire, l.classe, l.statutCursus, l.telephone, l.matieres, l.titre, l.rangAdmission]))
      ),
    [lignes, filtres, valeursDe]
  );
  const cochees = useMemo(() => [...selection], [selection]);
  /** Dans la sélection, celles qu'on peut inviter ou relancer : jamais qui a rejoint. */
  const invitables = useMemo(
    () => cochees.filter((id) => {
      const l = lignes?.find((x) => x.id === id);
      return !!l && estInvitable(l);
    }),
    [cochees, lignes]
  );
  const basculer = (id: string) =>
    setSelection((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      return apres;
    });

  const basculerCarte = (id: string) =>
    setOuvertes((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      return apres;
    });

  // Une fonction par carte, stable : la carte s'inscrit et se retire par elle.
  const inscripteurs = useRef(new Map<string, (m: CarteModifiee | null) => void>());
  const inscripteur = (id: string) => {
    let f = inscripteurs.current.get(id);
    if (!f) {
      f = (m) => {
        if (m) registre.current.set(id, m);
        else registre.current.delete(id);
        setModifiees(registre.current.size);
      };
      inscripteurs.current.set(id, f);
    }
    return f;
  };

  /**
   * **Enregistrer, pour toutes les cartes modifiées.** Les reprises de
   * classes à un autre professeur s'annoncent d'abord, toutes ensemble ;
   * puis chaque carte s'écrit, et celles qui échouent restent marquées.
   */
  const enregistrerTout = async (confirme = false) => {
    const cartes = [...registre.current.values()];
    if (cartes.length === 0) return;
    if (!confirme) {
      const reprises = cartes.flatMap((c) => c.reprises());
      if (reprises.length > 0) return setAConfirmer(reprises);
    }
    setAConfirmer(null);
    setEnregistrement(true);
    let une = false;
    for (const carte of cartes) une = (await carte.enregistrer()) || une;
    setEnregistrement(false);
    if (une) {
      silencieux.current = true;
      setRechargement((n) => n + 1);
    }
  };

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
            <span className="text-sm font-normal text-muted-foreground sm:ms-2">{filtres.length ? `${visibles.length} / ${lignes.length}` : lignes.length}</span>
          )}
        </h2>

        <div className="w-full sm:w-80 sm:order-none order-last">
          <ChampDeFiltres valeurs={valeursPossibles} filtres={filtres} onChange={setFiltres} libelle={(c) => t(`grille_critere_${c}`)} indication={t("grille_filtre")} libre="texte" />
        </div>

        <select
          value={acces}
          onChange={(e) => setAcces(e.target.value)}
          aria-label={t("acces_filtre")}
          className="rounded-md border border-border bg-background px-2 py-2 text-sm"
        >
          <option value="">{t("acces_tous")}</option>
          <option value="a_inviter">{t("acces_filtre_a_inviter")}</option>
          <option value="a_relancer">{t("acces_filtre_a_relancer")}</option>
          <option value="rejoint">{t("acces_filtre_rejoint")}</option>
        </select>


        {peutEcrire && cochees.length > 0 && (
          <>
            <button
              onClick={() => setAInviter(invitables)}
              disabled={invitationEnCours || invitables.length === 0}
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
            >
              {invitationEnCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {t("inviter_lot", { nombre: invitables.length })}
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
            onClick={() => {
              const id = `nouvelle-${Date.now()}`;
              setNouvelles((n) => [id, ...n]);
            }}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("ajouter")}
          </button>
        )}

        {peutEcrire && (
          <button
            onClick={() => void enregistrerTout()}
            disabled={modifiees === 0 || enregistrement}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"
          >
            {enregistrement && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer_n", { n: modifiees })}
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
              {t(`invitation_resultat_${r.etat}`, { nom: nomDe(r.id) })}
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
        ) : visibles.length === 0 && nouvelles.length === 0 ? (
          <Vide icone={Users} message={filtres.length ? t("filtre_sans_resultat") : t("grille_vide")} />
        ) : (
          <ul className="space-y-1.5">
            {nouvelles.map((id) => (
              <CartePersonne
                key={id}
                ligne={null}
                portee={portee}
                ouverte
                peutEcrire={peutEcrire}
                classesDispo={classesDispo}
                matieresDispo={matieresDispo}
                statutImplicite={statutImplicite ?? (portee === "administration" || portee === "direction" ? portee : undefined)}
                classeImplicite={classeImplicite ?? undefined}
                cochee={false}
                onCocher={() => {}}
                enCours={false}
                onInviter={() => {}}
                onSynchroniser={() => {}}
                onModifiee={inscripteur(id)}
                onEcrite={() => setNouvelles((n) => n.filter((x) => x !== id))}
              />
            ))}
            {visibles.map((ligne) => (
              <CartePersonne
                key={ligne.id}
                ligne={ligne}
                portee={portee}
                ouverte={ouvertes.has(ligne.id)}
                onBasculer={() => basculerCarte(ligne.id)}
                peutEcrire={peutEcrire}
                classesDispo={classesDispo}
                matieresDispo={matieresDispo}
                cochee={selection.has(ligne.id)}
                onCocher={() => basculer(ligne.id)}
                enCours={enCours === ligne.id}
                onInviter={() => setAInviter([ligne.id])}
                onReinitialiser={() => setAReinitialiser(ligne.id)}
                onSynchroniser={() => synchroniser([ligne.id])}
                onModifiee={inscripteur(ligne.id)}
                onEcrite={() => {}}
                onSortie={() => setLignes((l) => l?.filter((x) => x.id !== ligne.id) ?? l)}
              />
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        isOpen={aReinitialiser !== null}
        onClose={() => setAReinitialiser(null)}
        onConfirm={() => aReinitialiser && void reinitialiser(aReinitialiser)}
        title={t("reinitialiser_titre", { nom: aReinitialiser ? nomDe(aReinitialiser) : "" })}
        message={t("reinitialiser_message")}
        confirmText={t("reinitialiser")}
        variant="destructive"
      />

      <ConfirmDialog
        isOpen={aInviter !== null}
        onClose={() => setAInviter(null)}
        onConfirm={() => {
          const ids = aInviter ?? [];
          setAInviter(null);
          void inviter(ids);
        }}
        title={aInviter && aInviter.length === 1 ? t("inviter_avertir_titre", { nom: nomDe(aInviter[0]) }) : t("inviter_lot_avertir_titre", { nombre: aInviter?.length ?? 0 })}
        message={t(aInviter && aInviter.length === 1 ? "inviter_avertir" : "inviter_lot_avertir")}
        confirmText={t("inviter")}
      />

      {/* **L'effet large s'annonce.** Enregistrer retire ces classes à ceux
          qui les tiennent ; la fenêtre les nomme, un par ligne. */}
      <ConfirmDialog
        isOpen={aConfirmer !== null}
        onClose={() => setAConfirmer(null)}
        onConfirm={() => void enregistrerTout(true)}
        title={t("transfert_titre")}
        message={(aConfirmer ?? []).join("\n")}
        confirmText={t("transfert_confirmer")}
      />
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
