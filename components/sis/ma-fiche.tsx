"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, AlertTriangle, UserRound } from "lucide-react";
import { Fiche, type DonneeDeFiche, type SuiviDeFiche } from "@/components/sis/fiche";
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
    roles: string[];
  } | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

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
  const identite: DonneeDeFiche[] = [
    // « Prénom NOM », la convention du centre — la même qu'en base.
    { libelle: t("champ_nom"), valeur: `${p.prenom} ${p.nom}` },
    // **Le titre l'emporte sur le mot de vocabulaire** : un superStaff lit
    // « Direction pédagogique », pas « Administration ».
    { libelle: t("champ_statut"), valeur: p.titre ?? t(`statut_${p.statut}`) },
    { libelle: t("colonne_invitation"), valeur: t(`invitation_${p.etatInvitation}`) },
  ];

  // Une classe n'a pas de sens pour qui enseigne ou administre.
  const scolarite: DonneeDeFiche[] = scolaire
    ? [
        { libelle: t("champ_classe"), valeur: p.classe },
        { libelle: t("champ_statut_cursus"), valeur: p.statutCursus },
        { libelle: t("champ_groupe"), valeur: p.groupeTp },
      ]
    : [];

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
          { titre: t("ecran_fiche"), donnees: identite },
          { titre: t("classes_section_scolarite"), donnees: scolarite },
          { titre: t("champ_affectations"), donnees: enseignement },
          {
            titre: t("classes_section_champs"),
            donnees: fiche.attributs
              .filter((a) => a.nom !== "telephone")
              .map((a) => ({ libelle: a.libelle, valeur: a.valeur })),
          },
        ]}
        suivi={fiche.suivi}
      />

      <p className="text-xs text-muted-foreground">{t("fiche_securite_ailleurs")}</p>
    </div>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">{children}</div>;
}
