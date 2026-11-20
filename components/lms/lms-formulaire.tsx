"use client";

import { BoutonScanner } from "@/components/scan/bouton-scanner";
import { ChampDesDroits } from "@/components/lms/champ-des-droits";
import { DepuisContenu, type DocumentLie } from "@/components/lms/depuis-contenu";
import { DepuisFichiers } from "@/components/files/depuis-fichiers";
import { FORMAT_SUR_SITE, FORMATS_DE_PIECE } from "@/lib/files/formats";
import { useEffect, useRef, useState } from "react";
import { CATEGORIE_QUIZ } from "@/lib/lms/categorie-quiz";
import { useTranslations } from "next-intl";
import { Globe, Loader2, Paperclip, Plus, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { cn, formatFileSize } from "@/lib/utils";
import { donneesDuRefus, refusDeQuota, type RefusDeQuota } from "@/lib/quota/refus";
import { QuizDeLaPublication } from "@/components/lms/quiz-de-la-publication";
import { erreursDuQuiz, quizDuTexte, QUIZ_VIDE, texteDuQuiz, type QuizEdite } from "@/lib/formulaires/quiz-fichier";
import type { Detail, Portee } from "@/components/lms/types";

/**
 * **Publier, ou corriger une publication.** Les fichiers partent d'abord dans
 * le compte de l'auteur — le téléversement ordinaire du socle —, puis la
 * route les range dans le compte `lms`, au nom de l'auteur.
 */
export interface LmsFormulaireProps {
  portee: Portee;
  matiereId: string | null;
  /** Toutes les matières : dans une activité, la publication choisit la sienne (0.20.10). */
  matieres?: Array<{ id: string; nom: string }>;
  categories: Array<{ id: string; nom: string; nature?: string | null }>;
  /** Les classes qu'on peut viser ; vide pour l'espace de tous les professeurs. */
  cibles: Array<{ id: string; nom: string }>;
  ciblesParDefaut: string[];
  /** En correction : la publication telle qu'elle est. */
  detail?: Detail;
  /** Reprendre une publication d'archive : ses champs et ses pièces, à modifier. */
  reprise?: { titre: string; description: string | null; categorieId: string; pieces: Array<{ id: string; nom: string }>; documents?: DocumentLie[]; quizDocument?: string | null };
  onFerme: () => void;
  onFait: (id: string) => void;
}

interface Fichier {
  fichier: File;
  heure: string;
}

export function LmsFormulaire({ portee, matiereId: matiereDeLaPortee, matieres = [], categories: toutes, cibles, ciblesParDefaut, detail, reprise, onFerme, onFait }: LmsFormulaireProps) {
  const pub = detail?.publication;
  /**
   * **Les catégories de *Mes cours***, dans un cours comme dans une activité,
   * quelle que soit sa nature (Sadik, 19 nov. 2026, chantier 0.68.4) : une
   * activité propose des cours, des exercices, des quiz… *Quiz* demande des
   * élèves : pas dans un espace entre professeurs. Une publication garde
   * ce qu'elle est : un quiz le reste, une autre ne le devient pas.
   */
  const entreCollegues = portee.genre === "espace" || !!pub?.espace;
  const categories = toutes.filter((c) => !c.nature && (pub ? (c.id === CATEGORIE_QUIZ) === (pub.categorieId === CATEGORIE_QUIZ) : !(entreCollegues && c.id === CATEGORIE_QUIZ)));
  const t = useTranslations("lms");
  const client = useAuthStore((s) => s.client);
  const [categorieId, setCategorieId] = useState(pub?.categorieId ?? reprise?.categorieId ?? categories[0]?.id ?? "");
  const [titre, setTitre] = useState(pub?.titre ?? reprise?.titre ?? "");
  // Dans une activité, la matière se choisit (0.20.10) ; ailleurs, c'est celle du cours.
  const [matiereChoisie, setMatiereChoisie] = useState(matiereDeLaPortee ?? "");
  const matiereId = portee.genre === "cohorte" ? matiereChoisie || null : matiereDeLaPortee;
  const [description, setDescription] = useState(pub?.description ?? reprise?.description ?? "");
  const [reprises, setReprises] = useState(reprise?.pieces ?? []);
  /** Les documents de Contenu à lier (0.32.5) — une reprise reprend les siens. */
  const [documents, setDocuments] = useState<DocumentLie[]>(reprise?.documents ?? []);
  const [classeIds, setClasseIds] = useState<string[]>(pub?.classeIds ?? ciblesParDefaut);
  const [fichiers, setFichiers] = useState<Fichier[]>([]);
  const [programmer, setProgrammer] = useState(!!pub?.programmeePour && !pub.publieeLe);
  const [heure, setHeure] = useState(pub?.programmeePour?.slice(0, 16) ?? "");
  const [prevenir, setPrevenir] = useState(pub?.prevenir ?? false);
  const [directionAccede, setDirectionAccede] = useState(pub?.directionAccede ?? true);
  const [solutions, setSolutions] = useState(pub?.solutions ?? true);
  const [droits, setDroits] = useState(pub?.droits ?? []);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [refus, setRefus] = useState<RefusDeQuota | null>(null);
  const [plafond, setPlafond] = useState<number | null>(null);
  const [fautifs, setFautifs] = useState<string[]>([]);
  const entree = useRef<HTMLInputElement>(null);
  const [naissance, setNaissance] = useState(false);

  /**
   * **Le quiz** (0.68.4) : chargé d'un fichier ou écrit dans l'éditeur ; à
   * la publication, il naît en fichier dans `Contenu/Quiz/`. Une publication
   * *Quiz* qu'on corrige relit le sien, que son auteur seul enregistre.
   */
  const estQuiz = categorieId === CATEGORIE_QUIZ;
  const fichierDuQuiz = pub?.quizDocument ?? null;
  // Reprendre un quiz d'archive : son fichier sert de départ ; la reprise en écrit un neuf.
  const fichierLu = fichierDuQuiz ?? reprise?.quizDocument ?? null;
  const [quiz, setQuiz] = useState<QuizEdite | null>(null);
  const [quizLu, setQuizLu] = useState<string | null>(null);
  const [quizChargement, setQuizChargement] = useState(!!fichierLu);
  const [quizErreurs, setQuizErreurs] = useState<string[]>([]);
  useEffect(() => {
    if (!fichierLu) return;
    let vivant = true;
    void apiFetch(`/api/lms/contenu/quiz/${encodeURIComponent(fichierLu)}`, { headers: getActiveAccountSlotHeaders() })
      .then(async (r) => {
        if (!r.ok || !vivant) return;
        const { texte } = (await r.json()) as { texte: string };
        const [lu] = quizDuTexte("quiz", texte);
        if (lu?.lecture.ok) {
          setQuiz(lu.lecture.quiz);
          setQuizLu(texteDuQuiz(lu.lecture.quiz));
        }
      })
      .finally(() => vivant && setQuizChargement(false));
    return () => {
      vivant = false;
    };
  }, [fichierLu]);
  /** Le quiz tel qu'il partira : le titre et la description de la fenêtre font foi. */
  const quizAEcrire = (): QuizEdite => {
    const q = quiz ?? QUIZ_VIDE;
    return { ...q, reglages: { ...q.reglages, titre: titre.trim(), description } };
  };
  const recevoirLeQuiz = (q: QuizEdite) => {
    setQuiz(q);
    setQuizErreurs([]);
    if (q.reglages.titre.trim()) setTitre(q.reglages.titre);
    setDescription(q.reglages.description);
  };

  const lierLeDocument = (d: DocumentLie) => setDocuments((v) => (v.some((x) => x.id === d.id) ? v : [...v, d]));
  /**
   * **Un `.md` de la machine naît dans `Contenu/`, puis se lie** (0.32.13) : dans
   * les Files de l'auteur, il s'édite comme un document des Éditeurs, et la
   * publication le suit. Une pièce l'aurait figé.
   */
  const naitreDansContenu = async (fichier: File) => {
    setNaissance(true);
    try {
      const r = await apiFetch("/api/lms/contenu", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({ nom: fichier.name.replace(/\.md$/i, ""), texte: await fichier.text() }),
      });
      if (!r.ok) return setErreur("sur_site");
      const d = (await r.json()) as DocumentLie;
      lierLeDocument({ id: d.id, nom: d.nom });
    } catch {
      setErreur("sur_site");
    } finally {
      setNaissance(false);
    }
  };

  // Un espace commun est entre professeurs (0.20.4) : ni classes, ni courrier aux élèves.
  const entreProfesseurs = portee.genre === "espace" || !!pub?.espace;
  const visePromotions = !entreProfesseurs && cibles.length > 0;

  // L'heure appartient à l'auteur, et une publication déjà partie n'en a plus.
  const heureModifiable = !pub || (pub.auteurEstMoi && !pub.publieeLe);
  // **La direction peut accéder** (0.20.7) : le choix de l'auteur, pour ce que lisent ses élèves.
  const choixDeLAuteur = !entreProfesseurs && (!pub || pub.auteurEstMoi);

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

      // Le quiz d'abord, vérifié par la règle de l'import : neuf, il naît en fichier ; corrigé, son fichier s'enregistre.
      let quizId: string | null = null;
      if (estQuiz && (!pub || fichierDuQuiz)) {
        const q = quizAEcrire();
        const fautes = erreursDuQuiz(q);
        if (fautes.length) {
          setQuizErreurs(fautes);
          setFautifs(["quiz"]);
          return;
        }
        const texte = texteDuQuiz(q);
        if (!pub) {
          const r = await apiFetch("/api/lms/contenu/quiz", {
            method: "POST",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({ nom: q.reglages.titre, texte }),
          });
          if (!r.ok) return setErreur("quiz_non_ecrit");
          quizId = ((await r.json()) as { id: string }).id;
        } else if (fichierDuQuiz && texte !== quizLu) {
          const r = await apiFetch(`/api/lms/contenu/quiz/${encodeURIComponent(fichierDuQuiz)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
            body: JSON.stringify({ texte }),
          });
          if (!r.ok) {
            const c = (await r.json().catch(() => ({}))) as { erreurs?: string[] };
            setQuizErreurs(c.erreurs ?? []);
            return setErreur("quiz_non_ecrit");
          }
          setQuizLu(texte);
        }
      }

      const champs = {
        categorieId,
        titre,
        description,
        prevenir: visePromotions && prevenir,
        ...(choixDeLAuteur ? { directionAccede } : {}),
        ...(estQuiz ? {} : { solutions }),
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
              ...(quizId ? { quiz: quizId } : {}),
            }),
          });

      const corps = (await reponse.json().catch(() => ({}))) as { id?: string; error?: string; champs?: string[]; max?: number; erreurs?: string[] };
      if (corps.erreurs?.length) setQuizErreurs(corps.erreurs);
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
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_categorie")}</span>
            <select value={categorieId} onChange={(e) => setCategorieId(e.target.value)} disabled={categories.length < 2} className={champ("categorieId")}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.nom}</option>
              ))}
            </select>
          </label>

          {portee.genre === "cohorte" && !pub && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_matiere")}</span>
              <select value={matiereChoisie} onChange={(e) => setMatiereChoisie(e.target.value)} required className={champ("matiereId")}>
                <option value="">—</option>
                {matieres.map((m) => (
                  <option key={m.id} value={m.id}>{m.nom}</option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_titre")}</span>
            <input dir="auto" value={titre} onChange={(e) => setTitre(e.target.value)} maxLength={200} required className={champ("titre")} />
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_description")}</span>
            <textarea dir="auto" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={5000} className={champ("description")} />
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

          {estQuiz && (!pub || fichierDuQuiz) && (
            <QuizDeLaPublication quiz={quiz} titre={titre} description={description} onQuiz={recevoirLeQuiz} chargement={quizChargement} erreurs={quizErreurs} />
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
                <Globe className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm truncate flex-1 min-w-0">{d.nom.replace(/\.md$/i, "")}</span>
                <span className="text-xs text-muted-foreground">{t("sur_site")}</span>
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
                const surSite = (f: File) => /\.md$/i.test(f.name);
                for (const f of choisis.filter(surSite)) void naitreDansContenu(f);
                setFichiers((v) => [...v, ...choisis.filter((f) => !surSite(f)).map((fichier) => ({ fichier, heure: "" }))]);
                e.target.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => entree.current?.click()} className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted">
                <Plus className="w-4 h-4" />
                {t("ajouter_fichiers")}
                {naissance && <Loader2 className="w-4 h-4 animate-spin" />}
              </button>
              <BoutonScanner onFichier={(fichier) => setFichiers((v) => [...v, { fichier, heure: "" }])} className="h-auto px-3 py-1.5" />
              <DepuisContenu onDocument={lierLeDocument} />
              {/* Un PDF d'Overleaf, un document de l'éditeur de documents… déjà rangé dans Fichiers (0.13.4). */}
              <DepuisFichiers
                formats={[...FORMATS_DE_PIECE, FORMAT_SUR_SITE]}
                lier={{ formats: [FORMAT_SUR_SITE], onLien: lierLeDocument }}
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

          {choixDeLAuteur && (
            <label className="flex items-center gap-2 text-sm" title={t("direction_peut_acceder_aide")}>
              <input type="checkbox" checked={directionAccede} onChange={(e) => setDirectionAccede(e.target.checked)} />
              {t("direction_peut_acceder")}
            </label>
          )}

          {!estQuiz && (
            <label className="flex items-center gap-2 text-sm" title={t("montrer_solutions_aide")}>
              <input type="checkbox" checked={solutions} onChange={(e) => setSolutions(e.target.checked)} />
              {t("montrer_solutions")}
            </label>
          )}

          <div className="space-y-1">
            <span className="block text-xs text-muted-foreground" title={t("droits_aide")}>{t("champ_droits")}</span>
            <ChampDesDroits droits={droits} onChange={setDroits} fautif={fautifs.includes("droits")} />
          </div>

        </div>

        <footer className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background px-4 py-3">
          {/* Au pied, à côté du bouton : au téléphone, le bas du formulaire est hors de vue. */}
          {cleErreur && <p role="alert" className="me-auto basis-full text-sm text-red-500 sm:basis-auto">{t.has(cleErreur) ? t(cleErreur, { max: plafond ?? "", ...(refus ? donneesDuRefus(refus, formatFileSize) : {}) }) : t("erreur_indisponible")}</p>}
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours || naissance || quizChargement || (!pub && (estQuiz ? !(quiz?.questions.length) : fichiers.length === 0 && reprises.length === 0 && documents.length === 0))}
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
