"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, AlertTriangle, Users, Plus } from "lucide-react";
import { FormulairePersonne } from "@/components/sis/formulaire-personne";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **L'écran Inscriptions — la liste des personnes du centre.**
 *
 * Deux dépôts se lisent côte à côte, et la colonne « compte » le dit : la base
 * SIS porte l'intention (qui le centre veut voir inscrit), l'annuaire porte le
 * fait (qui peut entrer). Un compte `muet` est un état **licite**, pas une
 * anomalie — l'inscription et l'activation sont deux gestes, et l'import de la
 * rentrée en produira beaucoup.
 */
interface Ligne {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  statut: string;
  etatInvitation: string;
  classe: string | null;
  annee: string | null;
  rangConcours: string | null;
  groupeTp: string | null;
  compte: "lie" | "muet" | "absent";
  roles: string[];
}

export function Inscriptions() {
  const t = useTranslations("sis");
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [peutEcrire, setPeutEcrire] = useState(false);
  const [formulaire, setFormulaire] = useState(false);
  const [rechargement, setRechargement] = useState(0);

  useEffect(() => {
    let vivant = true;

    (async () => {
      try {
        const reponse = await apiFetch("/api/sis/personnes", {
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
        // Ce que le bouton montre ; ce que la route autorise se revérifie de
        // toute façon côté serveur. Cacher ne fait pas interdire.
        setPeutEcrire(!!corps.peutEcrire);
      } catch {
        if (vivant) setErreur("indisponible");
      }
    })();

    return () => {
      vivant = false;
    };
  }, [rechargement]);

  const barre = peutEcrire ? (
    <div className="flex justify-end px-4 pt-4">
      <button
        onClick={() => setFormulaire(true)}
        className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
      >
        <Plus className="w-4 h-4" />
        {t("inscrire")}
      </button>
    </div>
  ) : null;

  const dialogue = formulaire ? (
    <FormulairePersonne
      onFerme={() => setFormulaire(false)}
      onInscrit={() => {
        setFormulaire(false);
        setLignes(null);
        setRechargement((n) => n + 1);
      }}
    />
  ) : null;

  if (erreur) {
    return (
      <Centre>
        <AlertTriangle className="w-10 h-10 text-yellow-500 mx-auto" />
        <p className="text-sm font-medium">{t(erreur)}</p>
      </Centre>
    );
  }

  if (!lignes) {
    return (
      <Centre>
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
      </Centre>
    );
  }

  if (lignes.length === 0) {
    return (
      <>
        {barre}
        <Centre>
          <Users className="w-10 h-10 text-muted-foreground mx-auto" />
          <p className="text-sm text-muted-foreground">{t("inscriptions_vide")}</p>
        </Centre>
        {dialogue}
      </>
    );
  }

  return (
    <div className="pb-4">
      {barre}
      {dialogue}
      <div className="p-4">
      {/* Un tableau déborde avant tout le reste : il défile seul plutôt que de
          pousser la page entière de côté sur téléphone. */}
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-muted-foreground">
            <tr>
              {["nom", "classe", "rang", "statut", "invitation", "compte"].map((colonne) => (
                <th key={colonne} className="text-start font-medium px-3 py-2 whitespace-nowrap">
                  {t(`colonne_${colonne}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((ligne) => (
              <tr key={ligne.id} className="border-t border-border hover:bg-muted/20">
                <td className="px-3 py-2">
                  <div className="font-medium">{ligne.nom} {ligne.prenom}</div>
                  <div className="text-xs text-muted-foreground">{ligne.email}</div>
                </td>
                <td className="px-3 py-2 whitespace-nowrap">{ligne.classe ?? "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap">{ligne.rangConcours ?? "—"}</td>
                <td className="px-3 py-2 whitespace-nowrap">{t(`statut_${ligne.statut}`)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{t(`invitation_${ligne.etatInvitation}`)}</td>
                <td className="px-3 py-2 whitespace-nowrap">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs",
                      ligne.compte === "lie" && "bg-primary/10 text-primary",
                      ligne.compte === "muet" && "bg-muted text-muted-foreground",
                      ligne.compte === "absent" && "bg-yellow-500/10 text-yellow-600"
                    )}
                  >
                    {t(`compte_${ligne.compte}`)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 text-center space-y-3">{children}</div>
  );
}
