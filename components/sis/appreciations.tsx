"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { LONGUEUR_MAXIMALE } from "@/lib/sis/appreciation";
import { cn } from "@/lib/utils";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";
import { useSisStore } from "@/stores/sis-store";
import { peutExporterLesNotes } from "@/lib/sis/export-des-notes";
import { MenuDExport, type ObtenuDExport } from "@/components/sis/menu-d-export";

/**
 * **Les appréciations — la plume du professeur** (règle 24).
 *
 * Exact pendant de la règle 1 : il perd la plume sur les notes, il la garde
 * sur le commentaire. Les deux s'écrivent **dans la même position** — un
 * champ modifiable posé à côté de chiffres qui ne le sont pas.
 *
 * **Deux formes, parce que deux objets.** Celle du trimestre se fonde sur
 * tout un historique : une **carte** par élève, portant ses DS, sa moyenne et
 * son rang. Celle du devoir ne regarde qu'une copie : une **grille**, où l'on
 * descend d'un nom au suivant sans quitter le clavier.
 */
interface Devoir {
  id: string;
  libelle: string;
  jour: string;
  trimestre: number | null;
  classe?: string;
  matiere?: string;
}

interface EleveDeCarte {
  personneId: string;
  eleve: string;
  notes: Record<string, number | null>;
  absents: string[];
  parTrimestre: Record<string, { moyenne: number | null; devoirs: number; rang: number | null }>;
  textes: Record<string, string>;
}

interface Carte {
  classeId: string;
  classe: string;
  matiereId: string;
  matiere: string;
  trimestres: number[];
  peutEcrire: boolean;
  devoirs: Devoir[];
  eleves: EleveDeCarte[];
}

interface LigneDeDevoir {
  personneId: string;
  eleve: string;
  classe: string | null;
  classeId: string;
  absent: boolean;
  valeur: string | null;
  sur20: number | null;
  rang: number | null;
  texte: string;
  peutEcrire: boolean;
}

interface Etat {
  annee: string;
  forme: "trimestre" | "devoir";
  trimestres?: number[];
  cartes?: Carte[];
  devoirs?: Devoir[];
  devoir?: Devoir;
  lignes?: LigneDeDevoir[];
}

export function Appreciations() {
  const t = useTranslations("sis");
  const [etat, setEtat] = useState<Etat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [classe, setClasse] = useEtatDeLEcran("classe");
  const [matiere, setMatiere] = useEtatDeLEcran("matiere");
  const [trimestre, setTrimestre] = useEtatDeLEcran("trimestre", "1");
  /** L'épreuve qu'on commente — vide : on commente le trimestre. */
  const [devoir, setDevoir] = useEtatDeLEcran("devoir");
  /** Le catalogue des épreuves, conservé quand on bascule en grille. */
  const [catalogue, setCatalogue] = useState<Devoir[]>([]);
  const exporte = useSisStore((s) => peutExporterLesNotes(s.session?.ecrans));

  /** **Le fichier exporté** : ce que l'écran montre, filtres compris ; son nom vient de la route. */
  const obtenir = async (): Promise<ObtenuDExport> => {
    const q = new URLSearchParams(devoir ? { devoir } : { trimestre });
    if (!devoir && classe) q.set("classe", classe);
    if (!devoir && matiere) q.set("matiere", matiere);
    const r = await apiFetch(`/api/sis/appreciations/export?${q}`, { headers: getActiveAccountSlotHeaders() });
    if (!r.ok) return r.status === 404 ? "rien" : "echec";
    const nom = /filename="([^"]+)"/.exec(r.headers.get("Content-Disposition") ?? "")?.[1] ?? "appreciations.xlsx";
    return { blob: await r.blob(), nom };
  };

  const charger = useCallback(async () => {
    setErreur(null);

    try {
      const r = await apiFetch(`/api/sis/appreciations${devoir ? `?devoir=${devoir}` : ""}`, {
        headers: getActiveAccountSlotHeaders(),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(r.status === 404 ? "sans_acces" : (c.error ?? "indisponible"));
        return;
      }

      const frais = (await r.json()) as Etat;
      setEtat(frais);
      if (frais.devoirs) setCatalogue(frais.devoirs);
    } catch {
      setErreur("indisponible");
    }
  }, [devoir]);

  useEffect(() => {
    charger();
  }, [charger]);

  const poser = useCallback(
    async (corps: Record<string, unknown>) => {
      const r = await apiFetch("/api/sis/appreciations", {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify(corps),
      });

      if (!r.ok) {
        const c = (await r.json().catch(() => ({}))) as { error?: string };
        setErreur(c.error ?? "indisponible");
        return false;
      }

      setErreur(null);
      return true;
    },
    []
  );

  const montrees = useMemo(
    () =>
      (etat?.cartes ?? []).filter(
        (c) => (!classe || c.classe === classe) && (!matiere || c.matiereId === matiere)
      ),
    [etat, classe, matiere]
  );

  if (erreur && !etat) {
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

  const lesClasses = [...new Set((etat.cartes ?? []).map((c) => c.classe))].sort();
  const lesMatieres = [
    ...new Map((etat.cartes ?? []).map((c) => [c.matiereId, c.matiere])).entries(),
  ].sort((a, b) => a[1].localeCompare(b[1]));

  const filtre = "rounded-md border border-border bg-background px-2 py-1 text-xs";

  /** Les épreuves qu'on peut commenter, réduites au filtre courant. */
  const epreuves = catalogue.filter(
    (d) =>
      (!classe || d.classe === classe) &&
      (!matiere || lesMatieres.find(([id]) => id === matiere)?.[1] === d.matiere) &&
      (!trimestre || String(d.trimestre) === trimestre)
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <span className="text-base font-semibold">{t("ecran_appreciations")}</span>
        <span className="text-xs text-muted-foreground tabular-nums">{etat.annee}</span>

        <div className="flex flex-wrap items-center gap-2 sm:ms-auto">
          <select value={classe} onChange={(e) => setClasse(e.target.value)} className={filtre}>
            <option value="">{t("filtre_toutes_classes")}</option>
            {lesClasses.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select value={matiere} onChange={(e) => setMatiere(e.target.value)} className={filtre}>
            <option value="">{t("filtre_toutes_matieres")}</option>
            {lesMatieres.map(([id, nom]) => (
              <option key={id} value={id}>
                {nom}
              </option>
            ))}
          </select>

          <select value={trimestre} onChange={(e) => setTrimestre(e.target.value)} className={filtre}>
            {(etat.trimestres ?? [1, 2, 3]).map((r) => (
              <option key={r} value={String(r)}>
                {t("devoirs_trimestre", { rang: r })}
              </option>
            ))}
          </select>

          {/* **Ce qu'on commente** : le trimestre, ou une épreuve. Le même
              écran sert les deux, parce que c'est le même geste — un champ
              posé à côté de chiffres qu'on ne touche pas. */}
          <select value={devoir} onChange={(e) => setDevoir(e.target.value)} className={filtre}>
            <option value="">{t("appreciations_sur_le_trimestre")}</option>
            {epreuves.map((d) => (
              <option key={d.id} value={d.id}>
                {`${d.jour.slice(5)} ${d.matiere ?? ""} ${d.classe ?? ""}`.trim()}
              </option>
            ))}
          </select>

          {exporte && (
            <MenuDExport
              obtenir={obtenir}
              desactive={etat.forme === "devoir" ? !(etat.lignes ?? []).length : !montrees.length}
            />
          )}
        </div>
      </div>

      {erreur && (
        <p role="alert" className="mx-4 mt-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs">
          {t(`erreur_${erreur}`)}
        </p>
      )}

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4 space-y-4">
        {etat.forme === "devoir" ? (
          <GrilleDuDevoir
            devoir={etat.devoir!}
            lignes={etat.lignes ?? []}
            onPose={async (personneId, texte) => {
              if (await poser({ personneId, devoirId: etat.devoir!.id, texte })) charger();
            }}
          />
        ) : montrees.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {(etat.cartes ?? []).length === 0 ? t("appreciations_aucune") : t("filtre_sans_reponse")}
          </p>
        ) : (
          montrees.map((c) => (
            <CartesDeMatiere
              key={`${c.classeId}-${c.matiereId}`}
              carte={c}
              trimestre={Number(trimestre)}
              onPose={async (personneId, texte) => {
                if (
                  await poser({
                    personneId,
                    trimestre: Number(trimestre),
                    matiereId: c.matiereId,
                    texte,
                  })
                )
                  charger();
              }}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * **Une carte par élève** : l'historique de ses DS du trimestre, sa moyenne,
 * son rang, puis le champ. Ce qui fonde l'appréciation est sous les yeux de
 * qui l'écrit — c'est tout l'objet de la carte.
 */
function CartesDeMatiere({
  carte,
  trimestre,
  onPose,
}: {
  carte: Carte;
  trimestre: number;
  onPose: (personneId: string, texte: string) => Promise<void>;
}) {
  const t = useTranslations("sis");
  const duTrimestre = carte.devoirs.filter((d) => d.trimestre === trimestre);

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{carte.classe}</h3>
        <span className="text-sm text-muted-foreground">{carte.matiere}</span>
        {!carte.peutEcrire && (
          <span className="text-xs text-muted-foreground" title={t("appreciations_lecture_aide")}>
            {t("appreciations_lecture")}
          </span>
        )}
      </div>

      {duTrimestre.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("appreciations_sans_devoir")}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {carte.eleves.map((e) => {
            const bilan = e.parTrimestre[String(trimestre)];

            return (
              <li key={e.personneId} className="rounded-md border border-border p-3 space-y-2">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-medium">{e.eleve}</span>

                  {/* Les chiffres ne se touchent pas — c'est la position de
                      la règle 24. */}
                  <span className="ms-auto text-sm tabular-nums" title={t("moyennes_colonne_aide")}>
                    {bilan?.moyenne ?? "—"}
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground" title={t("feuille_rang_aide")}>
                    {bilan?.rang ? `#${bilan.rang}` : ""}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1 text-xs tabular-nums text-muted-foreground">
                  {duTrimestre.map((d) => (
                    <span
                      key={d.id}
                      title={`${d.libelle} — ${d.jour}`}
                      className={cn(
                        "rounded border border-border px-1.5 py-0.5",
                        e.absents.includes(d.id) && "text-destructive"
                      )}
                    >
                      {e.absents.includes(d.id) ? t("absent") : (e.notes[d.id] ?? "—")}
                    </span>
                  ))}
                </div>

                <Champ
                  valeur={e.textes[String(trimestre)] ?? ""}
                  peutEcrire={carte.peutEcrire}
                  onPose={(texte) => onPose(e.personneId, texte)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/**
 * **La grille d'un devoir** : nom, note, rang, et le champ. On descend d'un
 * élève au suivant sans quitter le clavier — une carte par copie ferait
 * dérouler trente fois ce qui tient en une ligne.
 */
function GrilleDuDevoir({
  devoir,
  lignes,
  onPose,
}: {
  devoir: Devoir;
  lignes: LigneDeDevoir[];
  onPose: (personneId: string, texte: string) => Promise<void>;
}) {
  const t = useTranslations("sis");

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="text-sm font-semibold">{devoir.libelle}</h3>
        <span className="text-sm text-muted-foreground tabular-nums">{devoir.jour}</span>
        <span className="text-sm text-muted-foreground">{devoir.matiere}</span>
      </div>

      {lignes.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("appreciations_sans_copie")}</p>
      ) : (
        <ul className="space-y-1">
          {lignes.map((l, i) => (
            <li
              key={l.personneId}
              className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md px-1 py-1.5",
                i > 0 && lignes[i - 1].classe !== l.classe && "border-t border-border"
              )}
            >
              {/* La classe prend sa propre ligne sur un téléphone. */}
              {(i === 0 || lignes[i - 1].classe !== l.classe) && (
                <span className="w-full sm:hidden text-xs font-medium text-muted-foreground">
                  {l.classe}
                </span>
              )}
              <span className="hidden sm:block w-14 shrink-0 text-xs text-muted-foreground">
                {i === 0 || lignes[i - 1].classe !== l.classe ? l.classe : ""}
              </span>

              <span className="min-w-32 flex-1">{l.eleve}</span>

              <span className="w-12 text-xs tabular-nums text-end" title={t("feuille_sur20_aide")}>
                {l.absent ? t("absent") : (l.sur20 ?? "—")}
              </span>
              <span className="w-8 text-xs tabular-nums text-muted-foreground" title={t("feuille_rang_aide")}>
                {l.rang ?? ""}
              </span>

              <span className="w-full sm:w-auto sm:flex-[2]">
                <Champ
                  valeur={l.texte}
                  peutEcrire={l.peutEcrire}
                  onPose={(texte) => onPose(l.personneId, texte)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * **Le champ, et le seul geste qu'il demande.**
 *
 * Il part **à la sortie** : on ne valide pas une phrase qu'on vient de
 * taper, et un enregistrement à chaque frappe écrirait trente fois ce qui
 * s'écrit une.
 */
function Champ({
  valeur,
  peutEcrire,
  onPose,
}: {
  valeur: string;
  peutEcrire: boolean;
  onPose: (texte: string) => Promise<void>;
}) {
  const t = useTranslations("sis");
  const [texte, setTexte] = useState(valeur);

  useEffect(() => {
    setTexte(valeur);
  }, [valeur]);

  if (!peutEcrire) {
    return (
      <p className="text-xs text-muted-foreground whitespace-pre-wrap">{valeur || "—"}</p>
    );
  }

  const trop = texte.trim().length > LONGUEUR_MAXIMALE;

  return (
    <span className="block">
      <textarea
        value={texte}
        rows={2}
        title={t("appreciations_champ_aide")}
        onChange={(e) => setTexte(e.target.value)}
        onBlur={() => {
          if (!trop && texte.trim() !== valeur.trim()) onPose(texte);
        }}
        className={cn(
          "w-full rounded-md border bg-background px-2 py-1 text-xs",
          trop ? "border-destructive" : "border-border"
        )}
      />

      {/* Une donnée, pas une phrase : le dépassement se compte. */}
      {trop && (
        <span className="text-xs text-destructive tabular-nums">
          {texte.trim().length} / {LONGUEUR_MAXIMALE}
        </span>
      )}
    </span>
  );
}
