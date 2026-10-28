"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Loader2, UserPlus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Encadrement** (chantier 0.90, lot 4 ; 0.90.2) — la direction y voit
 * l'encadrement TIPE et le corrige : une carte par professeur de Maths et de
 * Physique de chaque niveau, ses élèves rangés par classe, les demandes qui
 * lui sont faites. Cocher un élève lui donne son encadrant et sa matière ;
 * le cocher ailleurs le déplace.
 */
interface Eleve {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  encadrantId: string | null;
  matiereId: string | null;
  demande: { id: string; encadrantId: string | null; matiereId: string } | null;
}

interface Encadrant {
  personneId: string;
  prenom: string;
  nom: string;
  matiereId: string;
  niveaux: string[];
}

interface Etat {
  annee: string;
  classes: Array<{ id: string; nom: string; niveau: string }>;
  matieres: Array<{ id: string; nom: string }>;
  encadrants: Encadrant[];
  eleves: Eleve[];
  peutEcrire: boolean;
}

const nomDe = (p: { prenom: string; nom: string }) => `${p.nom} ${p.prenom}`;
const cleDe = (e: Pick<Encadrant, "personneId" | "matiereId">) => `${e.personneId}|${e.matiereId}`;

export function TipeEncadrement() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [cocher, setCocher] = useState<Encadrant | null>(null);
  const [niveau, setNiveau] = useEtatDeLEcran("niveau");

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch("/api/sis/tipe/encadrement", { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) {
        setErreur(r.status === 404 ? "sans_acces" : "indisponible");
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

  const geste = useCallback(
    async (corps: Record<string, unknown>, cle: string) => {
      setEnCours(cle);
      setErreur(null);
      try {
        const r = await apiFetch("/api/sis/tipe/encadrement", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
          body: JSON.stringify(corps),
        });
        if (!r.ok) {
          const c = (await r.json().catch(() => ({}))) as { error?: string };
          setErreur(c.error ?? "indisponible");
          return false;
        }
        await charger();
        return true;
      } catch {
        setErreur("indisponible");
        return false;
      } finally {
        setEnCours(null);
      }
    },
    [charger]
  );

  const niveauDe = useMemo(() => new Map((etat?.classes ?? []).map((c) => [c.id, c.niveau])), [etat]);
  const nomDEncadrant = useMemo(() => new Map((etat?.encadrants ?? []).map((e) => [e.personneId, nomDe(e)])), [etat]);
  const nomDeMatiere = useMemo(() => new Map((etat?.matieres ?? []).map((m) => [m.id, m.nom])), [etat]);

  if (erreur === "sans_acces") return <p className="px-4 pt-4 text-sm text-muted-foreground">{t("tipe_vide")}</p>;
  if (!etat)
    return erreur ? (
      <p className="px-4 pt-4 text-sm text-muted-foreground">{t("indisponible")}</p>
    ) : (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );

  const niveaux = [...new Set(etat.classes.map((c) => c.niveau))];
  const eleves = etat.eleves.filter((e) => !niveau || niveauDe.get(e.classeId) === niveau);
  const encadrants = etat.encadrants.filter(
    (e) => !niveau || e.niveaux.includes(niveau) || eleves.some((x) => x.encadrantId === e.personneId && x.matiereId === e.matiereId)
  );
  const sans = eleves.filter((e) => !e.encadrantId);
  const parClasse = (liste: Eleve[]) =>
    etat.classes.map((c) => ({ classe: c, eleves: liste.filter((e) => e.classeId === c.id) })).filter((g) => g.eleves.length);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="hidden sm:block text-base font-semibold">
          {t("ecran_tipe_encadrement")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{etat.annee}</span>
        </h2>
        {niveaux.length > 1 && (
          <select
            value={niveau}
            onChange={(e) => setNiveau(e.target.value)}
            className="ms-auto rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          >
            <option value="">{t("filtre_tous_niveaux")}</option>
            {niveaux.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        )}
      </div>
      {erreur && <p className="px-4 pt-2 text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {etat.classes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("tipe_vide")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {encadrants.map((e) => {
              const siens = eleves.filter((x) => x.encadrantId === e.personneId && x.matiereId === e.matiereId);
              const demandeurs = eleves.filter((x) => x.demande?.encadrantId === e.personneId && x.demande.matiereId === e.matiereId);
              return (
                <section key={cleDe(e)} className="rounded-md border border-border">
                  <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-3 py-2">
                    <span className="text-sm font-semibold">{nomDe(e)}</span>
                    <span className="text-xs text-muted-foreground">{nomDeMatiere.get(e.matiereId)}</span>
                    {e.niveaux.length > 0 && <span className="text-xs text-muted-foreground">· {e.niveaux.join(", ")}</span>}
                    <span className="ms-auto text-xs tabular-nums text-muted-foreground">{siens.length}</span>
                    {etat.peutEcrire && (
                      <button
                        onClick={() => setCocher(e)}
                        title={t("tipe_cocher_aide")}
                        aria-label={t("tipe_cocher_aide")}
                        className="rounded-md border border-border p-1 hover:bg-muted"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </header>
                  {siens.length > 0 && (
                    <div className="space-y-2 px-3 py-2">
                      {parClasse(siens).map(({ classe, eleves }) => (
                        <div key={classe.id}>
                          <div className="text-xs font-medium text-muted-foreground">{classe.nom}</div>
                          <ul>
                            {eleves.map((x) => (
                              <li key={x.eleveId} className="flex items-center gap-2 py-0.5 text-sm">
                                <span className="truncate">{nomDe(x)}</span>
                                {x.demande?.encadrantId && (
                                  <span
                                    className="inline-flex min-w-0 items-center gap-1 rounded bg-amber-500/15 px-1.5 text-xs text-amber-700 dark:text-amber-300"
                                    title={t("tipe_demande_aide")}
                                  >
                                    <ArrowLeftRight className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{nomDEncadrant.get(x.demande.encadrantId)}</span>
                                  </span>
                                )}
                                {etat.peutEcrire && (
                                  <button
                                    onClick={() => geste({ geste: "decocher", eleveIds: [x.eleveId] }, x.eleveId)}
                                    disabled={enCours === x.eleveId}
                                    title={t("tipe_decocher")}
                                    aria-label={t("tipe_decocher")}
                                    className="ms-auto rounded p-0.5 text-muted-foreground hover:bg-muted disabled:opacity-60"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}
                  {demandeurs.length > 0 && (
                    <ul className="border-t border-border px-3 py-2">
                      {demandeurs.map((x) => (
                        <li key={x.eleveId} className="flex items-center gap-2 py-0.5 text-sm text-amber-700 dark:text-amber-300" title={t("tipe_demande_aide")}>
                          <ArrowLeftRight className="w-3 h-3 shrink-0" />
                          <span className="truncate">{nomDe(x)}</span>
                          <span className="ms-auto text-xs text-muted-foreground">{etat.classes.find((c) => c.id === x.classeId)?.nom}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}

            <section className="rounded-md border border-dashed border-border">
              <header className="flex items-center gap-2 border-b border-border px-3 py-2">
                <span className="text-sm font-semibold">{t("tipe_sans_encadrant")}</span>
                <span className="ms-auto text-xs tabular-nums text-muted-foreground">{sans.length}</span>
              </header>
              <div className="space-y-1 px-3 py-2">
                {parClasse(sans).map(({ classe, eleves }) => (
                  <details key={classe.id}>
                    <summary className="flex cursor-pointer items-center gap-2 text-sm">
                      <span className="font-medium">{classe.nom}</span>
                      <span className="ms-auto text-xs tabular-nums text-muted-foreground">{eleves.length}</span>
                    </summary>
                    <ul className="ps-3 text-sm">
                      {eleves.map((x) => (
                        <li key={x.eleveId} className="py-0.5">
                          {nomDe(x)}
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>

      {cocher && (
        <FenetreCocher
          etat={etat}
          encadrant={cocher}
          onFerme={() => setCocher(null)}
          onValide={async (ajoutes, retires) => {
            const ok =
              (!ajoutes.length ||
                (await geste({ geste: "encadrer", personneId: cocher.personneId, matiereId: cocher.matiereId, eleveIds: ajoutes }, "cocher"))) &&
              (!retires.length || (await geste({ geste: "decocher", eleveIds: retires }, "cocher")));
            if (ok) setCocher(null);
          }}
          enCours={enCours === "cocher"}
        />
      )}

    </div>
  );
}

/**
 * **Cocher les élèves d'un encadrant** : des classes, puis leurs élèves. Un
 * élève encadré ailleurs porte le nom de son encadrant ; le cocher le déplace.
 */
function FenetreCocher({
  etat,
  encadrant,
  enCours,
  onFerme,
  onValide,
}: {
  etat: Etat;
  encadrant: Encadrant;
  enCours: boolean;
  onFerme: () => void;
  onValide: (ajoutes: string[], retires: string[]) => void;
}) {
  const t = useTranslations("sis");
  const siens = useMemo(
    () => new Set(etat.eleves.filter((e) => e.encadrantId === encadrant.personneId && e.matiereId === encadrant.matiereId).map((e) => e.eleveId)),
    [etat, encadrant]
  );
  // Les classes de ses niveaux : il n'encadre pas ailleurs.
  const lesClasses = etat.classes.filter((c) => encadrant.niveaux.includes(c.niveau));
  const [classes, setClasses] = useState<Set<string>>(() => {
    const ou = etat.eleves.filter((e) => siens.has(e.eleveId) || e.demande?.encadrantId === encadrant.personneId).map((e) => e.classeId);
    return new Set(ou.length ? ou : lesClasses.map((c) => c.id));
  });
  const [coches, setCoches] = useState<Set<string>>(() => new Set(siens));
  const [filtre, setFiltre] = useState("");
  const nomDEncadrant = useMemo(
    () => new Map(etat.encadrants.map((e) => [e.personneId, nomDe(e)])),
    [etat]
  );
  const visibles = etat.eleves.filter(
    (e) => classes.has(e.classeId) && (!filtre || nomDe(e).toLowerCase().includes(filtre.toLowerCase()))
  );
  const basculer = <T,>(ensemble: Set<T>, v: T) => {
    const s = new Set(ensemble);
    if (s.has(v)) s.delete(v);
    else s.add(v);
    return s;
  };

  return (
    <Superposition>
      <div className="flex max-h-full w-full max-w-2xl flex-col rounded-lg border border-border bg-background shadow-lg">
        <header className="flex items-center border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">
            {nomDe(encadrant)}{" "}
            <span className="text-sm font-normal text-muted-foreground">{etat.matieres.find((m) => m.id === encadrant.matiereId)?.nom}</span>
          </h2>
          <button onClick={onFerme} className="ms-auto rounded p-1 hover:bg-muted" aria-label={t("fermer")}>
            <X className="w-4 h-4" />
          </button>
        </header>
        <div className="space-y-3 overflow-y-auto px-4 py-3">
          <div className="flex flex-wrap gap-1.5">
            {lesClasses.map((c) => (
              <button
                key={c.id}
                onClick={() => setClasses((s) => basculer(s, c.id))}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs",
                  classes.has(c.id) ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                {c.nom}
              </button>
            ))}
          </div>
          <input
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            placeholder={t("filtrer")}
            className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm"
          />
          {lesClasses
            .filter((c) => classes.has(c.id))
            .map((c) => {
              const deLaClasse = visibles.filter((e) => e.classeId === c.id);
              if (!deLaClasse.length) return null;
              return (
                <fieldset key={c.id} className="space-y-0.5">
                  <legend className="text-xs font-medium text-muted-foreground">{c.nom}</legend>
                  {deLaClasse.map((e) => {
                    const ailleurs = e.encadrantId && !siens.has(e.eleveId) ? nomDEncadrant.get(e.encadrantId) : null;
                    const demande = e.demande?.encadrantId === encadrant.personneId;
                    return (
                      <label key={e.eleveId} className="flex items-center gap-2 py-0.5 text-sm">
                        <input type="checkbox" checked={coches.has(e.eleveId)} onChange={() => setCoches((s) => basculer(s, e.eleveId))} />
                        <span className="truncate">{nomDe(e)}</span>
                        {demande && (
                          <span title={t("tipe_demande_aide")} className="text-amber-700 dark:text-amber-300">
                            <ArrowLeftRight className="w-3 h-3" />
                          </span>
                        )}
                        {ailleurs && <span className="ms-auto truncate text-xs text-muted-foreground">{ailleurs}</span>}
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            disabled={enCours}
            onClick={() =>
              onValide(
                [...coches].filter((id) => !siens.has(id)),
                [...siens].filter((id) => !coches.has(id))
              )
            }
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </footer>
      </div>
    </Superposition>
  );
}
