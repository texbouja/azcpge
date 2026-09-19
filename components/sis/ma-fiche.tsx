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
  rangConcours: string | null;
  groupeTp: string | null;
}

interface Attribut {
  nom: string;
  libelle: string;
  valeur: string | null;
}

export function MaFiche() {
  const t = useTranslations("sis");
  const [fiche, setFiche] = useState<{ personne: Personne | null; attributs: Attribut[]; roles: string[] } | null>(null);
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

  const lignes: Array<[string, string | null]> = [
    ["champ_nom", `${p.nom} ${p.prenom}`],
    ["champ_email", p.email],
    ["champ_mail_secondaire", p.mailSecondaire],
    ["champ_classe", p.classe],
    ["champ_rang", p.rangConcours],
    ["champ_groupe", p.groupeTp],
    ["champ_statut", t(`statut_${p.statut}`)],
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
