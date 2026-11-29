"use client";

import { nombreOuRien } from "@/lib/sis/calcul";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Send, Upload } from "lucide-react";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { GrilleDesNotes, type CarteDeNote } from "@/components/sis/grille-des-notes";
import { IMPORT_NOTES } from "@/lib/import/declarations";
import { extraire, lireCsv, trouverEntete, type LigneImportee } from "@/lib/import/lecture";
import { cn } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/**
 * **La saisie des notes d'une épreuve** (chantier 0.13.1) : trois champs —
 * la note globale (barème), la note minimale et la note maximale sur 20 —,
 * et la grille des copies (0.13.5), ouverte avec l'épreuve. **Importer** la
 * remplit d'un fichier préparé hors de la plateforme ; **Enregistrer** écrit
 * le réglage et toutes les lignes sans erreur, d'un seul geste. Corriger
 * trente notes ne fait aucun aller-retour vers la base.
 */
type Carte = CarteDeNote;

interface Reglage {
  bareme: string;
  noteMin20: string;
  noteMax20: string;
}

export function SaisieDesNotes({
  devoirId,
  libelle,
  reglageInitial,
  rendu,
  copies,
  onEnregistre,
}: {
  devoirId: string;
  libelle: string;
  reglageInitial: Reglage;
  /**
   * **Rendue** (0.04.4) : l'élève lit ses notes, et toute correction porte un
   * motif écrit pour lui. À rendre : le bouton **Rendre** attend toutes les
   * copies et la fourchette.
   */
  rendu: boolean;
  copies: { saisies: number; attendues: number };
  onEnregistre: () => void;
}) {
  const t = useTranslations("sis");
  const ti = useTranslations("import");
  const entree = useRef<HTMLInputElement>(null);
  const [reglage, setReglage] = useState<Reglage>(reglageInitial);
  const [reglageFautif, setReglageFautif] = useState<string[]>([]);
  const [cartes, setCartes] = useState<Carte[] | null>(null);
  // Chaque relecture complète : la grille y reprend son ordre (0.13.5).
  const [lecture, setLecture] = useState(0);
  const [correcteurs, setCorrecteurs] = useState<string[]>([]);
  // Les dispensés de la feuille, et si l'on décide des notes sans copie (0.13.8).
  const [dispenses, setDispenses] = useState<string[]>([]);
  const [decide, setDecide] = useState(false);
  const [feuilles, setFeuilles] = useState<{ fichier: File; noms: string[]; choisies: string[] } | null>(null);
  const [modifiee, setModifiee] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [motif, setMotif] = useState("");
  const [motifFautif, setMotifFautif] = useState(false);
  const [aRendre, setARendre] = useState(false);

  const envoyer = async (corps: { cartes?: Carte[] | null; fichier?: LigneImportee[]; enregistrer?: boolean }) => {
    setEnCours(true);
    setMessage(null);
    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoirId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ reglage, cartes: corps.cartes ?? undefined, fichier: corps.fichier, enregistrer: corps.enregistrer, motif: rendu && motif.trim() ? motif : undefined }),
      });
      const c = (await r.json().catch(() => ({}))) as {
        cartes?: Carte[];
        correcteurs?: string[];
        dispenses?: string[];
        decide?: boolean;
        reglageErreur?: { champs: string[] } | null;
        ecrites?: number;
        error?: string;
        champs?: string[];
      };
      if (!r.ok) {
        setReglageFautif(c.champs ?? []);
        setMotifFautif(c.error === "motif_requis");
        setMessage(t.has(`erreur_${c.error}`) ? t(`erreur_${c.error}`) : ti("erreur_indisponible"));
        return;
      }
      // Une vérification ne rend que les verdicts : ce qu'on a tapé pendant
      // l'aller-retour reste à l'écran. Un import, une relecture rendent tout.
      if (corps.cartes && !corps.fichier && !corps.enregistrer) {
        const verdicts = new Map((c.cartes ?? []).map((x) => [x.id, x]));
        setCartes((cs) => (cs ?? []).map((x) => ({ ...x, nature: verdicts.get(x.id)?.nature, erreurs: verdicts.get(x.id)?.erreurs ?? {} })));
      } else {
        setCartes(c.cartes ?? []);
        setLecture((n) => n + 1);
      }
      setCorrecteurs(c.correcteurs ?? []);
      setDispenses(c.dispenses ?? []);
      setDecide(c.decide === true);
      setReglageFautif(c.reglageErreur?.champs ?? []);
      if (corps.enregistrer) {
        setMotif("");
        setMotifFautif(false);
        setMessage(t("notes_enregistrees", { n: c.ecrites ?? 0 }));
        onEnregistre();
      }
    } catch {
      setMessage(ti("erreur_indisponible"));
    } finally {
      setEnCours(false);
    }
  };

  /** **Rendre** : l'épreuve entière, une fois, sans retour (0.04.4). */
  const rendre = async () => {
    setARendre(false);
    setEnCours(true);
    setMessage(null);
    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoirId}/rendu`, {
        method: "POST",
        headers: getActiveAccountSlotHeaders(),
      });
      const c = (await r.json().catch(() => ({}))) as { error?: string };
      if (!r.ok) {
        setMessage(t.has(`erreur_${c.error}`) ? t(`erreur_${c.error}`) : ti("erreur_indisponible"));
        return;
      }
      onEnregistre();
    } catch {
      setMessage(ti("erreur_indisponible"));
    } finally {
      setEnCours(false);
    }
  };
  // La grille s'ouvre avec l'épreuve : plus de geste pour la déployer.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void envoyer({}), []);

  // L'échelle commune (0.13.6) : la fourchette entière, ou à défaut le barème.
  const pretARendre =
    copies.attendues > 0 && copies.saisies >= copies.attendues && ((reglage.noteMin20 !== "" && reglage.noteMax20 !== "") || reglage.bareme !== "");
  const echelle = useMemo(
    () => ({ bareme: nombreOuRien(reglage.bareme), min: nombreOuRien(reglage.noteMin20), max: nombreOuRien(reglage.noteMax20) }),
    [reglage]
  );

  /** Des tableaux lus au fichier, portés sur les cartes — ou l'arrêt. */
  const porter = async (tableaux: Array<{ source: string; lignes: unknown[][] }>) => {
    const lues: LigneImportee[] = [];
    for (const tableau of tableaux) {
      const entete = trouverEntete(tableau.lignes, IMPORT_NOTES.champs);
      if (!entete.ok) {
        setMessage(`${tableau.source ? `${tableau.source} · ` : ""}${ti("entetes_manquants", { liste: entete.manquants.join(", ") })}`);
        return;
      }
      lues.push(...extraire(tableau.lignes, entete, IMPORT_NOTES.champs, tableau.source));
    }
    await envoyer({ cartes, fichier: lues });
  };

  const choisir = async (fichier: File) => {
    setMessage(null);
    try {
      if (/\.xlsx$/i.test(fichier.name)) {
        const { feuillesActives } = await import("@/lib/import/classeur");
        const noms = feuillesActives(new Uint8Array(await fichier.arrayBuffer()));
        if (noms.length > 1) return setFeuilles({ fichier, noms, choisies: noms });
        return lireClasseur(fichier, noms);
      }
      await porter([{ source: "", lignes: lireCsv(await fichier.text()) }]);
    } catch {
      setMessage(ti("erreur_fichier_illisible"));
    }
  };

  const lireClasseur = async (fichier: File, noms: string[]) => {
    setFeuilles(null);
    const { lireFeuilles } = await import("@/lib/import/classeur");
    const lues = await lireFeuilles(fichier, noms);
    await porter(lues.map((f) => ({ source: noms.length > 1 ? f.nom : "", lignes: f.lignes })));
  };

  const fautive = (c: Carte) => Object.keys(c.erreurs ?? {}).length > 0;
  const aEcrire = (cartes ?? []).filter((c) => !fautive(c) && (c.nature === "nouvelle" || c.nature === "maj")).length;
  const champ = (nom: keyof Reglage) =>
    cn(
      "w-16 rounded-md border bg-background px-2 py-1 text-sm tabular-nums text-end",
      reglageFautif.includes(nom) ? "border-red-500" : "border-border"
    );
  const reglageChange = (nom: keyof Reglage, valeur: string) => setReglage((r) => ({ ...r, [nom]: valeur }));
  // Le barème change la vérification : une note de 18 est hors barème sur 15.
  const reglageQuitte = () => cartes && void envoyer({ cartes });

  return (
    <div className="border-t border-border px-3 py-3 space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("notes_globale")}</span>
          <input inputMode="decimal" value={reglage.bareme} title={t("devoirs_bareme_aide")} onChange={(e) => reglageChange("bareme", e.target.value)} onBlur={reglageQuitte} className={champ("bareme")} />
        </label>
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("notes_minimale")}</span>
          <input inputMode="decimal" value={reglage.noteMin20} title={t("feuille_cible_aide")} onChange={(e) => reglageChange("noteMin20", e.target.value)} className={champ("noteMin20")} />
        </label>
        <label className="space-y-0.5">
          <span className="block text-xs text-muted-foreground">{t("notes_maximale")}</span>
          <input inputMode="decimal" value={reglage.noteMax20} title={t("feuille_cible_aide")} onChange={(e) => reglageChange("noteMax20", e.target.value)} className={champ("noteMax20")} />
        </label>

        <div className="flex flex-wrap gap-2 ms-auto">
          <button type="button" disabled={enCours} onClick={() => entree.current?.click()} title={ti("formats")} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60">
            <Upload className="w-4 h-4" />
            {t("importer")}
          </button>
          {/* 0.13.3 : le même import, depuis Fichiers. */}
          <DepuisFichiers formats={["xlsx", "csv"]} onFichier={(f) => void choisir(f)} disabled={enCours} className="gap-1.5 py-1.5" />
          <button type="button" disabled={enCours} onClick={() => void envoyer({ cartes, enregistrer: true })} className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-60">
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {cartes ? ti("enregistrer", { n: aEcrire }) : t("notes_enregistrer")}
          </button>
          {!rendu && (
            <button
              type="button"
              disabled={enCours || !pretARendre}
              onClick={() => setARendre(true)}
              title={pretARendre ? t("notes_rendre_aide") : t("notes_rendre_pas_pret", copies)}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/50 px-3 py-1.5 text-sm text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
              {t("notes_rendre")}
            </button>
          )}
        </div>
        {rendu && (
          <label className="w-full space-y-0.5">
            <span className="block text-xs text-muted-foreground" title={t("notes_motif_aide")}>
              {t("notes_motif")}
            </span>
            <input
              value={motif}
              maxLength={1000}
              onChange={(e) => {
                setMotif(e.target.value);
                setMotifFautif(false);
              }}
              className={cn("w-full rounded-md border bg-background px-2 py-1 text-sm", motifFautif ? "border-red-500" : "border-border")}
            />
          </label>
        )}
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
      </div>

      {feuilles && (
        <div className="rounded-md border border-border p-2 flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium">{ti("feuilles")}</span>
          {feuilles.noms.map((f) => (
            <label key={f} className="inline-flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={feuilles.choisies.includes(f)}
                onChange={(e) => setFeuilles({ ...feuilles, choisies: e.target.checked ? [...feuilles.choisies, f] : feuilles.choisies.filter((x) => x !== f) })}
              />
              {f}
            </label>
          ))}
          <button type="button" disabled={feuilles.choisies.length === 0} onClick={() => void lireClasseur(feuilles.fichier, feuilles.choisies)} className="rounded-md bg-primary px-3 py-1 text-sm text-primary-foreground disabled:opacity-60">
            {ti("lire")}
          </button>
        </div>
      )}

      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}

      {!cartes && enCours && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
      {cartes && (
        <GrilleDesNotes
          lecture={lecture}
          echelle={echelle}
          cartes={cartes}
          correcteurs={correcteurs}
          dispenses={dispenses}
          decide={decide}
          onChange={(id, cle, valeur) => {
            setModifiee(true);
            setCartes((cs) => (cs ?? []).map((x) => (x.id === id ? { ...x, valeurs: { ...x.valeurs, [cle]: valeur } } : x)));
          }}
          onColler={(collees) => {
            const parId = new Map(collees.map((x) => [x.id, x.note]));
            const nouvelles = cartes.map((x) => (parId.has(x.id) ? { ...x, valeurs: { ...x.valeurs, note: parId.get(x.id)! } } : x));
            setCartes(nouvelles);
            setModifiee(false);
            void envoyer({ cartes: nouvelles });
          }}
          onQuitter={() => {
            if (!modifiee) return;
            setModifiee(false);
            void envoyer({ cartes });
          }}
        />
      )}
      <ConfirmDialog
        isOpen={aRendre}
        onClose={() => setARendre(false)}
        onConfirm={() => void rendre()}
        title={t("notes_rendre_titre")}
        message={t("notes_rendre_message", { libelle, n: copies.saisies })}
        confirmText={t("notes_rendre")}
      />
    </div>
  );
}
