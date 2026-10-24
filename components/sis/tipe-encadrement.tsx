"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Loader2, Plus, Trash2, UserPlus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { Superposition } from "@/components/sis/superposition";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useConfirmDialog } from "@/hooks/use-confirm-dialog";

/**
 * **Encadrement** (chantier 0.90, lot 4) — la direction y dit la vérité de
 * l'encadrement TIPE : une carte par encadrant, ses élèves rangés par
 * classe. Cocher un élève lui donne son encadrant et sa matière ; le cocher
 * ailleurs le déplace.
 */
interface Eleve {
  eleveId: string;
  prenom: string;
  nom: string;
  classeId: string;
  encadrantId: string | null;
  matiereId: string | null;
  demande: { id: string; matiereId: string } | null;
}

interface Encadrant {
  personneId: string;
  prenom: string;
  nom: string;
  matiereId: string;
  parDefaut: string[];
  ajoute: boolean;
}

interface Etat {
  annee: string;
  classes: Array<{ id: string; nom: string }>;
  matieres: Array<{ id: string; nom: string }>;
  encadrants: Encadrant[];
  eleves: Eleve[];
  professeurs: Array<{ id: string; prenom: string; nom: string }>;
  peutEcrire: boolean;
}

const nomDe = (p: { prenom: string; nom: string }) => `${p.nom} ${p.prenom}`;
const cleDe = (e: Pick<Encadrant, "personneId" | "matiereId">) => `${e.personneId}|${e.matiereId}`;

export function TipeEncadrement() {
  const t = useTranslations("sis");
  const { dialogProps: confirmation, confirm: demander } = useConfirmDialog();
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [cocher, setCocher] = useState<Encadrant | null>(null);
  const [ajouter, setAjouter] = useState(false);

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

  const nomDeClasse = useMemo(() => new Map((etat?.classes ?? []).map((c) => [c.id, c.nom])), [etat]);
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

  const sans = etat.eleves.filter((e) => !e.encadrantId);
  const parClasse = (eleves: Eleve[]) =>
    etat.classes.map((c) => ({ classe: c, eleves: eleves.filter((e) => e.classeId === c.id) })).filter((g) => g.eleves.length);

  return (
    <div className="flex flex-col h-full min-h-0">
      <ConfirmDialog {...confirmation} />
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <h2 className="hidden sm:block text-base font-semibold">
          {t("ecran_tipe_encadrement")} <span className="text-xs font-normal tabular-nums text-muted-foreground">{etat.annee}</span>
        </h2>
        {etat.peutEcrire && etat.classes.length > 0 && (
          <button
            onClick={() => setAjouter(true)}
            title={t("tipe_ajouter_encadrant_aide")}
            className="ms-auto inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground"
          >
            <Plus className="w-4 h-4" />
            {t("ajouter")}
          </button>
        )}
      </div>
      {erreur && <p className="px-4 pt-2 text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {etat.classes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("tipe_vide")}</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {etat.encadrants.map((e) => {
              const siens = etat.eleves.filter((x) => x.encadrantId === e.personneId && x.matiereId === e.matiereId);
              return (
                <section key={cleDe(e)} className="rounded-md border border-border">
                  <header className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-3 py-2">
                    <span className="text-sm font-semibold">{nomDe(e)}</span>
                    <span className="text-xs text-muted-foreground">{nomDeMatiere.get(e.matiereId)}</span>
                    {e.parDefaut.length > 0 && (
                      <span className="text-xs text-muted-foreground" title={t("tipe_par_defaut")}>
                        · {e.parDefaut.map((c) => nomDeClasse.get(c)).filter(Boolean).join(", ")}
                      </span>
                    )}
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
                    {etat.peutEcrire && e.ajoute && e.parDefaut.length === 0 && (
                      <button
                        onClick={async () => {
                          const quoi = [nomDe(e), etat.matieres.find((m) => m.id === e.matiereId)?.nom].filter(Boolean).join(" · ");
                          if (await demander({ title: t("retirer"), message: quoi, confirmText: t("retirer"), variant: "destructive" }))
                            void geste({ geste: "retirer", personneId: e.personneId, matiereId: e.matiereId }, cleDe(e));
                        }}
                        disabled={enCours === cleDe(e)}
                        title={t("tipe_retirer_encadrant_aide")}
                        aria-label={t("tipe_retirer_encadrant_aide")}
                        className="rounded-md border border-border p-1 text-destructive hover:bg-muted disabled:opacity-60"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
                                {x.demande && (
                                  <span
                                    className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 text-xs text-amber-700 dark:text-amber-300"
                                    title={t("tipe_demande_aide")}
                                  >
                                    <ArrowLeftRight className="w-3 h-3" />
                                    {nomDeMatiere.get(x.demande.matiereId)}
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

      {ajouter && (
        <FenetreAjouter
          etat={etat}
          enCours={enCours === "ajouter"}
          onFerme={() => setAjouter(false)}
          onValide={async (personneId, matiereId) => {
            if (await geste({ geste: "ajouter", personneId, matiereId }, "ajouter")) setAjouter(false);
          }}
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
  const [classes, setClasses] = useState<Set<string>>(
    () => new Set([...encadrant.parDefaut, ...etat.eleves.filter((e) => siens.has(e.eleveId)).map((e) => e.classeId)])
  );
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
            {etat.classes.map((c) => (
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
          {etat.classes
            .filter((c) => classes.has(c.id))
            .map((c) => {
              const deLaClasse = visibles.filter((e) => e.classeId === c.id);
              if (!deLaClasse.length) return null;
              return (
                <fieldset key={c.id} className="space-y-0.5">
                  <legend className="text-xs font-medium text-muted-foreground">{c.nom}</legend>
                  {deLaClasse.map((e) => {
                    const ailleurs = e.encadrantId && !siens.has(e.eleveId) ? nomDEncadrant.get(e.encadrantId) : null;
                    return (
                      <label key={e.eleveId} className="flex items-center gap-2 py-0.5 text-sm">
                        <input type="checkbox" checked={coches.has(e.eleveId)} onChange={() => setCoches((s) => basculer(s, e.eleveId))} />
                        <span className="truncate">{nomDe(e)}</span>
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

/** **Ajouter un encadrant** : un professeur, une matière du TIPE. */
function FenetreAjouter({
  etat,
  enCours,
  onFerme,
  onValide,
}: {
  etat: Etat;
  enCours: boolean;
  onFerme: () => void;
  onValide: (personneId: string, matiereId: string) => void;
}) {
  const t = useTranslations("sis");
  const [personneId, setPersonneId] = useState("");
  const [matiereId, setMatiereId] = useState(etat.matieres[0]?.id ?? "");
  const deja = new Set(etat.encadrants.map(cleDe));
  return (
    <Superposition>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (personneId && matiereId) onValide(personneId, matiereId);
        }}
        className="w-full max-w-md rounded-lg border border-border bg-background shadow-lg"
      >
        <header className="border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("tipe_ajouter_encadrant_aide")}</h2>
        </header>
        <div className="space-y-3 px-4 py-4">
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_professeur")}</span>
            <select value={personneId} onChange={(e) => setPersonneId(e.target.value)} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm">
              <option value="">—</option>
              {etat.professeurs.map((p) => (
                <option key={p.id} value={p.id} disabled={deja.has(cleDe({ personneId: p.id, matiereId }))}>
                  {nomDe(p)}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">{t("champ_matiere")}</legend>
            <div className="flex gap-3">
              {etat.matieres.map((m) => (
                <label key={m.id} className="inline-flex items-center gap-1.5 text-sm">
                  <input type="radio" name="matiere" checked={matiereId === m.id} onChange={() => setMatiereId(m.id)} />
                  {m.nom}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours || !personneId || deja.has(cleDe({ personneId, matiereId }))}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("ajouter")}
          </button>
        </footer>
      </form>
    </Superposition>
  );
}
