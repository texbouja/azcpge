"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { TexteDeMessage } from "@/components/fils/texte";
import { proposer } from "@/lib/lms/recherche-programme";

/**
 * **Le contenu du jour, tiré du programme** (chantier 0.25.1) — Sadik : « un
 * champ de recherche dont le contenu est offert par le corpus. L'utilisateur
 * commence la saisie, le système lui propose une complétion, il valide et il
 * peut recommencer avec une autre entrée. »
 *
 * Au-dessus, les notions du jour ; dessous, le champ. Une proposition se
 * valide au clavier (↑ ↓ Entrée) ou d'un toucher ; valider sans proposition
 * ajoute le texte tapé, tel quel — un TD, une correction, une classe que le
 * corpus ne couvre pas.
 */
export interface Notion {
  texte: string;
  programme?: string;
  chemin?: string[];
  genre?: "titre" | "notion";
}

interface EntreeDuProgramme {
  programme: string;
  genre: "titre" | "notion";
  texte: string;
  chemin: string[];
  mention: "limite" | "non_exigible" | null;
}

/** Le programme d'un cours, lu une fois par page. */
const programmes = new Map<string, Promise<EntreeDuProgramme[]>>();

function leProgramme(classeId: string, matiereId: string): Promise<EntreeDuProgramme[]> {
  const cle = `${classeId}|${matiereId}`;
  let p = programmes.get(cle);
  if (!p) {
    p = apiFetch(`/api/lms/programmes?classe=${encodeURIComponent(classeId)}&matiere=${encodeURIComponent(matiereId)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => (r.ok ? (((await r.json()) as { entrees: EntreeDuProgramme[] }).entrees ?? []) : []))
      .catch(() => []);
    programmes.set(cle, p);
  }
  return p;
}

export function ChampDeNotions({ classeId, matiereId, notions, onChange }: { classeId: string; matiereId: string; notions: Notion[]; onChange: (notions: Notion[]) => void }) {
  const t = useTranslations("lms");
  const [entrees, setEntrees] = useState<EntreeDuProgramme[]>([]);
  const [frappe, setFrappe] = useState("");
  const [actif, setActif] = useState(-1);
  const [ouvert, setOuvert] = useState(false);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivant = true;
    void leProgramme(classeId, matiereId).then((e) => vivant && setEntrees(e));
    return () => {
      vivant = false;
    };
  }, [classeId, matiereId]);

  const propositions = useMemo(() => proposer(entrees, frappe, 8), [entrees, frappe]);

  const ajouter = (n: Notion) => {
    onChange([...notions, n]);
    setFrappe("");
    setActif(-1);
    champ.current?.focus();
  };

  const valider = () => {
    const choisie = actif >= 0 ? propositions[actif] : null;
    if (choisie) return ajouter({ texte: choisie.texte, programme: choisie.programme, chemin: choisie.chemin, genre: choisie.genre });
    const libre = frappe.trim();
    if (libre) ajouter({ texte: libre });
  };

  const montrees = ouvert && frappe.trim() !== "" && propositions.length > 0;

  return (
    <div className="space-y-2">
      {notions.length > 0 && (
        <ol className="space-y-1">
          {notions.map((n, i) => (
            <li key={i} className="flex items-start gap-2 rounded-md border border-border px-2 py-1.5">
              <div className={cn("min-w-0 flex-1", n.genre === "titre" && "font-medium")}>
                <TexteDeMessage texte={n.texte} />
                {n.chemin && n.chemin.length > 0 && <p className="truncate text-xs text-muted-foreground">{n.chemin.join(" › ")}</p>}
              </div>
              <button type="button" onClick={() => onChange(notions.filter((_, j) => j !== i))} title={t("retirer")} className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      <div className="relative">
        <div className="flex items-center gap-2">
          <input
            ref={champ}
            value={frappe}
            onChange={(e) => {
              setFrappe(e.target.value);
              setActif(-1);
              setOuvert(true);
            }}
            onFocus={() => setOuvert(true)}
            onBlur={() => setOuvert(false)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && propositions.length) {
                e.preventDefault();
                setOuvert(true);
                setActif((a) => Math.min(a + 1, propositions.length - 1));
              } else if (e.key === "ArrowUp" && propositions.length) {
                e.preventDefault();
                setActif((a) => Math.max(a - 1, -1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                valider();
              } else if (e.key === "Escape") {
                setOuvert(false);
                setActif(-1);
              }
            }}
            role="combobox"
            aria-expanded={montrees}
            aria-autocomplete="list"
            placeholder={t("cahier_notion")}
            title={t("cahier_notion_aide")}
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={valider} disabled={!frappe.trim()} title={t("cahier_ajouter_notion")} className="rounded-md border border-border p-2 hover:bg-muted disabled:opacity-40">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        {montrees && (
          <ul role="listbox" className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-border bg-background shadow-lg">
            {propositions.map((p, i) => (
              <li
                key={`${p.programme}|${p.chemin.join("|")}|${p.texte}`}
                role="option"
                aria-selected={i === actif}
                // Garder le champ : le toucher ne doit pas le faire perdre avant le choix.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => ajouter({ texte: p.texte, programme: p.programme, chemin: p.chemin, genre: p.genre })}
                className={cn("cursor-pointer border-b border-border px-3 py-2 last:border-0", i === actif ? "bg-muted" : "hover:bg-muted/60")}
              >
                <div className={cn(p.genre === "titre" && "font-medium")}>
                  <TexteDeMessage texte={p.texte} />
                </div>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                  {p.chemin.length > 0 && <span className="truncate">{p.chemin[p.chemin.length - 1]}</span>}
                  {p.mention && <span className="rounded bg-amber-500/15 px-1 text-amber-700 dark:text-amber-400">{t(`cahier_mention_${p.mention}`)}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
