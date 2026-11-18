"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ChoixDesClasses } from "@/components/sis/choix-des-releves";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";
import { TexteEnLigne } from "@/components/lms/texte-en-ligne";
import { Essai } from "@/components/formulaires/essai";
import { EditeurDeFormulaire, questionsEditables, type Reglages } from "@/components/formulaires/editeur-de-formulaire";
import type { Question } from "@/lib/formulaires/questions";
import type { Reserve } from "@/lib/formulaires/edition";
import type { PublicPossible } from "@/components/lms/types";
import { cn } from "@/lib/utils";
import { plusUneSemaine } from "@/lib/formulaires/semaine";
import { useAuthStore } from "@/stores/auth-store";
import { garderBrouillon, lireBrouillon, oublierBrouillon } from "@/lib/lms/brouillons";

/**
 * **Gérer un formulaire** (chantier 0.68) — l'écrire, le publier, le retirer,
 * en lire les résultats. Un nouveau formulaire naît en brouillon.
 */
export type OuDuFormulaire = { espace: "mur"; categorie: string } | { espace: "lms"; classeId: string; matiereId: string } | { espace: "lms"; cohorteId: string };

interface Lu {
  id: string;
  nature: "sondage" | "quiz";
  titre: string;
  description: string | null;
  prerequis: string | null;
  definition: { elements?: Question[] };
  anonyme: boolean;
  modifiable: boolean;
  correction: Reglages["correction"];
  ouvreLe: string | null;
  fermeLe: string | null;
  etat: string;
  public: { classes: string[]; cohortes: string[]; personnes: string[] };
}

const VIDE: Reglages = { titre: "", description: "", prerequis: "", anonyme: false, modifiable: true, correction: "a_la_fermeture", ouvreLe: "", fermeLe: "" };

export function Gestion({ id, ou, nature, onFait }: { id: string | null; ou: OuDuFormulaire; nature: "sondage" | "quiz"; onFait: (id: string | null) => void }) {
  const t = useTranslations("formulaires");
  const [vue, setVue] = useState<"edition" | "essai" | "resultats">("edition");
  const [lu, setLu] = useState<Lu | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [reserve, setReserve] = useState<Reserve>({});
  const [reglages, setReglages] = useState<Reglages>(VIDE);
  const [possible, setPossible] = useState<PublicPossible | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [professeurs, setProfesseurs] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [aRetirer, setARetirer] = useState(false);
  const auMur = ou.espace === "mur";

  /**
   * **Le brouillon de l'appareil** (18 nov. 2026) : un rechargement perdait
   * tout ce qui n'était pas enregistré. L'état en cours se garde à chaque
   * changement, se rétablit au retour, s'oublie une fois enregistré.
   */
  const compte = useAuthStore((st) => st.username) ?? "";
  const cleDuBrouillon = `formulaire:${id ?? `nouveau:${JSON.stringify(ou)}`}`;
  const [pret, setPret] = useState(!id);
  useEffect(() => {
    if (!pret) return;
    const lu = lireBrouillon(compte, cleDuBrouillon);
    if (!lu) return;
    try {
      const b = JSON.parse(lu) as { questions: Question[]; reglages: Reglages; classes: string[]; professeurs: boolean; reserve?: Reserve };
      setQuestions(b.questions);
      setReserve(b.reserve ?? {});
      setReglages({ ...VIDE, ...b.reglages });
      setClasses(b.classes);
      setProfesseurs(b.professeurs);
    } catch {
      oublierBrouillon(compte, cleDuBrouillon);
    }
    // Une fois, quand la version enregistrée est lue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret]);
  const [touche, setTouche] = useState(false);
  useEffect(() => {
    if (pret && touche) garderBrouillon(compte, cleDuBrouillon, JSON.stringify({ questions, reglages, classes, professeurs, reserve }));
  }, [pret, touche, compte, cleDuBrouillon, questions, reglages, classes, professeurs, reserve]);

  useEffect(() => {
    if (!id) return;
    void apiFetch(`/api/formulaires/${id}`, { headers: getActiveAccountSlotHeaders() }).then(async (r) => {
      if (!r.ok) return setErreur("introuvable");
      const f = ((await r.json()) as { formulaire: Lu }).formulaire;
      setLu(f);
      setQuestions(questionsEditables(f.definition));
      setReglages({ titre: f.titre, description: f.description ?? "", prerequis: f.prerequis ?? "", anonyme: f.anonyme, modifiable: f.modifiable, correction: f.correction, ouvreLe: f.ouvreLe ?? "", fermeLe: f.fermeLe ?? "" });
      setClasses(f.public.classes);
      setProfesseurs(f.public.personnes.length > 0);
      setPret(true);
    });
  }, [id]);

  useEffect(() => {
    if (!auMur) return;
    void apiFetch("/api/lms/mur/public", { headers: getActiveAccountSlotHeaders() }).then(async (r) => r.ok && setPossible((await r.json()) as PublicPossible));
  }, [auMur]);

  const corps = () => ({
    ...reglages,
    ouvreLe: reglages.ouvreLe || null,
    fermeLe: reglages.fermeLe || null,
    nature,
    definition: { elements: questions },
    // Le public des annonces : une classe compte quand tous ses élèves sont cochés avec elle.
    ...(auMur
      ? {
          classeIds: classes,
          eleves: (possible?.eleves ?? []).filter((e) => e.classeIds.some((c) => classes.includes(c))).map((e) => e.id),
          professeurs: professeurs ? (possible?.professeurs ?? []).map((p) => p.id) : [],
        }
      : {}),
    ...ou,
  });

  const enregistrer = async (): Promise<string | null> => {
    setEnCours(true);
    setErreur(null);
    try {
      const r = await apiFetch(id ? `/api/formulaires/${id}` : "/api/formulaires", {
        method: id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps()),
      });
      const c = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok) {
        setErreur(c.error ?? "indisponible");
        return null;
      }
      oublierBrouillon(compte, cleDuBrouillon);
      return id ?? c.id ?? null;
    } finally {
      setEnCours(false);
    }
  };

  /**
   * **Dupliquer** (Sadik, 17 nov. 2026 : « un même formulaire doit être
   * publié chaque semaine ») : la copie naît en brouillon, même public, mêmes
   * questions, ouverture et fermeture une semaine plus tard ; elle s'ouvre
   * pour qu'on y corrige les jours.
   */
  const dupliquer = async () => {
    setEnCours(true);
    setErreur(null);
    try {
      const c = corps();
      const r = await apiFetch("/api/formulaires", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ ...c, ouvreLe: plusUneSemaine(c.ouvreLe), fermeLe: plusUneSemaine(c.fermeLe) }),
      });
      const x = (await r.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!r.ok || !x.id) return setErreur(x.error ?? "indisponible");
      onFait(x.id);
    } finally {
      setEnCours(false);
    }
  };

  const geste = async (action: "publier" | "retirer") => {
    const ecrit = action === "publier" ? await enregistrer() : id;
    if (!ecrit) return;
    const r = await apiFetch(`/api/formulaires/${ecrit}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
      body: JSON.stringify({ action }),
    });
    if (!r.ok) return setErreur("indisponible");
    onFait(action === "retirer" ? null : ecrit);
  };

  if (id && !lu && !erreur) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  const publie = lu && lu.etat !== "brouillon";

  return (
    <div className="space-y-4">
      {(id || questions.length > 0) && (
        <div role="tablist" className="flex gap-1 border-b border-border">
          {(["edition", "essai", ...(id ? (["resultats"] as const) : [])] as const).map((v) => (
            <button key={v} type="button" role="tab" aria-selected={vue === v} onClick={() => setVue(v)} className={cn("-mb-px border-b-2 px-3 pb-2 text-sm", vue === v ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground")}>
              {t(`vue_${v}`)}
            </button>
          ))}
        </div>
      )}
      {vue === "resultats" && id ? (
        <Resultats id={id} />
      ) : vue === "essai" ? (
        <Essai nature={nature} questions={questions} reglages={reglages} />
      ) : (
        <>
          {auMur && possible && (
            <section className="space-y-1.5">
              <span className="block text-xs text-muted-foreground">{t("public")}</span>
              <ChoixDesClasses classes={possible.classes} cochees={classes} onCocher={(x) => { setTouche(true); setClasses(x); }} />
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={professeurs} onChange={(e) => { setTouche(true); setProfesseurs(e.target.checked); }} />
                {t("public_professeurs")}
              </label>
            </section>
          )}
          <EditeurDeFormulaire quiz={nature === "quiz"} questions={questions} onQuestions={(x) => { setTouche(true); setQuestions(x); }} reglages={reglages} onReglages={(x) => { setTouche(true); setReglages(x); }} reserve={reserve} onReserve={setReserve} />
          {erreur && <p role="alert" className="text-sm text-destructive">{t.has(`erreur_${erreur}`) ? t(`erreur_${erreur}`) : t("erreur_indisponible")}</p>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {publie && (
              <button type="button" onClick={() => setARetirer(true)} className="rounded-md border border-destructive/40 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10">
                {t("retirer")}
              </button>
            )}
            {id && (
              <button type="button" disabled={enCours} onClick={() => void dupliquer()} title={t("dupliquer_aide")} className="me-auto rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
                {t("dupliquer")}
              </button>
            )}
            <button type="button" disabled={enCours} onClick={() => void enregistrer().then((x) => x && onFait(x))} className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50">
              {t("enregistrer")}
            </button>
            {!publie && (
              <button type="button" disabled={enCours || !questions.length || !reglages.titre.trim()} onClick={() => void geste("publier")} className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                {t("publier")}
              </button>
            )}
          </div>
        </>
      )}
      <ConfirmDialog isOpen={aRetirer} onClose={() => setARetirer(false)} onConfirm={() => { setARetirer(false); void geste("retirer"); }} title={t("retirer")} message={t("retirer_message")} confirmText={t("retirer")} variant="destructive" />
    </div>
  );
}

interface LesResultats {
  nature: "sondage" | "quiz";
  anonyme: boolean;
  attendus: number;
  repondu: number;
  copies: Array<{ personneId: string | null; nom: string | null; donnees: Record<string, unknown>; note: number | null }>;
  questions: Array<{ name: string; titre: string; type: string; reponses: number; choix?: Record<string, number>; reussite?: number | null }>;
}

/** **Les résultats** : la participation, chaque question, les copies ; l'export. */
export function Resultats({ id }: { id: string }) {
  const t = useTranslations("formulaires");
  const [r, setR] = useState<LesResultats | null | "erreur">(null);
  const charger = useCallback(async () => {
    const x = await apiFetch(`/api/formulaires/${id}/resultats`, { headers: getActiveAccountSlotHeaders() }).catch(() => null);
    setR(x?.ok ? ((await x.json()) as LesResultats) : "erreur");
  }, [id]);
  useEffect(() => {
    void charger();
  }, [charger]);
  const obtenir = async (): Promise<ObtenuDExport> => {
    const x = await apiFetch(`/api/formulaires/${id}/resultats?format=xlsx`, { headers: getActiveAccountSlotHeaders() });
    if (!x.ok) return x.status === 404 ? "rien" : "echec";
    return { blob: await x.blob(), nom: /filename="([^"]+)"/.exec(x.headers.get("Content-Disposition") ?? "")?.[1] ?? "formulaire.xlsx" };
  };
  const total = useMemo(() => (r && r !== "erreur" ? r.copies.length : 0), [r]);
  if (r === null) return <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-muted-foreground" />;
  if (r === "erreur") return <p role="alert" className="text-sm text-destructive">{t("erreur_indisponible")}</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm tabular-nums">{t("participation", { repondu: r.repondu, attendus: r.attendus })}</span>
        <div className="ms-auto">
          <MenuDExport obtenir={obtenir} desactive={!total} />
        </div>
      </div>
      <ol className="space-y-2">
        {r.questions.map((q, i) => (
          <li key={q.name} className="rounded-md border border-border p-3">
            <div className="flex items-start gap-2">
              <span className="text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
              <TexteEnLigne texte={q.titre} className="min-w-0 flex-1 max-w-[72ch] text-sm" />
              {q.reussite !== undefined && q.reussite !== null && <span className="flex-none text-sm font-semibold tabular-nums">{q.reussite} %</span>}
            </div>
            {q.choix && (
              <ul className="mt-2 space-y-1 ps-5">
                {Object.entries(q.choix)
                  .sort((a, b) => b[1] - a[1])
                  .map(([c, n]) => (
                    <li key={c} className="flex items-center gap-2 text-sm">
                      <span className="w-24 flex-none truncate sm:w-40" title={c}>
                        <TexteEnLigne texte={c === "true" ? t("vrai") : c === "false" ? t("faux") : c} />
                      </span>
                      <span className="h-2 rounded bg-primary/60" style={{ width: `${Math.max(4, (n / Math.max(1, q.reponses)) * 60)}%` }} />
                      <span className="tabular-nums text-xs text-muted-foreground">{n}</span>
                    </li>
                  ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      {!r.anonyme && r.copies.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                <th className="px-3 py-2 text-start font-medium">{t("repondant")}</th>
                {r.nature === "quiz" && <th className="px-3 py-2 text-end font-medium">{t("note_sur_20")}</th>}
              </tr>
            </thead>
            <tbody>
              {r.copies.map((c, i) => (
                <tr key={c.personneId ?? i} className="border-b border-border last:border-0">
                  <td className="px-3 py-1.5">{c.nom}</td>
                  {r.nature === "quiz" && <td className="px-3 py-1.5 text-end font-semibold tabular-nums">{c.note ?? "—"}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
