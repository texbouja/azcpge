"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2, ShieldAlert } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **La clôture d'un conseil — conçue pour un écran de main** (règle 17).
 *
 * Tous les professeurs du conseil sont appelés à valider, chacun **depuis son
 * propre compte**, et en pratique **depuis son téléphone**. Cet écran-là se
 * conçoit donc pour un téléphone, pas pour un poste de bureau : une seule
 * colonne, un bouton qui tient sous le pouce, et rien à faire défiler avant
 * de comprendre ce qu'on signe.
 *
 * **Le seuil se franchit tout seul.** Dès que le poids réuni atteint la
 * barre, le conseil se clôt — attendre un geste de plus rendrait la
 * délibération dépendante de qui pense à cliquer en dernier.
 */
interface Decompte {
  poidsAppele: number;
  poidsProfesseurs: number;
  poidsDirection: number;
  poidsAtteint: number;
  seuil: number;
  pourcentage: number;
  atteint: boolean;
  manquants: Array<{ personneId: string; poids: number; qui: string }>;
}

/** Ce qui bloque le gel — trous ou matières manquantes (règle 30, portée au conseil). */
interface Blocage {
  trous: Array<{ eleve: string; devoir: string; classe: string; matiere: string }>;
  manquantes: Array<{ eleve: string; matiere: string }>;
  reclamations: Array<{ eleve: string; libelle: string }>;
}

interface Etat {
  conseil: {
    id: string;
    libelle: string;
    trimestre: number;
    etat: "delibere" | "attente_validations" | "clos";
    exception: boolean;
    classes: string[];
  };
  decompte: Decompte;
  validations: Array<{
    personneId: string;
    qui: string;
    poids: number;
    preside: boolean;
    valideLe: string;
  }>;
  mesCharges: Array<{ classe: string; matiere: string; coefficient: number }>;
  monPoids: number;
  aiValide: boolean;
  peutValider: boolean;
  peutAppeler: boolean;
  peutExcepter: boolean;
  blocage: Blocage | null;
  /** Les réclamations ouvertes de ses classes et de son trimestre (0.23). */
  reclamations: Array<{ eleve: string; libelle: string }>;
}

export function Cloture({ conseilId, onFerme }: { conseilId: string; onFerme: () => void }) {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/conseils/${conseilId}/cloture`, {
        headers: getActiveAccountSlotHeaders(),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      setEtat((await r.json()) as Etat);
    } catch {
      setErreur("indisponible");
    }
  }, [conseilId]);

  useEffect(() => {
    charger();
  }, [charger]);

  const appeler = async (methode: string, corps?: unknown) => {
    setEnCours(true);

    try {
      const r = await apiFetch(`/api/sis/conseils/${conseilId}/cloture`, {
        method: methode,
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: corps === undefined ? undefined : JSON.stringify(corps),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return;
      }

      setErreur(null);
      await charger();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  if (erreur && !etat) {
    return (
      <div className="px-4 py-4 space-y-3">
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t(`erreur_${erreur}`)}
        </p>
        <button onClick={onFerme} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
          {t("retour")}
        </button>
      </div>
    );
  }

  if (!etat) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const { conseil, decompte } = etat;
  const part = decompte.poidsAppele === 0 ? 0 : Math.min(100, decompte.pourcentage);
  const barre = decompte.poidsAppele === 0 ? 0 : (decompte.seuil / decompte.poidsAppele) * 100;

  return (
    /* Une seule colonne, bornée : cet écran s'ouvre sur un téléphone. */
    <div className="mx-auto w-full max-w-md px-4 py-4 space-y-4">
      <div className="space-y-1">
        <button onClick={onFerme} className="text-xs text-muted-foreground hover:underline">
          {t("retour")}
        </button>

        <h2 className="text-base font-semibold">{conseil.libelle}</h2>
        <p className="text-sm text-muted-foreground">
          {conseil.classes.join(" · ")} · {t("devoirs_trimestre", { rang: conseil.trimestre })}
        </p>
      </div>

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      {/* **Ce qui a manqué reste lisible** (règle 18) : un conseil clos à 71 %
          ne se lit pas comme un conseil clos à 100 %. */}
      <div className="space-y-1">
        <div className="flex items-baseline gap-2 text-sm">
          <span className="font-medium tabular-nums">{Math.round(decompte.pourcentage)} %</span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {decompte.poidsAtteint} / {decompte.poidsAppele}
          </span>
          <span className="ms-auto text-xs text-muted-foreground tabular-nums" title={t("cloture_seuil_aide")}>
            {t("cloture_seuil", { seuil: Math.round(barre) })}
          </span>
        </div>

        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn("h-full transition-all", decompte.atteint ? "bg-primary" : "bg-primary/50")}
            style={{ width: `${part}%` }}
          />
          {/* La barre à franchir, marquée là où elle est. */}
          <div className="absolute inset-y-0 w-px bg-foreground/60" style={{ left: `${Math.min(100, barre)}%` }} />
        </div>

        {conseil.exception && (
          <p className="inline-flex items-center gap-1.5 text-xs text-destructive" title={t("cloture_exception_aide")}>
            <ShieldAlert className="w-3.5 h-3.5" />
            {t("cloture_exception")}
            {decompte.poidsDirection > 0 && ` · +${decompte.poidsDirection}`}
          </p>
        )}
      </div>

      {/* **Le seuil est atteint, la grille ne l'est pas** (règle 30) : la
          clôture attend, et le refus nomme ce qui manque plutôt que de
          laisser un conseil « à 100 % » rester silencieusement ouvert. */}
      {/* **Les réclamations ouvertes** (0.23) : tranchées avant le conseil,
          qui ne se tient pas sur elles. */}
      {etat.reclamations.length > 0 && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 space-y-1 text-xs">
          <p className="font-medium text-destructive">{t("cloture_reclamations", { n: etat.reclamations.length })}</p>
          <ul className="space-y-0.5 text-muted-foreground">
            {etat.reclamations.map((x, i) => (
              <li key={`r-${i}`}>{`${x.eleve} — ${x.libelle}`}</li>
            ))}
          </ul>
        </div>
      )}

      {etat.blocage && (etat.blocage.trous.length > 0 || etat.blocage.manquantes.length > 0) && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 space-y-1 text-xs">
          <p className="font-medium text-destructive">{t("cloture_bloquee")}</p>
          <ul className="space-y-0.5 text-muted-foreground">
            {etat.blocage.trous.map((x, i) => (
              <li key={`t-${i}`}>{t("cloture_bloquee_trou", { eleve: x.eleve, devoir: x.devoir })}</li>
            ))}
            {etat.blocage.manquantes.map((x, i) => (
              <li key={`m-${i}`}>{t("cloture_bloquee_manquante", { eleve: x.eleve, matiere: x.matiere })}</li>
            ))}
          </ul>
        </div>
      )}

      {conseil.etat === "clos" ? (
        <div className="space-y-2">
          <p className="rounded-md border border-border px-3 py-2 text-sm">{t("cloture_close")}</p>

          {/* **La mesure d'exception rouvre** (règle 31, portée au conseil) :
              vide les tuples gelés et les validations pour un nouveau tour. */}
          {etat.peutExcepter && (
            <button
              onClick={() => appeler("POST", { exception: true })}
              disabled={enCours}
              title={t("cloture_rouvrir_aide")}
              className="w-full rounded-md border border-destructive/40 px-3 py-2 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-40"
            >
              {t("cloture_rouvrir")}
            </button>
          )}
        </div>
      ) : (
        <>
          {/* **Ce que moi j'ai à faire** — la seule question de cet écran. */}
          {etat.mesCharges.length > 0 && (
            <div className="rounded-md border border-border p-3 space-y-2">
              <p className="text-xs text-muted-foreground">
                {t("cloture_mon_poids", { poids: etat.monPoids })}
              </p>

              <ul className="text-sm space-y-0.5">
                {etat.mesCharges.map((c, i) => (
                  <li key={i} className="flex items-baseline gap-2">
                    <span>{c.classe}</span>
                    <span className="text-muted-foreground">{c.matiere}</span>
                    <span className="ms-auto tabular-nums text-muted-foreground">×{c.coefficient}</span>
                  </li>
                ))}
              </ul>

              {etat.aiValide ? (
                <button
                  onClick={() => appeler("DELETE")}
                  disabled={enCours}
                  title={t("cloture_retirer_aide")}
                  className="w-full rounded-md border border-border px-3 py-3 text-sm hover:bg-muted disabled:opacity-40"
                >
                  {t("cloture_retirer")}
                </button>
              ) : (
                etat.peutValider && (
                  <button
                    onClick={() => appeler("PUT")}
                    disabled={enCours}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-3 py-3 text-sm text-primary-foreground disabled:opacity-40"
                  >
                    {enCours ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    {t("cloture_valider")}
                  </button>
                )
              )}
            </div>
          )}

          {conseil.etat === "delibere" && etat.peutAppeler && (
            <button
              onClick={() => appeler("POST")}
              disabled={enCours}
              title={t("cloture_appeler_aide")}
              className="w-full rounded-md border border-primary/50 px-3 py-3 text-sm text-primary hover:bg-primary/10 disabled:opacity-40"
            >
              {t("cloture_appeler")}
            </button>
          )}

          {/* **Pas plus de monde, un responsable** (règle 18). */}
          {!conseil.exception && etat.peutExcepter && conseil.etat === "attente_validations" && (
            <button
              onClick={() => appeler("POST", { exception: true })}
              disabled={enCours}
              title={t("cloture_excepter_aide")}
              className="w-full rounded-md border border-border px-3 py-2 text-xs text-muted-foreground hover:bg-muted disabled:opacity-40"
            >
              {t("cloture_excepter")}
            </button>
          )}
        </>
      )}

      {/* Nominatives et datées : c'est ce qui fait la valeur du document. */}
      {etat.validations.length > 0 && (
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">{t("cloture_validations")}</span>
          <ul className="text-sm space-y-0.5">
            {etat.validations.map((v) => (
              <li key={v.personneId} className="flex items-baseline gap-2">
                <Check className="w-3.5 h-3.5 shrink-0 text-primary" />
                <span>{v.qui}</span>
                {v.preside && <span className="text-xs text-muted-foreground">{t("cloture_preside")}</span>}
                <span className="ms-auto text-xs tabular-nums text-muted-foreground">
                  {v.preside ? `+${etat.decompte.poidsDirection}` : v.poids}
                </span>
                <span className="text-xs tabular-nums text-muted-foreground">{v.valideLe.slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {decompte.manquants.length > 0 && conseil.etat !== "clos" && (
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground">{t("cloture_manquants")}</span>
          <ul className="text-sm space-y-0.5">
            {decompte.manquants.map((m) => (
              <li key={m.personneId} className="flex items-baseline gap-2 text-muted-foreground">
                <span>{m.qui}</span>
                <span className="ms-auto text-xs tabular-nums">{m.poids}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
