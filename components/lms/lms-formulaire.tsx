"use client";

import { BoutonScanner } from "@/components/scan/bouton-scanner";
import { DepuisContenu, type DocumentLie } from "@/components/lms/depuis-contenu";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { FORMATS_DE_PIECE } from "@/lib/files/formats";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FileText, Loader2, Paperclip, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { donneesDuRefus, refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import type { Detail, Portee } from "@/components/lms/types";

/**
 * **Publier, ou corriger une publication.** Les fichiers partent d'abord dans
 * le compte de l'auteur — le téléversement ordinaire du socle —, puis la
 * route les range dans le compte `lms`, au nom de l'auteur.
 */
export interface LmsFormulaireProps {
  portee: Portee;
  matiereId: string | null;
  categories: Array<{ id: string; nom: string; nature?: string | null }>;
  /** Les classes qu'on peut viser ; vide pour l'espace de tous les professeurs. */
  cibles: Array<{ id: string; nom: string }>;
  ciblesParDefaut: string[];
  /** En correction : la publication telle qu'elle est. */
  detail?: Detail;
  /** Reprendre une publication d'archive : ses champs et ses pièces, à modifier. */
  reprise?: { titre: string; description: string | null; categorieId: string; pieces: Array<{ id: string; nom: string }>; documents?: DocumentLie[] };
  onFerme: () => void;
  onFait: (id: string) => void;
}

interface Fichier {
  fichier: File;
  heure: string;
}

export function LmsFormulaire({ portee, matiereId, categories: toutes, cibles, ciblesParDefaut, detail, reprise, onFerme, onFait }: LmsFormulaireProps) {
  // Les catégories de *Mes cours* ; celles des natures d'activité (0.20.3) n'y figurent pas.
  const categories = toutes.filter((c) => !c.nature);
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const pub = detail?.publication;
  const [categorieId, setCategorieId] = useState(pub?.categorieId ?? reprise?.categorieId ?? categories[0]?.id ?? "");
  const [titre, setTitre] = useState(pub?.titre ?? reprise?.titre ?? "");
  const [description, setDescription] = useState(pub?.description ?? reprise?.description ?? "");
  const [reprises, setReprises] = useState(reprise?.pieces ?? []);
  /** Les documents de Contenu à lier (0.32.5) — une reprise reprend les siens. */
  const [documents, setDocuments] = useState<DocumentLie[]>(reprise?.documents ?? []);
  const [classeIds, setClasseIds] = useState<string[]>(pub?.classeIds ?? ciblesParDefaut);
  const [fichiers, setFichiers] = useState<Fichier[]>([]);
  const [programmer, setProgrammer] = useState(!!pub?.programmeePour && !pub.publieeLe);
  const [heure, setHeure] = useState(pub?.programmeePour?.slice(0, 16) ?? "");
  const [prevenir, setPrevenir] = useState(pub?.prevenir ?? false);
  const [droits, setDroits] = useState(pub?.droits ?? []);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [refus, setRefus] = useState<RefusDeQuota | null>(null);
  const [plafond, setPlafond] = useState<number | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  const entree = useRef<HTMLInputElement>(null);

  // Un espace commun est entre professeurs (0.20.4) : ni classes, ni courrier aux élèves.
  const entreProfesseurs = portee.genre === "espace" || !!pub?.espace;
  const visePromotions = !entreProfesseurs && cibles.length > 0;

  // L'heure appartient à l'auteur, et une publication déjà partie n'en a plus.
  const heureModifiable = !pub || (pub.auteurEstMoi && !pub.publieeLe);

  const champ = (nom: string) =>
    cn("w-full rounded-md border bg-background px-3 py-2 text-sm", fautifs.includes(nom) ? "border-red-500" : "border-border");

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!client) return;
    setEnCours(true);
    setErreur(null);
    setFautifs([]);
    try {
      const pieces = [];
      for (const f of fichiers) {
        const { blobId, type } = await client.uploadBlob(f.fichier);
        pieces.push({ blobId, nom: f.fichier.name, type: type || f.fichier.type || "application/octet-stream", programmeePour: f.heure || null });
      }
      const liens = documents.map((d) => d.id);

      const champs = {
        categorieId,
        titre,
        description,
        prevenir: visePromotions && prevenir,
        ...(heureModifiable ? { programmeePour: programmer && heure ? heure : null } : {}),
      };
      const reponse = pub
        ? await apiFetch(`/api/lms/publications/${pub.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({ champs, classeIds: visePromotions ? classeIds : undefined, droits, ajouter: pieces, lier: liens }),
          })
        : await apiFetch("/api/lms/publications", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({
              ...champs,
              matiereId,
              espace: portee.genre === "espace" ? portee.id : null,
              classeIds: visePromotions ? classeIds : [],
              cohorteIds: portee.genre === "cohorte" ? [portee.id] : [],
              reprises: reprises.map((r) => r.id),
              documents: liens,
              droits,
              pieces,
            }),
          });

      const corps = (await reponse.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[]; max?: number };
      if (!reponse.ok || !corps.id) {
        setErreur(corps.error ?? "indisponible");
        setRefus(refusDeQuota(corps));
        setPlafond(corps.max ?? null);
        setFautifs(corps.champs ?? []);
        return;
      }
      onFait(corps.id);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const cleErreur = erreur ? `erreur_${erreur}` : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={envoyer}
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="sticky top-0 z-10 border-b border-border bg-background px-4 py-3">
          <h2 className="text-base font-semibold">{pub ? t("corriger") : t("publier")}</h2>
        </header>

        <div className="space-y-3 px-4 py-4">
          {/* Dans une activité, la catégorie est sa nature (0.20.3) : le socle la pose. */}
          {portee.genre !== "cohorte" && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_categorie")}</span>
              <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)} className={champ("categorieId")}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.nom}</option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_titre")}</span>
            <input value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} required className={champ("titre")} />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_description")}</span>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={5000} className={champ("description")} />
          </label>

          {visePromotions && (
            <fieldset className="space-y-1">
              <legend className="text-xs text-muted-foreground">{t("champ_classes")}</legend>
              <div className={cn("flex flex-wrap gap-3 rounded-md border px-3 py-2", fautifs.includes("classeIds") ? "border-red-500" : "border-border")}>
                {cibles.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={classeIds.includes(c.id)}
                      onChange={(e) => setClasseIds((v) => (e.target.checked ? [...v, c.id] : v.filter((x) => x !== c.id)))}
                    />
                    {c.nom}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <div className="space-y-1">
            <span className="block text-xs text-muted-foreground">{pub ? t("champ_ajouter_pieces") : t("champ_pieces")}</span>
            {reprises.map((r) => (
              <div key={r.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
                <Paperclip className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm truncate flex-1 min-w-0">{r.nom}</span>
                <button type="button" onClick={() => setReprises((v) => v.filter((x) => x.id !== r.id))} aria-label={t("retirer")} className="p-1 hover:bg-muted rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {documents.map((d) => (
              <div key={d.id} className="flex items-center gap-2 rounded-md border border-border px-2 py-1.5">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm truncate flex-1 min-w-0">{d.nom.replace(/\.md$/i, "")}</span>
                <button type="button" onClick={() => setDocuments((v) => v.filter((x) => x.id !== d.id))} aria-label={t("retirer")} className="p-1 hover:bg-muted rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            {fichiers.map((f, i) => (
              <div key={`${f.fichier.name}-${i}`} className="flex flex-wrap items-center gap-2 rounded-md border border-border px-2 py-1.5">
                <Paperclip className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm truncate flex-1 min-w-0">{f.fichier.name}</span>
                {heureModifiable && (
                  <input
                    type="datetime-local"
                    value={f.heure}
                    title={t("piece_heure")}
                    onChange={(e) => setFichiers((v) => v.map((x, j) => (j === i ? { ...x, heure: e.target.value } : x)))}
                    className="rounded border border-border bg-background px-1 py-0.5 text-xs"
                  />
                )}
                <button type="button" onClick={() => setFichiers((v) => v.filter((_, j) => j !== i))} aria-label={t("retirer")} className="p-1 hover:bg-muted rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <input
              ref={entree}
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                const choisis = Array.from(e.target.files ?? []);
                setFichiers((v) => [...v, ...choisis.map((fichier) => ({ fichier, heure: "" }))]);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => entree.current?.click()} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                <Plus className="w-4 h-4" />
                {t("ajouter_fichiers")}
              </button>
              <BoutonScanner onFichier={(fichier) => setFichiers((v) => [...v, { fichier, heure: "" }])} className="h-auto px-3 py-1.5" />
              <DepuisContenu onDocument={(d) => setDocuments((v) => (v.some((x) => x.id === d.id) ? v : [...v, d]))} />
              {/* Un PDF d'Overleaf, un document de l'éditeur de documents… déjà rangé dans Fichiers (0.13.4). */}
              <DepuisFichiers
                formats={[...FORMATS_DE_PIECE]}
                onFichier={(fichier) => setFichiers((v) => [...v, { fichier, heure: "" }])}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted"
              />
            </div>
          </div>

          {heureModifiable && (
            <div className="space-y-1">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={programmer} onChange={(e) => setProgrammer(e.target.checked)} />
                {t("programmer")}
              </label>
              {programmer && (
                <input type="datetime-local" value={heure} onChange={(e) => setHeure(e.target.value)} required className={champ("programmeePour")} />
              )}
            </div>
          )}

          {visePromotions && portee.genre !== "partages" && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input type="checkbox" checked={prevenir} onChange={(e) => setPrevenir(e.target.checked)} />
              {t("prevenir")}
            </label>
          )}

          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground" title={t("droits_aide")}>{t("champ_droits")}</legend>
            {droits.map((d, i) => (
              <div key={i} className="flex items-start gap-2">
                <ChampPersonne
                  adresse={d.adresse}
                  placeholder={t("adresse")}
                  inconnue={t("personne_inconnue")}
                  className={cn(champ("droits"), "w-full min-w-0")}
                  onChange={(adresse) => setDroits((v) => v.map((x, j) => (j === i ? { ...x, adresse } : x)))}
                />
                <select
                  value={d.acces}
                  onChange={(e) => setDroits((v) => v.map((x, j) => (j === i ? { ...x, acces: e.target.value as "lecture" | "ecriture" } : x)))}
                  className="rounded-md border border-border bg-background px-2 py-2 text-sm"
                >
                  <option value="lecture">{t("acces_lecture")}</option>
                  <option value="ecriture">{t("acces_ecriture")}</option>
                </select>
                <button type="button" onClick={() => setDroits((v) => v.filter((_, j) => j !== i))} aria-label={t("retirer")} className="p-1 hover:bg-muted rounded">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setDroits((v) => [...v, { adresse: "", acces: "lecture" }])} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
              <Plus className="w-4 h-4" />
              {t("ajouter_droit")}
            </button>
          </fieldset>

        </div>

        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-4 py-3">
          {/* Au pied, à côté du bouton : au téléphone, le bas du formulaire est hors de vue. */}
          {cleErreur && <p role="alert" className="me-auto basis-full text-sm text-red-500 sm:basis-auto">{t.has(cleErreur) ? t(cleErreur, { max: plafond ?? "", ...(refus ? donneesDuRefus(refus, formatFileSize) : {}) }) : t("erreur_indisponible")}</p>}
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours || (!pub && fichiers.length === 0 && reprises.length === 0 && documents.length === 0)}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {pub ? t("enregistrer") : programmer ? t("programmer_bouton") : t("publier")}
          </button>
        </footer>
      </form>
    </div>
  );
}

/**
 * **Une personne à nommer** (0.02.7, D2) : le champ propose à la frappe, par
 * le nom ou l'adresse, les personnes du centre, et montre le nom sous
 * l'adresse retenue. Une adresse que l'annuaire ne connaît pas se dit — le
 * serveur la refusera.
 */
function ChampPersonne({
  adresse,
  placeholder,
  inconnue,
  className,
  onChange,
}: {
  adresse: string;
  placeholder: string;
  inconnue: string;
  className: string;
  onChange: (adresse: string) => void;
}) {
  const liste = useId();
  const [proposees, setProposees] = useState<Array<{ email: string; nom: string }>>([]);
  const [nom, setNom] = useState<string | null | undefined>(undefined);

  // Les propositions, une fois la frappe retombée.
  useEffect(() => {
    const q = adresse.trim();
    if (q.length < 2 || q.includes("@")) return;
    const minuteur = setTimeout(() => {
      void apiFetch(`/api/lms/annuaire?q=${encodeURIComponent(q)}`, { headers: getActiveAccountSlotHeaders() })
        .then((r) => (r.ok ? r.json() : { personnes: [] }))
        .then((c: { personnes: Array<{ email: string; nom: string }> }) => setProposees(c.personnes ?? []))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(minuteur);
  }, [adresse]);

  // Le nom sous l'adresse retenue.
  useEffect(() => {
    const a = adresse.trim().toLowerCase();
    if (!a.includes("@")) return setNom(undefined);
    const connue = proposees.find((p) => p.email === a);
    if (connue) return setNom(connue.nom);
    const minuteur = setTimeout(() => {
      void apiFetch(`/api/lms/annuaire?adresses=${encodeURIComponent(a)}`, { headers: getActiveAccountSlotHeaders() })
        .then((r) => (r.ok ? r.json() : { personnes: [] }))
        .then((c: { personnes: Array<{ email: string; nom: string }> }) => setNom(c.personnes?.[0]?.nom ?? null))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(minuteur);
  }, [adresse, proposees]);

  return (
    <div className="flex-1 min-w-0">
      <input type="text" inputMode="email" autoComplete="off" list={liste} value={adresse} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={className} />
      <datalist id={liste}>
        {proposees.map((p) => (
          <option key={p.email} value={p.email}>
            {p.nom}
          </option>
        ))}
      </datalist>
      {nom !== undefined && <p className={cn("mt-0.5 truncate text-xs", nom ? "text-muted-foreground" : "text-red-500")}>{nom ?? inconnue}</p>}
    </div>
  );
}
