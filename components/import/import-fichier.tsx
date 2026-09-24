"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronDown, Loader2, Minus, Pencil, RefreshCw, Upload, UserPlus, X } from "lucide-react";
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

export function ImportFichier({ declaration, action, onEnregistre }: ImportFichierProps) {
  const t = useTranslations("import");
  const entree = useRef<HTMLInputElement>(null);
  const [etape, setEtape] = useState<Etape>({ genre: "choisir" });
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>({});
  const [manquants, setManquants] = useState<Array<{ source: string; manquants: string[] }> | null>(null);
  const [aCorriger, setACorriger] = useState(false);
  const [ouvertes, setOuvertes] = useState<Set<string>>(new Set());
  const [editee, setEditee] = useState<Ligne | null>(null);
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
        body: JSON.stringify({ lignes: aVerifier, enregistrer }),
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
            const fautive = Object.keys(v?.erreurs ?? {}).length > 0;
            const ouverte = ouvertes.has(ligne.id);
            const nature = v?.nature ?? "nouvelle";
            return (
              <li
                key={ligne.id}
                className={cn(
                  "rounded-md border",
                  fautive ? "border-red-500/60 bg-red-500/5" : "border-border",
                  !fautive && nature === "inchangee" && "opacity-60"
                )}
              >
                <div className="flex items-center gap-2 px-3 py-2">
                  <button
                    type="button"
                    aria-expanded={ouverte}
                    onClick={() =>
                      setOuvertes((s) => {
                        const n = new Set(s);
                        if (n.has(ligne.id)) n.delete(ligne.id);
                        else n.add(ligne.id);
                        return n;
                      })
                    }
                    className="flex min-w-0 flex-1 items-center gap-2 text-start"
                  >
                    {fautive ? (
                      <AlertTriangle className="w-4 h-4 flex-none text-red-500" />
                    ) : nature === "maj" ? (
                      <RefreshCw className="w-4 h-4 flex-none text-blue-600" aria-label={t("nature_maj")} />
                    ) : nature === "inchangee" ? (
                      <Minus className="w-4 h-4 flex-none text-muted-foreground" aria-label={t("nature_inchangee")} />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 flex-none text-green-600" aria-label={t("nature_nouvelle")} />
                    )}
                    <span className="truncate text-sm font-medium">{libelle(ligne)}</span>
                    <span className="hidden sm:inline text-xs text-muted-foreground flex-none">{ligne.source}</span>
                    <ChevronDown className={cn("ms-auto w-4 h-4 flex-none text-muted-foreground transition-transform", ouverte && "rotate-180")} />
                  </button>
                  {(v?.ambigue || ligne.nouvelle) && (
                    <button
                      type="button"
                      onClick={() => basculer(ligne)}
                      title={ligne.nouvelle ? t("meme_personne") : t("personne_nouvelle")}
                      aria-pressed={!!ligne.nouvelle}
                      className={cn("p-1.5 rounded hover:bg-muted", ligne.nouvelle && "text-green-600")}
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  )}
                  <button type="button" onClick={() => setEditee(ligne)} title={t("modifier")} className="p-1.5 rounded hover:bg-muted">
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                {ouverte && v?.trouvee && (
                  <div className="border-t border-border px-3 py-2 text-sm space-y-1">
                    <p className="text-muted-foreground">
                      {t("trouvee")} : {v.trouvee.email}
                      {v.trouvee.classe && ` · ${v.trouvee.classe}`}
                      {v.trouvee.code && ` · ${v.trouvee.code}`}
                    </p>
                    {v.changements.map((c) => (
                      <p key={c.cle} className="flex flex-wrap items-center gap-1.5">
                        <span className="text-muted-foreground">{declaration.champs.find((x) => x.cle === c.cle)?.entete ?? c.cle}</span>
                        <span className="line-through text-muted-foreground">{c.avant || "—"}</span>
                        <ArrowRight className="w-3 h-3" />
                        <span className="font-medium">{c.apres}</span>
                      </p>
                    ))}
                    {Object.entries(v.erreurs).map(([cle, motif]) => (
                      <p key={cle} className="text-red-600">
                        {declaration.champs.find((x) => x.cle === cle)?.entete ?? cle} :{" "}
                        {t.has(`motif_${motif}`) ? t(`motif_${motif}`) : motif}
                      </p>
                    ))}
                  </div>
                )}
                {ouverte && !v?.trouvee && (
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 border-t border-border px-3 py-2 text-sm">
                    {declaration.champs.map((c) => {
                      const motif = v?.erreurs[c.cle];
                      return (
                        <div key={c.cle} className="contents">
                          <dt className="text-muted-foreground">{c.entete}</dt>
                          <dd className={cn("min-w-0 break-words", motif && "text-red-600")}>
                            {v?.propre[c.cle] || ligne.valeurs[c.cle] || "—"}
                            {motif && <span className="ms-2 text-xs">{t.has(`motif_${motif}`) ? t(`motif_${motif}`) : motif}</span>}
                          </dd>
                        </div>
                      );
                    })}
                    {v?.propre.email && (
                      <div className="contents">
                        <dt className="text-muted-foreground">{t("adresse_du_centre")}</dt>
                        <dd className="min-w-0 break-words text-muted-foreground">{v.propre.email}</dd>
                      </div>
                    )}
                  </dl>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {editee && (
        <EditeurLigne
          ligne={editee}
          declaration={declaration}
          erreurs={verdicts[editee.id]?.erreurs ?? {}}
          onFerme={() => setEditee(null)}
          onFait={(valeurs) => {
            const corrigees = lignes.map((l) => (l.id === editee.id ? { ...l, valeurs } : l));
            setEditee(null);
            void envoyer(corrigees, false);
          }}
        />
      )}
    </div>
  );
}

/** La fenêtre d'édition d'une ligne : un champ par colonne déclarée. */
function EditeurLigne({
  ligne,
  declaration,
  erreurs,
  onFerme,
  onFait,
}: {
  ligne: Ligne;
  declaration: DeclarationImport;
  erreurs: Record<string, string>;
  onFerme: () => void;
  onFait: (valeurs: Record<string, string>) => void;
}) {
  const t = useTranslations("import");
  const [valeurs, setValeurs] = useState(ligne.valeurs);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onFait(valeurs);
        }}
        className="w-full max-w-md max-h-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg"
      >
        <header className="sticky top-0 flex items-center gap-2 border-b border-border bg-background px-4 py-3">
          <h2 className="text-base font-semibold">{t("modifier")}</h2>
          <span className="text-xs text-muted-foreground truncate">{ligne.source}</span>
          <button type="button" onClick={onFerme} className="ms-auto p-1 rounded hover:bg-muted" aria-label={t("annuler")}>
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="space-y-3 px-4 py-4">
          {declaration.champs.map((c) => (
            <label key={c.cle} className="block space-y-1">
              <span className="text-xs text-muted-foreground">{c.entete}</span>
              <input
                value={valeurs[c.cle] ?? ""}
                onChange={(e) => setValeurs((v) => ({ ...v, [c.cle]: e.target.value }))}
                className={cn(
                  "w-full rounded-md border bg-background px-3 py-2 text-sm",
                  erreurs[c.cle] ? "border-red-500" : "border-border"
                )}
              />
            </label>
          ))}
        </div>
        <footer className="sticky bottom-0 flex justify-end gap-2 border-t border-border bg-background px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            {t("valider")}
          </button>
        </footer>
      </form>
    </div>
  );
}
