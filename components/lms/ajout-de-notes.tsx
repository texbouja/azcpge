"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Check, FileUp, Loader2, Plus, X } from "lucide-react";
import { Superposition } from "@/components/sis/superposition";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { normaliser } from "@/lib/lms/recherche-programme";
import type { EleveDuDevoir } from "@/lib/lms/copies-corrigees";
import { cn } from "@/lib/utils";

/**
 * **Ajouter des notes** (chantier 0.99, lot 15 ; Sadik, 27 déc. 2026) — pour
 * les copies corrigées à la main, ou par d'autres moyens : une ligne par
 * élève, son nom trouvé en le tapant, sa note globale ; le scan de la copie
 * corrigée, s'il vient, part avec elle (allégé, sans lecture). `+` ajoute
 * une ligne. Rien ne part avant *Enregistrer* ; un refus reste sur sa ligne.
 */
const MAX_OCTETS = 150 * 1024 * 1024;

interface Ligne {
  cle: string;
  frappe: string;
  eleve: EleveDuDevoir | null;
  note: string;
  fichier: File | null;
  etat: "pret" | "envoi" | "fait" | "refuse";
  erreur: string | null;
}

const nouvelle = (): Ligne => ({ cle: crypto.randomUUID(), frappe: "", eleve: null, note: "", fichier: null, etat: "pret", erreur: null });
const libelle = (e: EleveDuDevoir) => `${e.nom} ${e.prenom}`;

export function AjoutDeNotes({ adresse, eleves, onFermer }: { adresse: string; eleves: EleveDuDevoir[]; onFermer: (ajoutees: number) => void }) {
  const t = useTranslations("lms");
  const [lignes, setLignes] = useState<Ligne[]>(() => [nouvelle()]);
  const [envoi, setEnvoi] = useState(false);
  const faites = lignes.filter((l) => l.etat === "fait").length;
  const message = (code: string) => (t.has(`copies_erreur_${code}`) ? t(`copies_erreur_${code}`) : t("copies_erreur_indisponible"));
  const changer = (cle: string, m: Partial<Ligne>) => setLignes((l) => l.map((x) => (x.cle === cle ? { ...x, ...m } : x)));

  const fermer = () => !envoi && onFermer(faites);
  useEffect(() => {
    const echap = (e: KeyboardEvent) => e.key === "Escape" && fermer();
    window.addEventListener("keydown", echap);
    return () => window.removeEventListener("keydown", echap);
  });

  const choisis = new Set(lignes.flatMap((l) => (l.eleve ? [l.eleve.id] : [])));
  const enregistrer = async () => {
    const liste = lignes.filter((l) => l.etat === "pret" || l.etat === "refuse");
    const vus = new Set<string>();
    let fautes = false;
    for (const l of liste) {
      const n = Number(l.note.trim().replace(",", "."));
      const refus = !l.eleve ? "eleve_manquant" : vus.has(l.eleve.id) ? "eleve_double" : l.note.trim() === "" || !Number.isFinite(n) || n < 0 ? "note_invalide" : null;
      if (l.eleve) vus.add(l.eleve.id);
      if (refus) {
        fautes = true;
        changer(l.cle, { etat: "refuse", erreur: message(refus) });
      }
    }
    if (fautes || !liste.length) return;
    setEnvoi(true);
    for (const l of liste) {
      changer(l.cle, { etat: "envoi", erreur: null });
      const url = `${adresse}?eleve=${encodeURIComponent(l.eleve!.id)}&note=${encodeURIComponent(l.note.trim())}`;
      const r = await apiFetch(url, { method: "POST", headers: { "Content-Type": "application/pdf", ...getActiveAccountSlotHeaders() }, body: l.fichier ?? new Blob([]) }).catch(() => null);
      if (r?.ok) changer(l.cle, { etat: "fait" });
      else {
        const e = r ? ((await r.json().catch(() => ({}))) as { error?: string }) : {};
        changer(l.cle, { etat: "refuse", erreur: message(r?.status === 413 ? "trop_lourd" : (e.error ?? "indisponible")) });
      }
    }
    setEnvoi(false);
  };

  const enAttente = lignes.some((l) => l.etat === "pret" || l.etat === "refuse");
  return (
    <Superposition>
      <div role="dialog" aria-modal="true" aria-label={t("copies_ajouter_notes")} className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-lg border border-border bg-background shadow-xl">
        <div className="flex flex-none items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("copies_ajouter_notes")}</h2>
          <button type="button" onClick={fermer} disabled={envoi} aria-label={t("fermer")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {lignes.map((l) => (
            <LigneDeNote
              key={l.cle}
              ligne={l}
              eleves={eleves.filter((e) => e.id === l.eleve?.id || !choisis.has(e.id))}
              figee={envoi || l.etat === "fait" || l.etat === "envoi"}
              onChange={(m) => changer(l.cle, { ...(l.etat === "refuse" && !("etat" in m) ? { etat: "pret" as const, erreur: null } : {}), ...m })}
              onRetirer={lignes.length > 1 ? () => setLignes((x) => x.filter((y) => y.cle !== l.cle)) : undefined}
              message={message}
            />
          ))}
          <button
            type="button"
            onClick={() => setLignes((l) => [...l, nouvelle()])}
            disabled={envoi}
            title={t("copies_ajouter_ligne")}
            aria-label={t("copies_ajouter_ligne")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-input hover:bg-muted disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-none items-center justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={fermer} disabled={envoi} className="h-9 rounded-md border border-input px-3 text-sm hover:bg-muted disabled:opacity-40">
            {t("fermer")}
          </button>
          <button
            type="button"
            onClick={() => void enregistrer()}
            disabled={envoi || !enAttente}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-40"
          >
            {envoi && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("copies_enregistrer")}
          </button>
        </div>
      </div>
    </Superposition>
  );
}

function LigneDeNote({
  ligne: l,
  eleves,
  figee,
  onChange,
  onRetirer,
  message
}: {
  ligne: Ligne;
  eleves: EleveDuDevoir[];
  figee: boolean;
  onChange: (m: Partial<Ligne>) => void;
  onRetirer?: () => void;
  message: (code: string) => string;
}) {
  const t = useTranslations("lms");
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(0);
  const choix = useRef<HTMLInputElement>(null);
  // Chaque mot tapé, sans accents, dans le nom, le prénom ou la classe.
  const mots = normaliser(l.frappe).split(/\s+/).filter(Boolean);
  const proposes = (mots.length ? eleves.filter((e) => mots.every((m) => normaliser(`${e.nom} ${e.prenom} ${e.classe}`).includes(m))) : eleves).slice(0, 8);
  const prendre = (e: EleveDuDevoir) => {
    onChange({ eleve: e, frappe: libelle(e) });
    setOuvert(false);
  };

  return (
    <div className="space-y-1 rounded-md border border-border p-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-48">
          <input
            value={l.frappe}
            disabled={figee}
            role="combobox"
            aria-expanded={ouvert && proposes.length > 0}
            aria-autocomplete="list"
            aria-label={t("copies_eleve")}
            placeholder={t("copies_eleve")}
            onChange={(e) => {
              onChange({ frappe: e.target.value, eleve: null });
              setOuvert(true);
              setActif(0);
            }}
            onFocus={() => setOuvert(true)}
            onBlur={() => setTimeout(() => setOuvert(false), 150)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActif((i) => Math.min(i + 1, proposes.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActif((i) => Math.max(i - 1, 0));
              } else if (e.key === "Enter" && ouvert && proposes[actif]) {
                e.preventDefault();
                prendre(proposes[actif]);
              }
            }}
            className={cn("h-8 w-full rounded-md border bg-background px-2 text-base sm:text-sm", l.eleve ? "border-input" : "border-input text-muted-foreground")}
          />
          {ouvert && !figee && proposes.length > 0 && (
            <ul role="listbox" className="absolute inset-x-0 top-full z-10 mt-0.5 max-h-60 overflow-y-auto rounded-md border border-border bg-background py-1 shadow-lg">
              {proposes.map((e, i) => (
                <li
                  key={e.id}
                  role="option"
                  aria-selected={i === actif}
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    prendre(e);
                  }}
                  className={cn("flex cursor-pointer items-center justify-between gap-2 px-2 py-1 text-sm", i === actif && "bg-muted")}
                >
                  <span className="truncate">
                    <span className="font-medium">{e.nom}</span> {e.prenom}
                  </span>
                  <span className="flex-none text-xs text-muted-foreground">{e.classe}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <input
          inputMode="decimal"
          value={l.note}
          disabled={figee}
          aria-label={t("copies_note_globale")}
          placeholder={t("copies_note_globale")}
          onChange={(e) => onChange({ note: e.target.value })}
          className="h-8 w-20 rounded-md border border-input bg-background px-2 text-right text-base tabular-nums sm:text-sm"
        />
        <button
          type="button"
          onClick={() => choix.current?.click()}
          disabled={figee}
          title={l.fichier ? l.fichier.name : t("copies_scan_corrige")}
          aria-label={t("copies_scan_corrige")}
          className={cn("inline-flex h-8 w-8 flex-none items-center justify-center rounded-md border hover:bg-muted disabled:opacity-40", l.fichier ? "border-primary text-primary" : "border-input text-muted-foreground")}
        >
          <FileUp className="h-4 w-4" />
        </button>
        <input
          ref={choix}
          type="file"
          accept="application/pdf,.pdf"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = "";
            if (!f) return;
            if (f.size > MAX_OCTETS) return onChange({ etat: "refuse", erreur: message("trop_lourd") });
            if (!(f.type === "application/pdf" || /\.pdf$/i.test(f.name))) return onChange({ etat: "refuse", erreur: message("pdf_invalide") });
            onChange({ fichier: f });
          }}
        />
        <span className="flex h-8 w-8 flex-none items-center justify-center">
          {l.etat === "fait" ? (
            <Check className="h-4 w-4 text-emerald-600" />
          ) : l.etat === "envoi" ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          ) : onRetirer ? (
            <button type="button" onClick={onRetirer} disabled={figee} title={t("copies_retirer_de_la_liste")} aria-label={t("copies_retirer_de_la_liste")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </span>
      </div>
      {l.fichier && (
        <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
          {l.fichier.name}
          {!figee && (
            <button type="button" onClick={() => onChange({ fichier: null })} aria-label={t("copies_retirer_de_la_liste")} className="rounded p-0.5 hover:bg-muted">
              <X className="h-3 w-3" />
            </button>
          )}
        </p>
      )}
      {l.etat === "refuse" && l.erreur && (
        <p className="flex items-center gap-1 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 flex-none" />
          {l.erreur}
        </p>
      )}
    </div>
  );
}
