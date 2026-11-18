"use client";

import { useCallback, useState } from "react";
import { Archive, BookOpenText, ScrollText, BookOpenCheck, ChevronDown, GraduationCap, Landmark, Megaphone, MessageSquareQuote, Mic, FileCode2, Library, PenLine, ChevronRight, ClipboardCheck, ClipboardList, FolderOpen, ListChecks, Newspaper, NotebookPen, Settings, Share2, Users, UsersRound, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { classeDEntreeRepliee, SANS_TEINTE, TEINTES, type Teinte } from "@/components/layout/barre-repliable";
import { useSettingsStore } from "@/stores/settings-store";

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
  /** Repliée (0.02.8) : les marques seules, une section par filet. */
  repliee?: boolean;
}

/**
 * **La marque d'une entrée** (0.02.8) — ce qui reste d'elle quand la barre
 * est repliée. Un cours a la teinte de sa matière ; les écrans du LMS ont une
 * icône. Lue sur l'adresse, que la barre connaît déjà.
 */
const TEINTE_DE_LA_MATIERE: Record<string, Teinte> = {
  mathematiques: "bleu",
  physique: "violet",
  chimie: "emeraude",
  francais: "rose",
  anglais: "ambre",
  culture_arabe_et_traduction: "orange",
  informatique: "cyan",
  sciences_de_l_ingenieur: "cyan",
};

const ICONES: Array<[RegExp, LucideIcon, Teinte]> = [
  // Le Mur (0.60) : chaque écran a la sienne ; les témoignages, la teinte de leur matière.
  [/^\/mur\/annonces/, Megaphone, "orange"],
  [/^\/mur\/programmes/, Landmark, "emeraude"],
  [/^\/mur\/articles/, Newspaper, "violet"],
  [/^\/mur\/tutoriels/, GraduationCap, "cyan"],
  [/^\/lms\/annonces/, Megaphone, "ambre"],
  [/^\/lms\/blog/, BookOpenText, "ambre"],
  [/^\/lms\/programmes/, ScrollText, "ambre"],
  [/^\/lms\/colles\/programme/, ListChecks, "rose"],
  [/^\/lms\/colles\/banque/, Library, "rose"],
  [/^\/lms\/editeurs\/markdown/, FileCode2, "violet"],
  [/^\/lms\/editeurs\//, PenLine, "violet"],
  [/^\/lms\/colles/, ClipboardCheck, "rose"],
  [/^\/lms\/simulations/, Mic, "rose"],
  [/^\/lms\/publications/, Newspaper, "bleu"],
  [/^\/lms\/cahier/, NotebookPen, "violet"],
  // Les quiz (0.68.1) : un cours a sa matière en monogramme ; une activité, la marque des activités.
  [/^\/lms\/quiz\/activite\//, UsersRound, "emeraude"],
  [/^\/lms\/quiz/, ClipboardList, "orange"],
  [/^\/lms\/espace\//, FolderOpen, "cyan"],
  [/^\/lms\/activites/, Users, "emeraude"],
  [/^\/lms\/archives/, Archive, "ardoise"],
  [/^\/lms\/activite\//, UsersRound, "emeraude"],
  [/^\/lms\/partages/, Share2, "cyan"],
  [/^\/lms\/administration/, Settings, "ardoise"],
];

/** `Mathématiques` → `Ma` ; `Culture arabe et traduction` → `CA` ; `Sciences de l’ingénieur` → `SI`. */
export function monogramme(matiere: string): string {
  // L'élision ne compte pas : « l’ingénieur » commence par un i.
  const mots = matiere.split(/\s+/).map((m) => m.replace(/^[ldLD][’']/, '')).filter((m) => m.length > 2);
  return mots.length >= 2 ? (mots[0][0] + mots[1][0]).toUpperCase() : matiere.slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

/** Le cours d'une adresse : sa classe et sa matière ; `null` hors cours. */
const coursDe = (href: string) => {
  const m = /^\/lms\/(?:quiz\/)?cours\/([^/]+)\/([^/]+)/.exec(href);
  return m ? { matiereId: m[2] } : null;
};

export function LmsSidebar({ sections, cheminActif, onChoisir, ariaLabel, repliee = false }: LmsSidebarProps) {
  const enCouleur = useSettingsStore((s) => s.colorfulSidebarIcons);
  const teinte = (t: Teinte) => (enCouleur ? TEINTES[t] : SANS_TEINTE);

  /**
   * La marque d'une entrée. Un cours : sa matière en monogramme — ou, quand
   * toute la section est d'une seule matière (un professeur dans plusieurs
   * classes), sa classe, qui seule les distingue.
   */
  const marque = (entree: EntreeLms, section: SectionLms, taille: "petite" | "grande") => {
    const cours = coursDe(entree.href);
    if (cours) {
      const [classe, matiere] = entree.libelle.includes(" · ") ? entree.libelle.split(" · ") : [null, entree.libelle];
      const uneMatiere = new Set(section.entrees.map((e) => coursDe(e.href)?.matiereId)).size === 1 && section.entrees.length > 1;
      const texte = taille === "grande" && uneMatiere && classe ? classe : monogramme(matiere);
      return (
        <span
          aria-hidden
          className={cn(
            "inline-flex flex-shrink-0 items-center justify-center rounded font-semibold leading-none",
            taille === "grande" ? "h-6 min-w-6 px-0.5 text-[10px]" : "h-5 w-5 text-[9px]",
            teinte(TEINTE_DE_LA_MATIERE[cours.matiereId] ?? "ardoise").fond
          )}
        >
          {texte}
        </span>
      );
    }
    const sujets = /^\/mur\/sujets\/([^/]+)/.exec(entree.href);
    if (sujets) return <BookOpenCheck aria-hidden className={cn("w-4 h-4 flex-shrink-0", teinte(TEINTE_DE_LA_MATIERE[sujets[1]] ?? "ardoise").texte)} />;
    const temoignages = /^\/mur\/temoignages\/([^/]+)/.exec(entree.href);
    if (temoignages) return <MessageSquareQuote aria-hidden className={cn("w-4 h-4 flex-shrink-0", teinte(TEINTE_DE_LA_MATIERE[temoignages[1]] ?? "ardoise").texte)} />;
    const [, Icone, t] = ICONES.find(([motif]) => motif.test(entree.href)) ?? [null, UsersRound, "ardoise" as Teinte];
    return <Icone aria-hidden className={cn("w-4 h-4 flex-shrink-0", teinte(t).texte)} />;
  };



  // L'état de pliage vit dans l'onglet, comme au SIS.
  const [bascules, setBascules] = useState<Record<string, boolean>>({});
  const basculer = useCallback((id: string) => {
    setBascules((etat) => ({ ...etat, [id]: !etat[id] }));
  }, []);

  if (repliee) {
    return (
      <nav aria-label={ariaLabel} data-tour="lms-barre" className="flex-1 overflow-y-auto overflow-x-hidden py-2">
        {sections.map((section, rang) => (
          <div key={section.id} data-tour={`lms-section-${section.id}`} className={cn(rang > 0 && "mt-2 border-t border-border pt-2")}>
            {section.entrees.map((entree) => {
              const actif = entree.href === cheminActif;
              const nom = section.id.startsWith("classe-") ? `${section.titre} · ${entree.libelle}` : entree.libelle;
              return (
                <Link key={entree.href} href={entree.href} title={nom} aria-label={nom} aria-current={actif ? "page" : undefined} className={classeDEntreeRepliee(actif)}>
                  {marque(entree, section, "grande")}
                  {entree.badge !== undefined && entree.badge > 0 && <span className="absolute end-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    );
  }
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
                      "w-full flex items-center gap-2 py-1.5 pe-2 ps-6 text-sm rounded-sm transition-colors",
                      actif
                        ? "bg-primary/10 text-primary font-medium"
                        : "text-muted-foreground hover:bg-muted/40 hover:text-foreground"
                    )}
                  >
                    {marque(entree, section, "petite")}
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
