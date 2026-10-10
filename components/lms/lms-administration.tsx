"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Loader2, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { KEYWORD_PALETTE } from "@/stores/settings-store";
import { DisqueCategorie } from "@/components/lms/lms-categorie";
import type { Categorie } from "@/components/lms/types";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";

/**
 * **L'administration du LMS** (plan 0.20, § 5) : poser les dossiers de
 * l'année, confier les documents d'un professeur qui part, tenir la liste
 * des catégories.
 */
export interface LmsAdministrationProps {
  titre: string;
  categories: Categorie[];
  onChange: () => void;
}

const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
const bouton = "inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60";

async function envoyer(url: string, methode: string, corps: unknown) {
  const reponse = await apiFetch(url, {
    method: methode,
    headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
    body: JSON.stringify(corps),
  });
  return { ok: reponse.ok, corps: (await reponse.json().catch(() => ({}))) as Record<string, unknown> };
}

export function LmsAdministration({ titre, categories, onChange }: LmsAdministrationProps) {
  const t = useTranslations("lms");
  // Les catégories des natures (0.20.3) se règlent avec elles, dans Paramètres.
  const [liste, setListe] = useState(() => categories.filter((c) => !c.nature));
  const [nouvelle, setNouvelle] = useState("");
  const [de, setDe] = useState("");
  const [a, setA] = useState("");
  const [enCours, setEnCours] = useState<string | null>(null);
  const [retour, setRetour] = useState<Record<string, string>>({});

  const geste = async (nom: string, fn: () => Promise<string>) => {
    setEnCours(nom);
    try {
      const r = await fn();
      setRetour((v) => ({ ...v, [nom]: r }));
    } finally {
      setEnCours(null);
    }
  };

  const deplacer = (i: number, d: number) =>
    setListe((v) => {
      const w = [...v];
      [w[i], w[i + d]] = [w[i + d], w[i]];
      return w;
    });

  return (
    <div className="max-w-3xl mx-auto px-4 py-4 space-y-8">
      <h2 className="hidden md:block text-lg font-semibold truncate">{titre}</h2>
      <section className="space-y-2">
        <h2 className="text-base font-semibold">{t("admin_dossiers")}</h2>
        <button
          type="button"
          disabled={!!enCours}
          className={bouton}
          onClick={() =>
            geste("dossiers", async () => {
              const r = await envoyer("/api/lms/administration", "POST", { geste: "dossiers" });
              if (!r.ok) return t("erreur_indisponible");
              const crees = (r.corps.crees as string[] | undefined) ?? [];
              const inconnues = (r.corps.inconnues as string[] | undefined) ?? [];
              return `${t("admin_crees", { n: crees.length })}${inconnues.length ? ` · ${t("admin_inconnues", { n: inconnues.length })}` : ""}`;
            })
          }
        >
          {enCours === "dossiers" && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("admin_poser")}
        </button>
        {retour.dossiers && <p className="text-sm text-muted-foreground">{retour.dossiers}</p>}
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">{t("admin_confier")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input type="email" value={de} onChange={(e) => setDe(e.target.value)} placeholder={t("admin_de")} className={champ} />
          <input type="email" value={a} onChange={(e) => setA(e.target.value)} placeholder={t("admin_a")} className={champ} />
        </div>
        <button
          type="button"
          disabled={!!enCours || !de || !a}
          className={bouton}
          onClick={() =>
            geste("confier", async () => {
              const r = await envoyer("/api/lms/administration", "POST", { geste: "confier", de, a });
              return r.ok ? t("admin_confie") : t("erreur_indisponible");
            })
          }
        >
          {enCours === "confier" && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("admin_confier_bouton")}
        </button>
        {retour.confier && <p className="text-sm text-muted-foreground">{retour.confier}</p>}
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-semibold">{t("categories")}</h2>
        <ul className="space-y-1">
          {liste.map((c, i) => (
            <li key={c.id || `nouvelle-${i}`} className="flex items-center gap-2">
              <DisqueCategorie categorie={c} petit />
              <input
                value={c.nom}
                onChange={(e) => setListe((v) => v.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))}
                className={champ}
              />
              <input
                value={c.abrege ?? ""}
                maxLength={4}
                title={t("admin_abrege")}
                onChange={(e) => setListe((v) => v.map((x, j) => (j === i ? { ...x, abrege: e.target.value } : x)))}
                className="w-16 flex-shrink-0 rounded-md border border-border bg-background px-2 py-2 text-sm"
              />
              <select
                value={c.couleur ?? "gray"}
                title={t("admin_couleur")}
                onChange={(e) => setListe((v) => v.map((x, j) => (j === i ? { ...x, couleur: e.target.value } : x)))}
                className="w-24 flex-shrink-0 rounded-md border border-border bg-background px-1 py-2 text-sm"
              >
                {Object.keys(KEYWORD_PALETTE).map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              <button type="button" disabled={i === 0} onClick={() => deplacer(i, -1)} className="p-1.5 rounded hover:bg-muted disabled:opacity-30" aria-label={t("monter")}>
                <ArrowUp className="w-4 h-4" />
              </button>
              <button type="button" disabled={i === liste.length - 1} onClick={() => deplacer(i, 1)} className="p-1.5 rounded hover:bg-muted disabled:opacity-30" aria-label={t("descendre")}>
                <ArrowDown className="w-4 h-4" />
              </button>
              <button type="button" onClick={() => setListe((v) => v.filter((_, j) => j !== i))} className="p-1.5 rounded hover:bg-muted" aria-label={t("retirer")}>
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} placeholder={t("admin_nouvelle")} className={champ} />
          <button
            type="button"
            disabled={!nouvelle.trim()}
            onClick={() => {
              setListe((v) => [...v, { id: "", nom: nouvelle.trim(), abrege: nouvelle.trim().slice(0, 3), couleur: "gray" }]);
              setNouvelle("");
            }}
            className="p-2 rounded-md border border-border hover:bg-muted disabled:opacity-30"
            aria-label={t("ajouter")}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          disabled={!!enCours}
          className={bouton}
          onClick={() =>
            geste("categories", async () => {
              const r = await envoyer("/api/lms/categories", "PUT", { categories: liste });
              if (r.ok) onChange();
              const code = r.corps.error ? `erreur_${String(r.corps.error)}` : null;
              return r.ok ? t("enregistre") : code && t.has(code) ? t(code) : t("erreur_indisponible");
            })
          }
        >
          {enCours === "categories" && <Loader2 className="w-4 h-4 animate-spin" />}
          {t("enregistrer")}
        </button>
        {retour.categories && <p className="text-sm text-muted-foreground">{retour.categories}</p>}
      </section>
    </div>
  );
}
