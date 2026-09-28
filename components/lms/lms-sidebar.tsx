"use client";

import { useCallback, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * **La barre latérale du LMS — au code visuel de Bulwark**, comme celle du
 * SIS : sections pliables, chevron, libellé `text-sm font-semibold`. Ce qui
 * change d'un rôle à l'autre, c'est ce qu'on y monte, pas sa forme.
 */
export interface EntreeLms {
  href: string;
  libelle: string;
  badge?: number;
}

export interface SectionLms {
  id: string;
  titre: string;
  entrees: EntreeLms[];
  /** Repliée à l'ouverture — les années passées. */
  repliee?: boolean;
}

export interface LmsSidebarProps {
  sections: SectionLms[];
  cheminActif: string;
  onChoisir?: () => void;
  ariaLabel: string;
}

export function LmsSidebar({ sections, cheminActif, onChoisir, ariaLabel }: LmsSidebarProps) {
  // L'état de pliage vit dans l'onglet, comme au SIS.
  const [bascules, setBascules] = useState<Record<string, boolean>>({});
  const basculer = useCallback((id: string) => {
    setBascules((etat) => ({ ...etat, [id]: !etat[id] }));
  }, []);

  return (
    <nav aria-label={ariaLabel} data-tour="lms-barre" className="flex-1 overflow-y-auto py-2">
      {sections.map((section, rang) => {
        const ouvert = bascules[section.id] ? !!section.repliee : !section.repliee;

        return (
          <div key={section.id} data-tour={`lms-section-${section.id}`}>
            <button
              onClick={() => basculer(section.id)}
              data-section-name={section.id}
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
              <span className="ms-1.5 text-sm font-semibold text-foreground truncate">{section.titre}</span>
            </button>

            {ouvert &&
              section.entrees.map((entree) => {
                const actif = entree.href === cheminActif;

                return (
                  <Link
                    key={entree.href}
                    href={entree.href}
                    onClick={onChoisir}
                    aria-current={actif ? "page" : undefined}
                    className={cn(
                      "w-full flex items-center gap-2 py-1.5 pe-2 ps-7 text-sm rounded-sm transition-colors",
                      actif
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    <span className="truncate">{entree.libelle}</span>
                    {entree.badge !== undefined && entree.badge > 0 && (
                      <span className="ms-auto text-xs tabular-nums text-muted-foreground">{entree.badge}</span>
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
