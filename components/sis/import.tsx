"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Upload, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **L'import de la rentrée : on regarde, puis on écrit.**
 *
 * Le fichier est d'abord rendu ligne à ligne, avec ce qui cloche et pourquoi.
 * Le bouton d'exécution n'apparaît qu'ensuite, et il n'écrit que les lignes
 * sans reproche. Personne ne doit découvrir une erreur après coup, dans une
 * base à moitié juste.
 */
interface Ligne {
  rang: number;
  nom: string;
  prenom: string;
  classe: string;
  email: string;
  motif: string | null;
}

export function Import() {
  const t = useTranslations("sis");
  const champ = useRef<HTMLInputElement>(null);

  const [contenu, setContenu] = useState<string>("");
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [bonnes, setBonnes] = useState(0);
  const [ecrit, setEcrit] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const envoyer = async (texte: string, executer: boolean) => {
    setEnCours(true);
    setErreur(null);

    try {
      const reponse = await apiFetch("/api/sis/import", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ contenu: texte, executer }),
      });

      if (!reponse.ok) {
        const corps = (await reponse.json().catch(() => ({}))) as { error?: string };
        setErreur(corps.error ?? "indisponible");
        return;
      }

      const corps = (await reponse.json()) as { lignes: Ligne[]; bonnes: number; simulation: boolean };
      setLignes(corps.lignes);
      setBonnes(corps.bonnes);
      setEcrit(!corps.simulation);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const choisir = async (fichier: File) => {
    const texte = await fichier.text();
    setContenu(texte);
    setEcrit(false);
    await envoyer(texte, false);
  };

  return (
    <div className="max-w-4xl mx-auto p-4 space-y-4">
      <p className="text-sm text-muted-foreground">{t("import_aide")}</p>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={champ}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void choisir(f);
          }}
        />
        <button
          onClick={() => champ.current?.click()}
          disabled={enCours}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
        >
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {t("import_choisir")}
        </button>

        {lignes && !ecrit && bonnes > 0 && (
          <button
            onClick={() => void envoyer(contenu, true)}
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {t("import_executer", { nombre: bonnes })}
          </button>
        )}
      </div>

      {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}

      {lignes && (
        <>
          <p className={cn("text-sm", ecrit ? "text-primary" : "text-muted-foreground")}>
            {ecrit
              ? t("import_ecrit", { bonnes, total: lignes.length })
              : t("import_simule", { bonnes, total: lignes.length })}
          </p>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  {["rang", "nom", "classe", "email", "etat"].map((c) => (
                    <th key={c} className="text-start font-medium px-3 py-2 whitespace-nowrap">
                      {t(`import_colonne_${c}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lignes.map((l) => (
                  <tr key={l.rang} className="border-t border-border">
                    <td className="px-3 py-1.5 text-muted-foreground">{l.rang}</td>
                    <td className="px-3 py-1.5">{l.nom} {l.prenom}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">{l.classe || "—"}</td>
                    <td className="px-3 py-1.5 text-xs text-muted-foreground">{l.email || "—"}</td>
                    <td className="px-3 py-1.5 whitespace-nowrap">
                      {l.motif === null ? (
                        <span className="inline-flex items-center gap-1 text-xs text-primary">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t(ecrit ? "import_inscrite" : "import_prete")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-yellow-600">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {t(`import_motif_${l.motif}`)}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
