"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Upload, UserPlus } from "lucide-react";
import { CarteImport } from "@/components/import/carte-import";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { extraire, lireCsv, trouverEntete, type DeclarationImport, type LigneImportee } from "@/lib/import/lecture";
import { cn } from "@/lib/utils";

/**
 * **Le chemin commun des imports, à l'écran** (chantier 0.13) : déposer un
 * CSV ou un classeur, choisir ses feuilles actives, voir chaque ligne sur une
 * carte — en couleur d'erreur quand elle cloche —, la corriger, puis
 * enregistrer. Seul le bouton **Enregistrer** écrit ; ce qui est encore en
 * erreur reste à l'écran.
 *
 * Le fichier ne quitte pas le poste : il se lit ici, et seules les lignes
 * partent au serveur, qui vérifie et écrit.
 */
export interface ImportFichierProps {
  declaration: DeclarationImport;
  /** Le nom de l'action au serveur : `/api/sis/import/<action>`. */
  action: string;
  /** Après un enregistrement : le nombre de lignes écrites. */
  onEnregistre?: (n: number) => void;
  /** Ce que l'action demande en plus des lignes — la nature et l'intitulé des groupes. */
  parametres?: Record<string, string>;
}

interface Verdict {
  /** `nouvelle` : créée ; `maj` : mise à jour ; `inchangee` : rien à écrire. */
  nature: "nouvelle" | "maj" | "inchangee";
  erreurs: Record<string, string>;
  propre: Record<string, string>;
  /** La personne trouvée, pour une mise à jour. */
  trouvee: Record<string, string> | null;
  changements: Array<{ cle: string; avant: string; apres: string }>;
  /** Trouvée par son nom seul : le geste « personne nouvelle » est offert. */
  ambigue: boolean;
}

/** Une ligne telle que l'écran la tient : le geste « personne nouvelle » y vit. */
type Ligne = LigneImportee & { nouvelle?: boolean };

type Etape = { genre: "choisir" } | { genre: "feuilles"; fichier: File; feuilles: string[]; choisies: string[] } | { genre: "cartes" };

export function ImportFichier({ declaration, action, onEnregistre, parametres }: ImportFichierProps) {
  const t = useTranslations("import");
  const entree = useRef<HTMLInputElement>(null);
  const [etape, setEtape] = useState<Etape>({ genre: "choisir" });
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [manquants, setManquants] = useState<Array<{ source: string; manquants: string[] }> | null>(null);
  const [aCorriger, setACorriger] = useState(false);
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());
  const [modifiee, setModifiee] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [ecrites, setEcrites] = useState(0);

  const envoyer = async (aVerifier: Ligne[], enregistrer: boolean) => {
    setEnCours(true);
    setErreur(null);
    try {
      const reponse = await apiFetch(`/api/sis/import/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ ...parametres, lignes: aVerifier, enregistrer }),
      });
      const corps = (await reponse.json().catch(() => ({}))) as {
        lignes?: Array<Verdict & { id: string; ecrite: boolean }>;
        error?: string;
      };
      if (!reponse.ok || !corps.lignes) return setErreur(corps.error ?? "indisponible");
      const nouveaux: Record<string, Verdict> = {};
      const parties = new Set<string>();
      for (const l of corps.lignes) {
        if (l.ecrite) parties.add(l.id);
        else nouveaux[l.id] = l;
      }
      setVerdicts(nouveaux);
      if (parties.size) {
        setLignes(aVerifier.filter((l) => !parties.has(l.id)));
        setEcrites((n) => n + parties.size);
        onEnregistre?.(parties.size);
      } else setLignes(aVerifier);
      setEtape({ genre: "cartes" });
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  /** Des tableaux lus (une feuille, ou un CSV) aux lignes nommées — ou l'arrêt. */
  const ouvrir = async (tableaux: Array<{ source: string; lignes: unknown[][] }>) => {
    const lues: LigneImportee[] = [];
    const fautes: Array<{ source: string; manquants: string[] }> = [];
    for (const tableau of tableaux) {
      const entete = trouverEntete(tableau.lignes, declaration.champs);
      if (!entete.ok) fautes.push({ source: tableau.source, manquants: entete.manquants });
      else lues.push(...extraire(tableau.lignes, entete, declaration.champs, tableau.source));
    }
    // Un en-tête qui manque arrête tout : rien ne s'ouvre à moitié.
    if (fautes.length) return setManquants(fautes);
    if (lues.length === 0) return setErreur("fichier_vide");
    await envoyer(lues, false);
  };

  const choisir = async (fichier: File) => {
    setManquants(null);
    setErreur(null);
    setEcrites(0);
    try {
      if (/\.xlsx$/i.test(fichier.name)) {
        const { feuillesActives } = await import("@/lib/import/classeur");
        const feuilles = feuillesActives(new Uint8Array(await fichier.arrayBuffer()));
        if (feuilles.length === 0) return setErreur("classeur_illisible");
        if (feuilles.length === 1) return lireClasseur(fichier, feuilles);
        return setEtape({ genre: "feuilles", fichier, feuilles, choisies: feuilles });
      }
      await ouvrir([{ source: "", lignes: lireCsv(await fichier.text()) }]);
    } catch {
      setErreur("fichier_illisible");
    }
  };

  const lireClasseur = async (fichier: File, noms: string[]) => {
    setEnCours(true);
    try {
      const { lireFeuilles } = await import("@/lib/import/classeur");
      const feuilles = await lireFeuilles(fichier, noms);
      await ouvrir(feuilles.map((f) => ({ source: noms.length > 1 ? f.nom : "", lignes: f.lignes })));
    } catch {
      setErreur("classeur_illisible");
    } finally {
      setEnCours(false);
    }
  };

  const enErreur = (l: Ligne) => Object.keys(verdicts[l.id]?.erreurs ?? {}).length > 0;
  const nombreEnErreur = lignes.filter(enErreur).length;
  const compter = (nature: Verdict["nature"]) => lignes.filter((l) => !enErreur(l) && verdicts[l.id]?.nature === nature).length;
  const nouvelles = compter("nouvelle");
  const misesAJour = compter("maj");
  const inchangees = compter("inchangee");
  const pretes = nouvelles + misesAJour;

  /** Le geste de la carte : ce n'est pas la personne trouvée, c'en est une nouvelle — ou l'inverse. */
  const basculer = (ligne: Ligne) =>
    void envoyer(lignes.map((l) => (l.id === ligne.id ? { ...l, nouvelle: !l.nouvelle } : l)), false);
  const montrees = aCorriger ? lignes.filter((l) => Object.keys(verdicts[l.id]?.erreurs ?? {}).length > 0) : lignes;
  const cleErreur = erreur ? `erreur_${erreur}` : null;

  const libelle = (ligne: Ligne) =>
    declaration.resume.map((c) => verdicts[ligne.id]?.propre[c] || ligne.valeurs[c]).filter(Boolean).join(" · ") || ligne.source;

  return (
    <div className="space-y-3">
      <input
        ref={entree}
        type="file"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void choisir(f);
        }}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => entree.current?.click()}
          disabled={enCours}
          title={t("formats")}
          className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
        >
          {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {etape.genre === "cartes" ? t("autre_fichier") : t("choisir")}
        </button>
        {/* 0.13.3 : le même import, depuis Fichiers. */}
        <DepuisFichiers formats={["xlsx", "csv"]} onFichier={(f) => void choisir(f)} disabled={enCours} />

        {etape.genre === "cartes" && (
          <>
            <span className="text-sm text-muted-foreground tabular-nums">
              {t("compte", { nouvelles, maj: misesAJour, inchangees, erreurs: nombreEnErreur })}
              {ecrites > 0 && ` · ${t("ecrites", { n: ecrites })}`}
            </span>
            <button
              type="button"
              aria-pressed={aCorriger}
              onClick={() => setACorriger((v) => !v)}
              disabled={nombreEnErreur === 0}
              className={cn(
                "rounded-md border px-3 py-2 text-sm disabled:opacity-40",
                aCorriger ? "border-red-500 text-red-600" : "border-border hover:bg-muted"
              )}
            >
              {t("a_corriger")}
            </button>
            <button
              type="button"
              onClick={() => void envoyer(lignes, true)}
              disabled={enCours || pretes === 0}
              className="ms-auto inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
            >
              {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("enregistrer", { n: pretes })}
            </button>
          </>
        )}
      </div>

      {manquants && (
        <div role="alert" className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm space-y-1">
          {manquants.map((m) => (
            <p key={m.source}>
              {m.source && <strong>{m.source} · </strong>}
              {t("entetes_manquants", { liste: m.manquants.join(", ") })}
            </p>
          ))}
        </div>
      )}
      {cleErreur && <p role="alert" className="text-sm text-red-500">{t.has(cleErreur) ? t(cleErreur) : t("erreur_indisponible")}</p>}

      {etape.genre === "feuilles" && (
        <div className="rounded-md border border-border p-3 space-y-2">
          <p className="text-sm font-medium">{t("feuilles")}</p>
          <div className="flex flex-wrap gap-3">
            {etape.feuilles.map((f) => (
              <label key={f} className="inline-flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={etape.choisies.includes(f)}
                  onChange={(e) =>
                    setEtape({ ...etape, choisies: e.target.checked ? [...etape.choisies, f] : etape.choisies.filter((x) => x !== f) })
                  }
                />
                {f}
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={enCours || etape.choisies.length === 0}
            onClick={() => void lireClasseur(etape.fichier, etape.choisies)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("lire")}
          </button>
        </div>
      )}

      {etape.genre === "cartes" && (
        <ul className="space-y-1.5">
          {montrees.map((ligne) => {
            const v = verdicts[ligne.id];
            return (
              <CarteImport
                key={ligne.id}
                ligne={ligne}
                verdict={v}
                champs={declaration.champs}
                libelle={libelle(ligne)}
                ouverte={ouvertes.has(ligne.id)}
                onBasculer={() =>
                  setOuvertes((s) => {
                    const n = new Set(s);
                    if (n.has(ligne.id)) n.delete(ligne.id);
                    else n.add(ligne.id);
                    return n;
                  })
                }
                onChange={(cle, valeur) => {
                  setModifiee(true);
                  setLignes((ls) => ls.map((l) => (l.id === ligne.id ? { ...l, valeurs: { ...l.valeurs, [cle]: valeur } } : l)));
                }}
                onQuitter={() => {
                  // La ligne se revérifie à la sortie d'un champ, et seulement
                  // si quelque chose a changé : rien ne s'écrit en base ici.
                  if (!modifiee) return;
                  setModifiee(false);
                  void envoyer(lignes, false);
                }}
                actions={
                  (v?.ambigue || ligne.nouvelle) && (
                    <button
                      type="button"
                      onClick={() => basculer(ligne)}
                      title={ligne.nouvelle ? t("meme_personne") : t("personne_nouvelle")}
                      aria-pressed={!!ligne.nouvelle}
                      className={cn("p-1.5 rounded hover:bg-muted", ligne.nouvelle && "text-green-600")}
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </div>
  );
}
