"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, Check, Loader2, Upload, X } from "lucide-react";
import { Superposition } from "@/components/sis/superposition";
import { getPathPrefix } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { tailleAffichee } from "@/lib/lms/affichage";
import { cn } from "@/lib/utils";
import type { Depot } from "@/lib/lms/copies-corrigees";

/**
 * **Importer des copies** (chantier 0.99, lot 6 ; Sadik, 23 déc. 2026) — à
 * la manière de l'envoi de Files : on ajoute des PDF, autant de fois qu'il
 * faut, en les choisissant ou en les glissant ; chacun garde son nom
 * d'origine, qu'on peut changer. Rien ne part avant **Importer** : chaque
 * fichier montre alors son envoi, puis son allègement sur le serveur. Un
 * refus reste dans la liste, et se renvoie.
 */
/** Le scan tel que reçu : deux livrets dépassent 50 Mo ; allégé, il en garde moins de 10 (26 déc.). */
const MAX_OCTETS = 150 * 1024 * 1024;

type Etat = "pret" | "envoi" | "allegement" | "fait" | "refuse";

interface Ligne {
  cle: string;
  fichier: File;
  /** Le nom, sans `.pdf`. */
  nom: string;
  etat: Etat;
  /** L'envoi, de 0 à 1. */
  avance: number;
  erreur: string | null;
  /** Ce qui ne se renverra pas tel quel : pas un PDF, trop lourd. */
  definitif: boolean;
  depot: Depot | null;
}

const estUnPdf = (f: File) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const sansPdf = (nom: string) => nom.replace(/\.pdf$/i, "");

/** L'envoi d'un fichier, avec son avancement : `fetch` ne le dit pas. */
function envoyer(adresse: string, f: File, nom: string, surAvance: (a: number) => void): Promise<{ statut: number; corps: unknown }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", getPathPrefix() + adresse);
    xhr.setRequestHeader("Content-Type", "application/pdf");
    xhr.setRequestHeader("X-Nom-Fichier", encodeURIComponent(nom));
    for (const [k, v] of Object.entries(getActiveAccountSlotHeaders() as Record<string, string>)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && surAvance(e.loaded / e.total);
    xhr.upload.onload = () => surAvance(1);
    xhr.onload = () => {
      let corps: unknown = null;
      try {
        corps = JSON.parse(xhr.responseText);
      } catch {
        corps = null;
      }
      resolve({ statut: xhr.status, corps });
    };
    xhr.onerror = () => resolve({ statut: 0, corps: null });
    xhr.send(f);
  });
}

/** `unSeul` : un seul scan, celui qui remplace une copie corrigée (lot 10). */
export function ImportDeCopies({ adresse, onFermer, titre, unSeul = false }: { adresse: string; onFermer: (importees: number) => void; titre?: string; unSeul?: boolean }) {
  const t = useTranslations("lms");
  const locale = useLocale();
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [envoiEnCours, setEnvoiEnCours] = useState(false);
  const [survol, setSurvol] = useState(false);
  const choix = useRef<HTMLInputElement>(null);
  const faites = lignes.filter((l) => l.etat === "fait").length;
  const aEnvoyer = lignes.filter((l) => l.etat === "pret" || (l.etat === "refuse" && !l.definitif));

  const fermer = () => !envoiEnCours && onFermer(faites);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  });

  const message = (code: string) => (t.has(`copies_erreur_${code}`) ? t(`copies_erreur_${code}`) : t("copies_erreur_indisponible"));
  const changer = (cle: string, m: Partial<Ligne>) => setLignes((l) => l.map((x) => (x.cle === cle ? { ...x, ...m } : x)));

  const ajouter = (fichiers: File[]) => {
    if (envoiEnCours) return;
    setLignes((l) => [
      ...(unSeul ? [] : l),
      ...(unSeul ? fichiers.slice(0, 1) : fichiers).map((f): Ligne => {
        const refus = !estUnPdf(f) ? "pdf_invalide" : f.size > MAX_OCTETS ? "trop_lourd" : null;
        return { cle: crypto.randomUUID(), fichier: f, nom: sansPdf(f.name), etat: refus ? "refuse" : "pret", avance: 0, erreur: refus && message(refus), definitif: !!refus, depot: null };
      })
    ]);
  };

  const importer = async () => {
    const liste = aEnvoyer;
    if (!liste.length) return;
    const vides = liste.filter((l) => !l.nom.trim());
    if (vides.length) {
      for (const l of vides) changer(l.cle, { etat: "refuse", erreur: message("nom_vide") });
      return;
    }
    setEnvoiEnCours(true);
    for (const l of liste) {
      changer(l.cle, { etat: "envoi", avance: 0, erreur: null });
      const r = await envoyer(adresse, l.fichier, `${l.nom.trim()}.pdf`, (a) => changer(l.cle, a < 1 ? { avance: a } : { avance: 1, etat: "allegement" }));
      const corps = (r.corps ?? {}) as { depot?: Depot; error?: string };
      if (r.statut >= 200 && r.statut < 300 && corps.depot) changer(l.cle, { etat: "fait", depot: corps.depot, nom: sansPdf(corps.depot.nom) });
      else changer(l.cle, { etat: "refuse", erreur: message(corps.error ?? (r.statut === 413 ? "trop_lourd" : "indisponible")) });
    }
    setEnvoiEnCours(false);
  };

  return (
    <Superposition>
      <div role="dialog" aria-modal="true" aria-label={titre ?? t("copies_importer")} className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-lg border border-border bg-background shadow-xl">
        <div className="flex flex-none items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{titre ?? t("copies_importer")}</h2>
          <button type="button" onClick={fermer} disabled={envoiEnCours} aria-label={t("fermer")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
          <div
            role="button"
            tabIndex={envoiEnCours ? -1 : 0}
            aria-disabled={envoiEnCours}
            onClick={() => !envoiEnCours && choix.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !envoiEnCours) {
                e.preventDefault();
                choix.current?.click();
              }
            }}
            onDragOver={(e) => {
              if (!e.dataTransfer.types.includes("Files")) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
              setSurvol(true);
            }}
            onDragLeave={() => setSurvol(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSurvol(false);
              ajouter(Array.from(e.dataTransfer.files));
            }}
            className={cn(
              "flex w-full cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 transition-colors",
              envoiEnCours && "cursor-default opacity-50",
              survol ? "border-primary bg-primary/5" : "border-border hover:border-primary/50 hover:bg-muted/50"
            )}
          >
            <Upload className="pointer-events-none mb-2 h-7 w-7 text-muted-foreground" />
            <span className="pointer-events-none text-sm font-medium">{t("copies_ajouter")}</span>
            <span className="pointer-events-none mt-0.5 text-xs text-muted-foreground">{t("copies_glisser")}</span>
          </div>
          <input
            ref={choix}
            type="file"
            accept="application/pdf,.pdf"
            multiple={!unSeul}
            hidden
            onChange={(e) => {
              ajouter(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />

          {lignes.length > 0 && (
            <ul className="divide-y divide-border rounded-md border border-border">
              {lignes.map((l) => {
                const modifiable = !envoiEnCours && (l.etat === "pret" || (l.etat === "refuse" && !l.definitif));
                return (
                  <li key={l.cle} className="space-y-1 px-2.5 py-2">
                    <div className="flex items-center gap-2">
                      <label className="flex min-w-0 flex-1 items-center rounded-md border border-input bg-background focus-within:ring-1 focus-within:ring-ring">
                        <input
                          value={l.nom}
                          onChange={(e) => changer(l.cle, { nom: e.target.value })}
                          disabled={!modifiable}
                          aria-label={t("copies_nom")}
                          title={l.fichier.name}
                          className="h-8 min-w-0 flex-1 bg-transparent px-2 text-base outline-none disabled:text-muted-foreground sm:text-sm"
                        />
                        <span className="flex-none pe-2 text-xs text-muted-foreground">.pdf</span>
                      </label>
                      <span
                        className="w-16 flex-none text-right text-xs tabular-nums text-muted-foreground"
                        title={l.depot ? t("copies_poids", { recu: tailleAffichee(l.depot.octetsRecus, locale) }) : undefined}
                      >
                        {tailleAffichee(l.depot?.octets ?? l.fichier.size, locale)}
                      </span>
                      <span className="flex h-8 w-8 flex-none items-center justify-center">
                        {l.etat === "fait" ? (
                          <Check className="h-4 w-4 text-emerald-600" aria-label={t("copies_importee")} />
                        ) : l.etat === "envoi" || l.etat === "allegement" ? (
                          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setLignes((x) => x.filter((y) => y.cle !== l.cle))}
                            disabled={envoiEnCours}
                            title={t("copies_retirer_de_la_liste")}
                            aria-label={t("copies_retirer_de_la_liste")}
                            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </span>
                    </div>
                    {(l.etat === "envoi" || l.etat === "allegement") && (
                      <div className="flex items-center gap-2" role="progressbar" aria-valuenow={Math.round(l.avance * 100)} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className={cn("h-full rounded-full bg-primary transition-[width]", l.etat === "allegement" && "animate-pulse")} style={{ width: `${Math.round(l.avance * 100)}%` }} />
                        </div>
                        <span className="w-20 flex-none text-right text-xs tabular-nums text-muted-foreground">
                          {l.etat === "allegement" ? t("copies_allegement") : `${Math.round(l.avance * 100)} %`}
                        </span>
                      </div>
                    )}
                    {l.etat === "refuse" && l.erreur && (
                      <p className="flex items-center gap-1 text-xs text-destructive">
                        <AlertCircle className="h-3.5 w-3.5 flex-none" />
                        {l.erreur}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="flex flex-none items-center justify-end gap-2 border-t border-border px-4 py-3">
          {faites > 0 && (
            <span className="me-auto text-xs tabular-nums text-muted-foreground" title={t("copies_importees_aide")}>
              {faites}/{lignes.length}
            </span>
          )}
          <button type="button" onClick={fermer} disabled={envoiEnCours} className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted disabled:opacity-50">
            {faites > 0 && !aEnvoyer.length ? t("fermer") : t("annuler")}
          </button>
          <button
            type="button"
            onClick={() => void importer()}
            disabled={envoiEnCours || !aEnvoyer.length}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"
          >
            {envoiEnCours ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {t("copies_importer_n", { n: aEnvoyer.length })}
          </button>
        </div>
      </div>
    </Superposition>
  );
}
