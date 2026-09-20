"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **Les devoirs du centre — ce qui est programmé, et ce qui est corrigé.**
 *
 * Rien ne se crée ici : un devoir **naît dans l'agenda** (chantier 0.04,
 * règle 6), avec ses classes cibles. Cet écran le lit, et c'est de là que la
 * saisie des notes partira.
 *
 * Ce qu'on y voit tient en une ligne par devoir : sa matière, son jour, son
 * trimestre — **déduit, jamais saisi** —, les classes qu'il vise, son barème,
 * son coefficient, et combien de copies sont entrées.
 */
interface Devoir {
  id: string;
  periodeId: string;
  libelle: string;
  jour: string;
  heureDebut: string;
  heureFin: string;
  matiere: string | null;
  matiereCourt: string | null;
  /** `null` tant que les notes ne sont pas saisies. */
  bareme: string | null;
  coefficient: string;
  classes: string[];
  classeIds: string[];
  /** Le rang du trimestre, ou `null` quand le devoir tombe hors année. */
  trimestre: number | null;
  notes: number;
}

interface Etat {
  annee: string;
  devoirs: Devoir[];
  peutSaisir: boolean;
  peutRectifier: boolean;
  sansPortee?: boolean;
}

export function Devoirs() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch("/api/sis/devoirs", { headers: getActiveAccountSlotHeaders() });

      if (!r.ok) {
        const corps = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (corps.error ?? "indisponible"));
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  if (erreur) {
    return (
      <p role="alert" className="mx-4 mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
        {t(`erreur_${erreur}`)}
      </p>
    );
  }

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (etat.sansPortee) {
    return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("devoirs_vide")}</p>;
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-baseline gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_devoirs")}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{etat.annee}</span>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {etat.devoirs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("devoirs_aucun")}</p>
        ) : (
          <ul className="space-y-1">
            {etat.devoirs.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2.5 text-sm"
              >
                <span className="font-medium">{d.matiereCourt ?? d.matiere ?? "—"}</span>
                <span className="text-muted-foreground tabular-nums">{d.jour}</span>

                {/* Déduit de la date, jamais saisi : hors année, on le dit. */}
                <span
                  title={t("devoirs_trimestre_aide")}
                  className={cn("text-xs tabular-nums", d.trimestre === null && "text-destructive")}
                >
                  {d.trimestre === null ? t("devoirs_hors_annee") : t("devoirs_trimestre", { rang: d.trimestre })}
                </span>

                <span className="text-muted-foreground">{d.classes.join(" · ") || "—"}</span>

                {/* **Ce qui juge se règle ici**, pas à l'agenda : le poids du
                    devoir, et le barème une fois le sujet écrit. */}
                {etat.peutSaisir ? (
                  <Reglage devoir={d} onRegle={charger} />
                ) : (
                  <>
                    {d.bareme && (
                      <span
                        title={t("devoirs_bareme_aide")}
                        className="ms-auto text-xs tabular-nums text-muted-foreground"
                      >
                        /{d.bareme}
                      </span>
                    )}
                    <span
                      title={t("devoirs_coefficient_aide")}
                      className={cn("text-xs tabular-nums text-muted-foreground", !d.bareme && "ms-auto")}
                    >
                      ×{d.coefficient}
                    </span>
                  </>
                )}

                {/* Zéro note n'est pas « rien » : c'est « pas encore corrigé ». */}
                <span title={t("devoirs_notes_aide")} className="text-xs tabular-nums">
                  {d.notes}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * **Le poids et le barème, réglés sur la ligne.**
 *
 * Pas de fenêtre : ce sont deux nombres, et les ouvrir ailleurs ferait un
 * geste de plus pour ce qui se corrige d'un caractère. Ils partent à la
 * sortie du champ — on ne valide pas un chiffre qu'on vient de taper.
 */
function Reglage({ devoir, onRegle }: { devoir: Devoir; onRegle: () => void }) {
  const t = useTranslations("sis");
  const [bareme, setBareme] = useState(devoir.bareme ?? "");
  const [coefficient, setCoefficient] = useState(devoir.coefficient);
  const [refuse, setRefuse] = useState(false);

  const poser = async (champ: "bareme" | "coefficient", valeur: string) => {
    if (valeur === (champ === "bareme" ? (devoir.bareme ?? "") : devoir.coefficient)) return;

    try {
      const r = await apiFetch(`/api/sis/devoirs/${devoir.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ [champ]: valeur }),
      });

      setRefuse(!r.ok);
      if (r.ok) onRegle();
    } catch {
      setRefuse(true);
    }
  };

  const champ = cn(
    "w-14 rounded-md border bg-background px-1.5 py-0.5 text-xs tabular-nums text-end",
    refuse ? "border-red-500" : "border-border"
  );

  return (
    <span className="ms-auto inline-flex items-center gap-1.5">
      <span className="text-xs text-muted-foreground">/</span>
      <input
        inputMode="decimal"
        value={bareme}
        title={t("devoirs_bareme_aide")}
        onChange={(e) => setBareme(e.target.value)}
        onBlur={() => poser("bareme", bareme)}
        className={champ}
      />
      <span className="text-xs text-muted-foreground">×</span>
      <input
        inputMode="decimal"
        value={coefficient}
        title={t("devoirs_coefficient_aide")}
        onChange={(e) => setCoefficient(e.target.value)}
        onBlur={() => poser("coefficient", coefficient)}
        className={champ}
      />
    </span>
  );
}
