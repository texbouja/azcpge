"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";

/**
 * **La feuille d'appel — une fenêtre, plus un écran.**
 *
 * L'appel n'est pas ce que le centre regarde : ce qu'il regarde, c'est
 * l'absence — ce qu'elle devient, qui en décide, sous quel délai. L'appel est
 * le geste qui la produit, et un geste se fait dans une fenêtre : on l'ouvre,
 * on valide ou on annule, elle se referme et l'écran reprend.
 *
 * **On ne note que les absents.**
 *
 * Présent est l'état courant et ne se saisit pas : trente cases à cocher pour
 * trois absents, ce serait vingt-sept gestes inutiles et autant d'occasions de
 * se tromper.
 *
 * **Et rien ne part avant la validation.** Une coche qu'on pose puis qu'on
 * retire ne doit pas laisser de trace : la feuille se tient ici, elle part
 * d'un seul geste. Ce geste est aussi ce qui date l'appel — la seule chose qui
 * distingue « tous présents » de « personne n'a fait l'appel ».
 */
interface Eleve {
  id: string;
  nom: string;
  prenom: string;
  absent: boolean;
}

interface Feuille {
  seance: {
    id: string;
    classe: string | null;
    matiere: string | null;
    groupe: string | null;
    debut: string;
    fin: string;
    appelFait: boolean;
  };
  eleves: Eleve[];
  peutEcrire: boolean;
}

export interface ModaleAppelProps {
  seanceId: string;
  onFerme: () => void;
  /** Appelée après une validation réussie — l'écran derrière se recharge. */
  onValide: () => void;
}

export function ModaleAppel({ seanceId, onFerme, onValide }: ModaleAppelProps) {
  const t = useTranslations("sis");
  const [feuille, setFeuille] = useState<Feuille | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  // L'état de la feuille vit ici, et nulle part ailleurs, jusqu'à validation.
  const [absents, setAbsents] = useState<Set<string>>(new Set());
  const [enCours, setEnCours] = useState(false);
  const [valide, setValide] = useState(false);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      const r = await apiFetch(`/api/sis/appel/${seanceId}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        setErreur(r.status === 404 ? "sans_acces" : "indisponible");
        return;
      }
      const corps = (await r.json()) as Feuille;
      setFeuille(corps);
      setAbsents(new Set(corps.eleves.filter((e) => e.absent).map((e) => e.id)));
    } catch {
      setErreur("indisponible");
    }
  }, [seanceId]);

  useEffect(() => {
    charger();
  }, [charger]);

  const basculer = (id: string) =>
    setAbsents((avant) => {
      const apres = new Set(avant);
      if (apres.has(id)) apres.delete(id);
      else apres.add(id);
      setValide(false);
      return apres;
    });

  const valider = async () => {
    setEnCours(true);
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/appel/${seanceId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ absents: [...absents] }),
      });

      if (!r.ok) {
        setErreur("indisponible");
        return;
      }

      setValide(true);
      await charger();
      onValide();
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cadre = (contenu: React.ReactNode) => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-lg max-h-full flex flex-col rounded-lg border border-border bg-background shadow-lg">
        {contenu}
      </div>
    </div>
  );

  if (erreur === "sans_acces") {
    return cadre(
      <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p className="text-sm text-muted-foreground">{t("appel_vide")}</p>
        <button onClick={onFerme} className="rounded-md border border-border px-3 py-2 text-sm hover:bg-muted">
          {t("fermer")}
        </button>
      </div>
    );
  }

  if (!feuille) {
    return cadre(
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const s = feuille.seance;

  return cadre(
    <>
      <header className="border-b border-border px-4 py-3">
        <button
          onClick={onFerme}
          title={t("fermer")}
          aria-label={t("fermer")}
          className="float-end rounded-md p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="w-4 h-4" />
        </button>
        <h2 className="text-base font-semibold">
          {s.classe} — {s.matiere ?? "—"}
          {s.groupe && <span className="ms-2 text-sm font-normal text-muted-foreground">{s.groupe}</span>}
        </h2>
        <p className="text-sm text-muted-foreground tabular-nums">
          {s.debut.slice(0, 10)} · {s.debut.slice(11, 16)}–{s.fin.slice(11, 16)}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{t("appel_aide")}</p>
      </header>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-3">
        <ul className="space-y-1">
          {feuille.eleves.map((e) => {
            const estAbsent = absents.has(e.id);

            return (
              <li key={e.id}>
                <button
                  type="button"
                  disabled={!feuille.peutEcrire}
                  onClick={() => basculer(e.id)}
                  aria-pressed={estAbsent}
                  className={cn(
                    "w-full flex items-center justify-between rounded-md border px-3 py-2.5 text-start transition-colors",
                    "disabled:opacity-60",
                    estAbsent
                      ? "border-destructive/50 bg-destructive/10 text-foreground"
                      : "border-border hover:bg-muted"
                  )}
                >
                  <span className="font-medium">{`${e.prenom} ${e.nom}`}</span>
                  <span className={cn("text-xs", estAbsent ? "text-destructive font-medium" : "text-muted-foreground")}>
                    {estAbsent ? t("absent") : t("present")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="border-t border-border px-4 py-3 flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground me-auto">
            {absents.size === 0 ? t("aucun_absent") : t("compte_absents", { nombre: absents.size })}
          </span>

          {valide && (
            <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
              <CheckCircle2 className="w-4 h-4" />
              {t("appel_valide")}
            </span>
          )}

          <button onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>

          {feuille.peutEcrire && (
            <button
              onClick={valider}
              disabled={enCours}
              className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
            >
              {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
              {s.appelFait ? t("revalider_appel") : t("valider_appel")}
            </button>
          )}
        </footer>

      {erreur && (
        <p role="alert" className="mx-4 mb-3 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t("indisponible")}
        </p>
      )}
    </>
  );
}
