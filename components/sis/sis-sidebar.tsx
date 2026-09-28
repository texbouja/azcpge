"use client";

import { useCallback, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { cleDeVisite, type EcranSis, type ThemeSis } from "@/components/sis/nomenclature";

/**
 * **La barre latérale du SIS — au code visuel de Bulwark.**
 *
 * Les modules dont l'usage est le plus proche du SIS, Mail et Contacts,
 * portent leurs écrans dans une barre latérale à sections pliables, pas dans
 * une barre de menu. Un module maison qui invente sa navigation se signale
 * comme pièce rapportée : le motif est donc repris tel quel de
 * `components/layout/sidebar.tsx` — chevron, libellé `text-sm font-semibold`,
 * filet de séparation entre les sections repliées.
 *
 * Les thèmes viennent de cpgesis, qui les a éprouvés (plan 0.02, § 4bis). La
 * règle qui les accompagnait se reprend avec eux : **tout écran qu'un rôle
 * peut servir apparaît ici**. Cacher ne fait pas interdire — le garde vérifie
 * derrière — mais rien ne s'y promet qui n'existe pas.
 */
export interface SisSidebarProps {
  themes: ThemeSis[];
  /**
   * Le chemin de la grille regardée. **C'est lui qui distingue les entrées**,
   * pas l'identifiant d'écran : neuf classes et deux groupes partagent l'écran
   * `inscriptions`, et s'en servir les rendrait toutes actives à la fois.
   */
  cheminActif: string;
  /** Sur téléphone, refermer le panneau après un choix. */
  onChoisir?: () => void;
}

export function SisSidebar({ themes, cheminActif, onChoisir }: SisSidebarProps) {
  const t = useTranslations("sis");

  // L'état de pliage vit dans l'onglet : un thème replié le reste pendant la
  // visite, et repart ouvert à la suivante — comme les sections de Bulwark
  // dont l'état ne survit pas non plus à un compte qui change.
  const [replies, setReplies] = useState<Record<string, boolean>>({});
  const basculer = useCallback((id: string) => {
    setReplies((etat) => ({ ...etat, [id]: !etat[id] }));
  }, []);

  return (
    <nav aria-label={t("title")} data-tour="sis-barre" className="flex-1 overflow-y-auto py-2">
      {themes.map((theme, rang) => {
        const ouvert = !replies[theme.id];

        return (
          <div key={theme.id}>
            <button
              onClick={() => basculer(theme.id)}
              data-section-name={theme.id}
              data-expanded={ouvert ? "true" : "false"}
              className={cn(
                "group w-full flex items-center px-3 pb-1 select-none rounded-sm",
                "hover:bg-muted/40 transition-colors",
                rang === 0 ? "pt-3" : "pt-5"
              )}
            >
              {ouvert ? (
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              )}
              <span className="ms-1.5 text-sm font-semibold text-foreground truncate">
                {t(`theme_${theme.id}`)}
              </span>
            </button>

            {ouvert &&
              theme.ecrans.map((ecran: EcranSis) => {
                const Icone = ecran.icone;
                const actif = ecran.href === cheminActif;

                return (
                  <Link
                    key={ecran.href}
                    href={ecran.href}
                    onClick={onChoisir}
                    data-tour={`sis-ecran-${cleDeVisite(ecran)}`}
                    aria-current={actif ? "page" : undefined}
                    className={cn(
                      "w-full flex items-center gap-2 py-1.5 pe-2 text-sm rounded-sm transition-colors",
                      "ps-7",
                      actif
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <Icone className="w-4 h-4 flex-shrink-0" />
                    <span className="truncate">
                      {ecran.libelle ?? t(ecran.intitule ?? `ecran_${ecran.id}`)}
                    </span>
                    {ecran.badge !== undefined && (
                      <span className="ms-auto text-xs tabular-nums text-muted-foreground">{ecran.badge}</span>
                    )}
                  </Link>
                );
              })}
          </div>
        );
      })}
    </nav>
  );
}
