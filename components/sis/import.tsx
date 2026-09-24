"use client";

import { ImportFichier } from "@/components/import/import-fichier";
import { IMPORT_RENTREE } from "@/lib/import/declarations";

/**
 * **L'import de la rentrée**, sur le chemin commun (chantier 0.13) : les
 * colonnes NOM, PRÉNOM, CLASSE, MAIL se reconnaissent à leur nom, un
 * classeur se lit comme un CSV, et chaque ligne se corrige avant d'être
 * écrite. Ce qu'il écrit n'a pas changé.
 */
export function Import() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-4">
      <ImportFichier declaration={IMPORT_RENTREE} action="rentree" />
    </div>
  );
}
