"use client";

import { useCallback, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { Superposition } from "@/components/sis/superposition";

/**
 * **Ce qu'un geste va changer, avant qu'il l'écrive** (chantier 0.03.2) —
 * poser ou corriger une règle, intégrer, corriger, retirer une période,
 * publier un DS. La route l'exécute à blanc (`?apercu=1`) ; s'il retire des
 * séances ou laisse un chevauchement, la personne confirme. C'est ce qui
 * aurait arrêté le geste du 21 oct. (`docs/incidents`).
 */
interface BilanDeClasse {
  classe: string;
  posees: number;
  retirees: number;
  /** Parmi les retirées, celles des périodes spéciales que le calcul remet en règle. */
  speciales?: number;
  corrigees: number;
  /** Ce que le geste aurait retiré, gardé parce que cela a servi. */
  preservees?: number;
}

interface Bilan {
  classes: BilanDeClasse[];
  chevauchements: Array<{ classe: string; a: string; b: string; nombre: number; premier: string }>;
  /** Les dates que le geste touche, quand il en a (les colles, 0.03.3). */
  portee?: { du: string; au: string | null };
  /** La route dit elle-même s'il faut confirmer. */
  confirmer?: boolean;
}

const aConfirmer = (b: Bilan) => b.confirmer ?? (b.classes.some((c) => c.retirees > 0 || (c.preservees ?? 0) > 0) || b.chevauchements.length > 0);
const jjmm = (j: string) => `${j.slice(8, 10)}/${j.slice(5, 7)}`;
const avecApercu = (url: string) => `${url}${url.includes("?") ? "&" : "?"}apercu=1`;

export function useApercuDuTemps() {
  const [bilan, setBilan] = useState<Bilan | null>(null);
  const reponse = useRef<((oui: boolean) => void) | null>(null);

  /**
   * Envoie le geste, après l'aperçu et, s'il le faut, la confirmation. Rend
   * la réponse de la route, ou `null` si la personne renonce. Un refus de
   * l'aperçu (champ manquant…) se rend tel quel : le formulaire le lit.
   * `toujours` : une suppression se confirme, même quand rien ne se retire
   * (0.02.9).
   */
  const envoyer = useCallback(async (url: string, init: RequestInit, { toujours = false }: { toujours?: boolean } = {}): Promise<Response | null> => {
    const essai = await apiFetch(avecApercu(url), init);
    if (!essai.ok) return essai;
    const lu = ((await essai.json().catch(() => ({}))) as { apercu?: Bilan }).apercu;
    if (lu && (toujours || aConfirmer(lu))) {
      setBilan(lu);
      const oui = await new Promise<boolean>((r) => (reponse.current = r));
      setBilan(null);
      if (!oui) return null;
    }
    return apiFetch(url, init);
  }, []);

  const fenetre = bilan ? (
    <FenetreDuBilan
      bilan={bilan}
      onConfirme={() => reponse.current?.(true)}
      onRenonce={() => reponse.current?.(false)}
    />
  ) : null;

  return { envoyer, fenetre };
}

function FenetreDuBilan({ bilan, onConfirme, onRenonce }: { bilan: Bilan; onConfirme: () => void; onRenonce: () => void }) {
  const t = useTranslations("sis");
  const touchees = bilan.classes.filter((c) => c.posees || c.retirees || c.corrigees || c.preservees);
  return (
    <Superposition>
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
        <header className="flex items-center gap-2 border-b border-border px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-amber-500" />
          <h2 className="text-base font-semibold">{t("apercu_titre")}</h2>
          {bilan.portee && (
            <span className="ms-auto text-xs tabular-nums text-muted-foreground">
              {bilan.portee.au
                ? t("apercu_du_au", { du: jjmm(bilan.portee.du), au: jjmm(bilan.portee.au) })
                : t("apercu_a_partir_du", { du: jjmm(bilan.portee.du) })}
            </span>
          )}
        </header>
        <div className="space-y-3 px-4 py-3 text-sm">
          {touchees.length > 0 && (
            <table className="w-full tabular-nums">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="text-start font-normal">{t("champ_classe")}</th>
                  <th className="text-end font-normal">{t("apercu_posees")}</th>
                  <th className="text-end font-normal">{t("apercu_retirees")}</th>
                  <th className="text-end font-normal">{t("apercu_corrigees")}</th>
                  <th className="text-end font-normal" title={t("apercu_gardees_aide")}>{t("apercu_gardees")}</th>
                </tr>
              </thead>
              <tbody>
                {touchees.map((c) => (
                  <tr key={c.classe}>
                    <td>{c.classe}</td>
                    <td className="text-end">{c.posees || "—"}</td>
                    <td className={c.retirees ? "text-end font-semibold text-destructive" : "text-end"}>
                      {c.retirees || "—"}
                      {!!c.speciales && (
                        <span className="block text-xs font-normal text-muted-foreground" title={t("apercu_speciales_aide")}>
                          {t("apercu_dont_speciales", { n: c.speciales })}
                        </span>
                      )}
                    </td>
                    <td className="text-end">{c.corrigees || "—"}</td>
                    <td className="text-end" title={t("apercu_gardees_aide")}>{c.preservees || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {bilan.chevauchements.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-xs font-medium text-muted-foreground">{t("apercu_chevauchements")}</h3>
              <ul className="space-y-0.5">
                {bilan.chevauchements.map((c) => (
                  <li key={`${c.classe}${c.a}${c.b}`} className="text-xs">
                    <span className="font-medium">{c.classe}</span> · {c.a} / {c.b}{" "}
                    <span className="tabular-nums text-muted-foreground">
                      ({c.nombre}, {c.premier.slice(8, 10)}/{c.premier.slice(5, 7)})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onRenonce} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button type="button" onClick={onConfirme} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">
            {t("confirmer")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
