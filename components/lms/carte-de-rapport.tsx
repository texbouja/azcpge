"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download, FileText } from "lucide-react";
import { OeilPdf, estUnPdf } from "@/components/lms/lecture-pdf";
import { rangDuJour } from "@/lib/sis/recurrence";
import { useAuthStore } from "@/stores/auth-store";
import { TexteDeMessage, TexteRiche } from "@/components/fils/texte";
import { sansSources } from "@/lib/sis/banque";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

/**
 * **Un rapport de colle, à l'écran** (chantier 0.22.2) — la note et ses
 * rubriques, les observations, l'énoncé quand le serveur le donne. Le même
 * rendu pour l'élève (LMS) et pour la direction (SIS) ; chacun y ajoute ce
 * qu'il lui faut (`avant`, `pied`).
 */
export interface RapportAffiche {
  jour: string;
  nature: string;
  matiere: string;
  colleur: string | null;
  rubriques: Array<{ libelle: string; maximum: number; note: number }>;
  note: number;
  bareme: number;
  observations: string | null;
  enonce: {
    mode: string;
    source: string | null;
    /**
     * Les fichiers du dépôt que l'énoncé inclut (0.22.9) : pour la direction,
     * un blob s'il est lisible ; pour l'élève, l'adresse du socle qui rend ce
     * qu'il a reçu (0.22.13).
     */
    inclus?: Array<{ nom: string; type: string; blobId?: string | null; adresse?: string }>;
  } | null;
}

/** Un énoncé qui dit quelque chose : une planche ouverte puis laissée vide n'en est pas un. */
function aDuContenu(e: RapportAffiche["enonce"]): boolean {
  if (!e) return false;
  if (e.mode === "riche") return !!e.source && /"(text|latex)"\s*:\s*"[^"]/.test(e.source);
  return !!e.source?.trim();
}

async function lireParLeSocle(adresse: string): Promise<Blob> {
  const r = await apiFetch(adresse, { headers: getActiveAccountSlotHeaders() });
  if (!r.ok) throw new Error(String(r.status));
  return r.blob();
}

function enregistrer(blob: Blob, nom: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const jj_mm = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;

export function CarteDeRapport({ rapport: r, lmsId, avant, pied }: { rapport: RapportAffiche; lmsId: string | null; avant?: ReactNode; pied?: ReactNode }) {
  const t = useTranslations("lms");
  const ts = useTranslations("sis");
  const locale = useLocale();
  const nombre = (n: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const client = useAuthStore((s) => s.client);
  const e = aDuContenu(r.enonce) ? r.enonce : null;
  return (
    <article className="space-y-2 rounded-md border border-border p-3">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm">
        {avant}
        <span className="font-medium">{r.matiere}</span>
        <span>{`${ts(JOURS[rangDuJour(r.jour)])} ${jj_mm(r.jour)}`}</span>
        {r.colleur && <span className="text-muted-foreground">{r.colleur}</span>}
        {r.nature === "simulation" && <span className="text-xs text-muted-foreground">{t("colles_simulation")}</span>}
        <span className="ms-auto rounded bg-primary/10 px-2 py-0.5 font-semibold tabular-nums text-primary">
          {nombre(r.note)} / {nombre(r.bareme)}
        </span>
      </header>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 text-xs sm:grid-cols-[1fr_auto_1fr_auto]">
        {r.rubriques.map((x) => (
          <div key={x.libelle} className="contents">
            <dt className="truncate text-muted-foreground" title={x.libelle}>
              {x.libelle}
            </dt>
            <dd className="text-end tabular-nums">
              {nombre(x.note)} / {nombre(x.maximum)}
            </dd>
          </div>
        ))}
      </dl>
      {r.observations && <TexteDeMessage texte={r.observations} />}
      {e && (
        <section className="space-y-1 border-t border-border pt-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("rapport_enonce")}</h3>
          {e.mode === "riche" && e.source ? (
            <TexteRiche json={e.source} />
          ) : e.mode === "markdown" && e.source ? (
            // Une inclusion se dit par son nom ; le fichier s'ouvre en dessous.
            <TexteDeMessage texte={sansSources(e.source).replace(/!\[\[([^\]#|\n]+?)(?:#(\d+))?\]\]/g, (_, nom: string, page?: string) => `▣ ${nom}${page ? ` · p. ${page}` : ""}`)} />
          ) : null}
          {(e.inclus ?? []).length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1">
              {(e.inclus ?? []).map((f) => {
                const charger = f.adresse ? () => lireParLeSocle(f.adresse as string) : f.blobId && lmsId && client ? () => client.fetchBlob(f.blobId as string, f.nom, f.type, lmsId) : null;
                return (
                  <li key={f.nom} className="inline-flex items-center gap-0.5">
                    {charger && estUnPdf(f) && <OeilPdf taille="xs" titre={f.nom.replace(/\.pdf$/i, "")} cle={`rapport:${f.adresse ?? f.blobId}`} nomDuFichier={f.nom} charger={charger} />}
                    {charger ? (
                      <button
                        type="button"
                        onClick={() => void charger().then((b) => enregistrer(b, f.nom)).catch(() => undefined)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs hover:bg-muted"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {f.nom}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground">
                        <FileText className="w-3.5 h-3.5" />
                        {f.nom}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {pied}
    </article>
  );
}
