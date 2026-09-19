"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, AlertTriangle, UserRound } from "lucide-react";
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

  const lignes: Array<[string, string | null]> = [
    // « Prénom NOM », la convention du centre — la même qu'en base et dans
    // l'annuaire.
    ["champ_nom", `${p.prenom} ${p.nom}`],
    ["champ_email", p.email],
    ["champ_mail_secondaire", p.mailSecondaire],
    // **Le titre l'emporte sur le mot de vocabulaire** : un superStaff lit
    // « Direction pédagogique », pas « Administration », qui le rangerait avec
    // ceux dont ce n'est pas la fonction.
    ["champ_statut", p.titre ?? t(`statut_${p.statut}`)],
    ...(scolaire
      ? ([
          ["champ_classe", p.classe],
          ["champ_statut_cursus", p.statutCursus],
          ["champ_groupe", p.groupeTp],
        ] as Array<[string, string | null]>)
      : []),
    ["colonne_invitation", t(`invitation_${p.etatInvitation}`)],
  ];

  return (
    <div className="max-w-2xl mx-auto p-4 space-y-6">
      <section className="rounded-md border border-border overflow-hidden">
        <h2 className="border-b border-border bg-muted/40 px-3 py-2 text-sm font-semibold">
          {t("ecran_fiche")}
        </h2>
        <dl className="divide-y divide-border">
          {lignes.map(([cle, valeur]) => (
            <div key={cle} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-4">
              <dt className="w-48 shrink-0 text-xs text-muted-foreground sm:pt-0.5">{t(cle)}</dt>
              <dd className="text-sm">{valeur || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>

      {fiche.affectations.length > 0 && (
        <section className="rounded-md border border-border overflow-hidden">
          <h2 className="border-b border-border bg-muted/40 px-3 py-2 text-sm font-semibold">
            {t("champ_affectations")}
          </h2>
          <dl className="divide-y divide-border">
            {[...new Map(fiche.affectations.map((a) => [a.matiere, [] as string[]])).keys()].map((matiere) => (
              <div key={matiere} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-4">
                <dt className="w-48 shrink-0 text-xs text-muted-foreground sm:pt-0.5">{matiere}</dt>
                <dd className="text-sm">
                  {fiche.affectations
                    .filter((a) => a.matiere === matiere)
                    .map((a) => a.classe)
                    .join(", ")}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {fiche.attributs.length > 0 && (
        <section className="rounded-md border border-border overflow-hidden">
          <h2 className="border-b border-border bg-muted/40 px-3 py-2 text-sm font-semibold">
            {t("fiche_attributs")}
          </h2>
          <dl className="divide-y divide-border">
            {fiche.attributs.map((a) => (
              <div key={a.nom} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:gap-4">
                <dt className="w-48 shrink-0 text-xs text-muted-foreground sm:pt-0.5">{a.libelle}</dt>
                <dd className="text-sm">{a.valeur || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <p className="text-xs text-muted-foreground">{t("fiche_securite_ailleurs")}</p>
    </div>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">{children}</div>;
}
