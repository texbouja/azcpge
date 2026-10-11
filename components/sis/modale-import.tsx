"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ColonneDecrite } from "@/lib/import/lecture";
import { Superposition } from "@/components/sis/superposition";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";

/**
 * **Dire le fichier avant de le demander** (chantier 0.22.3) — la modale
 * commune des imports. Ce que le fichier est, ses colonnes et un exemple ;
 * puis *Choisir le fichier*, qui la ferme. Les colonnes ont la forme des
 * champs déclarés (0.13) : un import les passe telles quelles.
 */
export function ModaleImport({
  titre,
  accept,
  fichier,
  colonnes,
  exemple,
  onFichier,
  onFerme,
}: {
  titre: string;
  /** Ce que le sélecteur de fichier accepte : `.xlsx`, `.csv,.xlsx`. */
  accept: string;
  /** Ce qu'est le fichier, en données : `[intitulé, valeur]`. */
  fichier: Array<[string, string]>;
  colonnes: ColonneDecrite[];
  /** La première ligne est l'en-tête. */
  exemple: string[][];
  onFichier: (f: File) => void;
  onFerme: () => void;
}) {
  const t = useTranslations("sis");
  const choisir = useRef<HTMLInputElement>(null);
  const [entete, ...lignes] = exemple;

  return (
    <Superposition>
      <div className="flex w-full max-w-3xl max-h-full flex-col rounded-lg bg-background border border-border shadow-lg">
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{titre}</h2>
        </header>

        {/* Seul le corps défile : sur téléphone, *Choisir le fichier* reste à l'écran. */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {fichier.map(([intitule, valeur]) => (
              <div key={intitule} className="contents">
                <dt className="text-muted-foreground">{intitule}</dt>
                <dd className="min-w-0">{valeur}</dd>
              </div>
            ))}
          </dl>

          <section className="space-y-1">
            <h3 className="text-xs font-semibold text-muted-foreground">{t("import_colonnes")}</h3>
            <ul className="divide-y divide-border rounded-md border border-border text-sm">
              {colonnes.map((c) => (
                <li key={c.entete} className="grid grid-cols-[minmax(7rem,auto)_1fr] gap-x-3 gap-y-0.5 px-3 py-1.5 sm:grid-cols-[10rem_1fr_auto]">
                  <span className="font-medium">
                    {c.entete}
                    {c.alias?.length ? <span className="block text-xs font-normal text-muted-foreground">{c.alias.join(", ")}</span> : null}
                  </span>
                  <span className="min-w-0 text-xs text-muted-foreground">{c.valeurs}</span>
                  <span
                    className={cn(
                      "col-start-2 justify-self-start rounded px-1.5 py-0.5 text-[11px] sm:col-start-3 sm:justify-self-end",
                      c.obligatoire ? "bg-primary/10 text-primary" : "text-muted-foreground"
                    )}
                  >
                    {t(c.obligatoire ? "import_obligatoire" : "import_facultative")}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {entete && (
            <section className="space-y-1">
              <h3 className="text-xs font-semibold text-muted-foreground">{t("import_exemple")}</h3>
              <div className="overflow-x-auto rounded-md border border-border">
                <table className="text-xs">
                  <thead className="bg-muted/40">
                    <tr>
                      {entete.map((e, i) => (
                        <th key={i} className="whitespace-nowrap border-e border-border px-2 py-1 text-start font-medium last:border-e-0">
                          {e}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lignes.map((l, i) => (
                      <tr key={i} className="border-t border-border">
                        {l.map((c, j) => (
                          <td key={j} className="whitespace-nowrap border-e border-border px-2 py-1 tabular-nums last:border-e-0">
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-border px-4 py-3">
          <input
            ref={choisir}
            type="file"
            accept={accept}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onFichier(f);
            }}
          />
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          {/* 0.13.3 : les formats de `accept` (`.xlsx`, `.csv,.xlsx`), depuis Fichiers. */}
          <DepuisFichiers formats={accept.split(",").map((f) => f.trim().replace(/^\./, "")).filter((f) => /^[a-z]+$/.test(f))} onFichier={onFichier} />
          <button
            type="button"
            onClick={() => choisir.current?.click()}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            <Upload className="w-4 h-4" />
            {t("import_choisir_le_fichier")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
