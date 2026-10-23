"use client";

import { useCallback, useEffect, useState } from "react";
import { HistoriqueAssistance } from "@/components/identite/voir-comme";
import { useTranslations } from "next-intl";
import { Loader2, AlertTriangle, UserRound } from "lucide-react";
import { blocTipe, Fiche, type DonneeDeFiche, type SuiviDeFiche } from "@/components/sis/fiche";
import type { SectionTipe } from "@/lib/sis/tipe-suivi";
import { Reclamation } from "@/components/sis/reclamation";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

/**
 * **Ma fiche — ce que le centre sait de soi.**
 *
 * La route ne prend aucun identifiant : la personne se déduit du compte qui
 * demande. L'écran n'a donc rien à passer, et rien à se tromper de passer.
 *
 * Le mot de passe et la double authentification ne sont pas ici : ils vivent
 * dans les réglages du compte, où Bulwark les tient déjà. Les redoubler
 * donnerait deux endroits pour la même chose, dont un finirait par mentir.
 */
interface Personne {
  email: string;
  prenom: string;
  nom: string;
  statut: string;
  etatInvitation: string;
  mailSecondaire: string | null;
  classe: string | null;
  annee: string | null;
  statutCursus: string | null;
  groupeTp: string | null;
  groupeColle: string | null;
  /** Le titre officiel, pour qui en porte un — déduit de sa fonction. */
  titre: string | null;
  /** `eleve` | `enseignant` | `administration` — ce qui décide de ce qu'on lit. */
  nature: string;
}

/** Une matière enseignée, et la classe où elle l'est. */
interface Affectation {
  matiere: string;
  classe: string;
}

interface Attribut {
  nom: string;
  libelle: string;
  valeur: string | null;
}

export function MaFiche() {
  const t = useTranslations("sis");
  const [fiche, setFiche] = useState<{
    personne: Personne | null;
    affectations: Affectation[];
    attributs: Attribut[];
    suivi: SuiviDeFiche | null;
    tipe?: SectionTipe | null;
    roles: string[];
  } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  /** La réclamation ouverte en fenêtre : l'adresse de son fil. */
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const reponse = await apiFetch("/api/sis/moi", { headers: getActiveAccountSlotHeaders() });
        if (!vivant) return;

        if (!reponse.ok) {
          setErreur(reponse.status === 404 ? "sans_acces" : "indisponible");
          return;
        }

        setFiche(await reponse.json());
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, []);

  if (erreur) {
    return (
      <Centre>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t(erreur)}</p>
      </Centre>
    );
  }

  if (!fiche) {
    return (
      <Centre>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
      </Centre>
    );
  }

  if (!fiche.personne) {
    // `sisadmin@` et les comptes de recette n'ont pas de ligne « personne » :
    // ce n'est pas un refus, c'est une fiche vide.
    return (
      <Centre>
        <UserRound className="w-10 h-10 text-muted-foreground mx-auto" />
        <p className="text-sm text-muted-foreground">{t("fiche_sans_personne")}</p>
      </Centre>
    );
  }

  const p = fiche.personne;

  // **Chacun lit ce qui le concerne.** Une classe n'a pas de sens pour qui
  // enseigne ou administre, et la leur montrer vide n'informe personne. Un
  // enseignant vient chercher ce qu'il enseigne et où ; l'administration, son
  // titre.
  const scolaire = p.nature === "eleve";

  /**
   * **Ce que le centre sait de moi, dans le composant partagé** — le même que
   * la carte d'un élève dans *Classes* (chantier 0.12). Les champs vides ne
   * s'y montrent pas : la fiche n'a pas à énumérer ce qu'on ignore de nous.
   */
  /**
   * **Le statut est le sous-titre du nom**, plus une ligne de tableau : pour
   * un élève son `1/2` ou `3/2`, pour les autres leur titre — un superStaff
   * lit « Direction pédagogique », pas le mot de vocabulaire qui le range
   * avec ceux dont ce n'est pas la fonction.
   */
  // `p.statut` dit la **nature** (élève, enseignant) ; `p.statutCursus` dit le
  // statut de l'élève (`1/2`, `3/2`). Les confondre affichait « eleve » en
  // sous-titre d'un élève.
  const statut = scolaire ? p.statutCursus : (p.titre ?? t(`statut_${p.statut}`));

  /**
   * **« Classe » remplace l'année de cycle** (23 sept. 2026) : un élève y lit
   * la sienne, un enseignant celles où il intervient, et le reste du centre
   * n'en a pas — le bloc disparaît alors de lui-même.
   */
  const classes = scolaire
    ? p.classe
    : [...new Set(fiche.affectations.map((a) => a.classe))].join(", ") || null;

  const scolarite: DonneeDeFiche[] = [
    { libelle: t("champ_classe"), valeur: classes },
    ...(scolaire
      ? [
          { libelle: t("champ_groupe"), valeur: p.groupeTp },
          { libelle: t("champ_groupe_colle"), valeur: p.groupeColle },
        ]
      : []),
  ];

  /** Ce qu'un enseignant vient chercher : ce qu'il enseigne, et où. */
  const enseignement: DonneeDeFiche[] = [
    ...new Map(fiche.affectations.map((a) => [a.matiere, ""])).keys(),
  ].map((matiere) => ({
    libelle: matiere,
    valeur: fiche.affectations
      .filter((a) => a.matiere === matiere)
      .map((a) => a.classe)
      .join(", "),
  }));

  const telephone = fiche.attributs.find((a) => a.nom === "telephone")?.valeur ?? null;

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-4">
      <h2 className="text-base font-semibold">{`${p.prenom} ${p.nom}`}</h2>

      <Fiche
        contact={{ email: p.email, telephone, mailSecondaire: p.mailSecondaire }}
        blocs={[
          { titre: t("classes_section_scolarite"), donnees: scolarite },
          ...(fiche.tipe ? [blocTipe(fiche.tipe, t)] : []),
          { titre: t("champ_affectations"), donnees: enseignement },
          {
            titre: t("classes_section_champs"),
            donnees: fiche.attributs
              .filter((a) => a.nom !== "telephone")
              .map((a) => ({ libelle: a.libelle, valeur: a.valeur })),
          },
        ]}
        suivi={fiche.suivi}
        usage="relire"
        statut={statut}
        reclamer={scolaire ? ({ nature, objetId }) => setOuverte(`/api/sis/reclamations/objet?nature=${nature}&objet=${encodeURIComponent(objetId)}`) : undefined}
      />

      {scolaire && <MesReclamations ouvrir={(id) => setOuverte(`/api/sis/reclamations/${id}`)} version={version} />}

      {/* **Voir comme** (0.16) : qui a regardé mon compte, et quand. */}
      <HistoriqueAssistance />

      {ouverte && <Reclamation adresse={ouverte} onFerme={() => setOuverte(null)} onChange={() => setVersion((v) => v + 1)} />}

      <p className="text-xs text-muted-foreground">{t("fiche_securite_ailleurs")}</p>
    </div>
  );
}

interface MaReclamation {
  id: string;
  libelle: string;
  etat: "ouverte" | "close";
  creeLe: string;
}

/** **Mes réclamations** (0.23) — ouvertes d'abord ; rien, s'il n'y en a pas. */
function MesReclamations({ ouvrir, version }: { ouvrir: (id: string) => void; version: number }) {
  const t = useTranslations("sis");
  const [liste, setListe] = useState<MaReclamation[]>([]);
  const charger = useCallback(async () => {
    const r = await apiFetch("/api/sis/reclamations", { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    if (r?.ok) setListe(((await r.json()) as { reclamations: MaReclamation[] }).reclamations);
  }, []);
  useEffect(() => {
    void charger();
  }, [charger, version]);
  if (!liste.length) return null;
  return (
    <section className="space-y-2 rounded-lg border border-border p-3">
      <h3 className="text-sm font-semibold">{t("reclamations")}</h3>
      <ul className="space-y-1">
        {liste.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => ouvrir(r.id)} className="flex w-full flex-wrap items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted">
              <span className="min-w-0 flex-1 truncate">{r.libelle}</span>
              <span className="tabular-nums text-xs text-muted-foreground">{`${r.creeLe.slice(8, 10)}/${r.creeLe.slice(5, 7)}`}</span>
              <span className={cn("rounded px-1.5 py-0.5 text-xs", r.etat === "ouverte" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" : "bg-muted text-muted-foreground")}>
                {t(`reclamation_${r.etat}`)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">{children}</div>;
}
