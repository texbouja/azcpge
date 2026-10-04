"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { BookOpen, CalendarClock, ChevronLeft, ChevronRight, ClipboardCheck, FileText, ListChecks, Loader2, Plus, UserCheck, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { cn } from "@/lib/utils";
import { jourDecale, rangDuJour } from "@/lib/sis/recurrence";
import { lundiDe } from "@/lib/sis/colles-dates";

/**
 * **Mes tâches** (chantier 0.29) — dans *Le temps*, après *Ma semaine* :
 * ce que le centre attend de la personne, et ce qu'elle se pose à elle.
 *
 * Une tâche due ne se coche pas ici : elle s'ouvre, se fait là où elle se
 * fait, et quitte la liste à la lecture suivante. Les heures sont murales :
 * elles se lisent telles qu'écrites, sans `Date`.
 */
type Genre = "appel" | "cahier" | "planches" | "rapports" | "programme";

interface TacheDue {
  genre: Genre;
  cle: string;
  jour: string;
  heure: string | null;
  classe: string | null;
  matiere: string | null;
  nombre: number | null;
  lien: string;
  enRetard: boolean;
}

interface TachePersonnelle {
  id: string;
  titre: string;
  note: string | null;
  jour: string | null;
  heure: string | null;
  faite: boolean;
}

interface Reponse {
  aujourdhui: string;
  du: string;
  taches: TacheDue[];
  personnelles: TachePersonnelle[];
  peutEcrire: boolean;
}

type Vue = "jour" | "semaine";

const JOURS = ["jour_lundi", "jour_mardi", "jour_mercredi", "jour_jeudi", "jour_vendredi", "jour_samedi", "jour_dimanche"];
const court = (jour: string) => `${jour.slice(8, 10)}/${jour.slice(5, 7)}`;
const ICONES: Record<Genre, typeof UserCheck> = {
  appel: UserCheck,
  cahier: BookOpen,
  planches: FileText,
  rapports: ClipboardCheck,
  programme: CalendarClock,
};
const MEMOIRE = "azcpge.sis.taches";

export function MesTaches() {
  const t = useTranslations("sis");
  const [vue, setVue] = useState<Vue | null>(null);
  const [du, setDu] = useState<string | null>(null);
  const [etat, setEtat] = useState<Reponse | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [faites, setFaites] = useState(false);
  const [editee, setEditee] = useState<TachePersonnelle | "nouvelle" | null>(null);

  // La vue retenue se lit après le montage : le serveur n'a pas de stockage.
  useEffect(() => {
    let retenue: Vue = "jour";
    try {
      if (localStorage.getItem(MEMOIRE) === "semaine") retenue = "semaine";
    } catch {
      /* préférence de confort : sans stockage, la vue du jour */
    }
    setVue(retenue);
  }, []);

  const charger = useCallback(async () => {
    if (!vue) return;
    const q = new URLSearchParams({ vue });
    if (du) q.set("du", du);
    try {
      const r = await apiFetch(`/api/sis/taches?${q}`, { headers: getActiveAccountSlotHeaders() });
      if (!r.ok) return setErreur(r.status === 404 ? "sans_acces" : "indisponible");
      setEtat((await r.json()) as Reponse);
      setErreur(null);
    } catch {
      setErreur("indisponible");
    }
  }, [vue, du]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const changerDeVue = (v: Vue) => {
    setVue(v);
    try {
      localStorage.setItem(MEMOIRE, v);
    } catch {
      /* préférence de confort : sans stockage, la vue du jour */
    }
  };

  const cocher = async (p: TachePersonnelle) => {
    setEtat((e) => e && { ...e, personnelles: e.personnelles.map((x) => (x.id === p.id ? { ...x, faite: !p.faite } : x)) });
    const r = await apiFetch(`/api/sis/taches/personnelles/${encodeURIComponent(p.id)}`, {
      method: "PATCH",
      headers: { ...getActiveAccountSlotHeaders(), "content-type": "application/json" },
      body: JSON.stringify({ faite: !p.faite }),
    }).catch(() => null);
    if (!r?.ok) void charger();
  };

  const courant = etat?.du ?? du;
  const debut = courant ? (vue === "semaine" ? lundiDe(courant) : courant) : null;
  const pas = vue === "semaine" ? 7 : 1;
  const leJour = (jour: string) => `${t(JOURS[rangDuJour(jour)])} ${court(jour)}`;

  // Les groupes : en vue du jour, une liste ; en vue de la semaine, un par
  // jour, ce qui précède la semaine en tête, ce qui n'a pas de jour à la fin.
  const groupes = (() => {
    if (!etat || !debut) return [];
    const dues = etat.taches;
    const perso = etat.personnelles.filter((p) => faites || !p.faite);
    if (vue === "jour") return [{ cle: "jour", titre: null as string | null, dues, perso }];
    const fin = jourDecale(debut, 7);
    const jours = Array.from({ length: 7 }, (_, i) => jourDecale(debut, i));
    return [
      { cle: "avant", titre: t("taches_avant"), dues: dues.filter((d) => d.jour < debut), perso: perso.filter((p) => p.jour && p.jour < debut) },
      ...jours.map((j) => ({ cle: j, titre: leJour(j), dues: dues.filter((d) => d.jour === j), perso: perso.filter((p) => p.jour === j) })),
      { cle: "apres", titre: null, dues: dues.filter((d) => d.jour >= fin), perso: perso.filter((p) => p.jour && p.jour >= fin) },
      { cle: "sans", titre: t("taches_sans_jour"), dues: [], perso: perso.filter((p) => !p.jour) },
    ].filter((g) => g.dues.length + g.perso.length > 0);
  })();
  const vide = groupes.length === 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        {/* Sur téléphone, la barre du haut porte déjà le titre. */}
        <h2 className="hidden sm:block text-base font-semibold">{t("ecran_taches")}</h2>
        <div role="tablist" className="inline-flex rounded-md border border-border p-0.5 text-sm">
          {(["jour", "semaine"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={vue === v}
              onClick={() => changerDeVue(v)}
              className={cn("rounded px-2.5 py-1", vue === v ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {t(`taches_vue_${v}`)}
            </button>
          ))}
        </div>
        {debut && etat && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setDu(jourDecale(debut, -pas))}
              title={t(vue === "semaine" ? "semaine_precedente" : "taches_jour_precedent")}
              aria-label={t(vue === "semaine" ? "semaine_precedente" : "taches_jour_precedent")}
              className="rounded-md border border-border p-1.5 hover:bg-muted"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button onClick={() => setDu(etat.aujourdhui)} title={t("taches_aujourdhui")} className="rounded-md px-2 py-1 text-sm tabular-nums hover:bg-muted">
              {vue === "semaine" ? `${court(debut)} → ${court(jourDecale(debut, 6))}` : leJour(debut)}
            </button>
            <button
              onClick={() => setDu(jourDecale(debut, pas))}
              title={t(vue === "semaine" ? "semaine_suivante" : "taches_jour_suivant")}
              aria-label={t(vue === "semaine" ? "semaine_suivante" : "taches_jour_suivant")}
              className="rounded-md border border-border p-1.5 hover:bg-muted"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="ms-auto flex items-center gap-2">
          <button
            type="button"
            aria-pressed={faites}
            onClick={() => setFaites((f) => !f)}
            className={cn("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm", faites ? "border-primary text-primary" : "border-border hover:bg-muted")}
          >
            <ListChecks className="w-4 h-4" />
            {t("taches_faites")}
          </button>
          {etat?.peutEcrire && (
            <button
              type="button"
              onClick={() => setEditee("nouvelle")}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground"
            >
              <Plus className="w-4 h-4" />
              {t("ajouter")}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto px-4 py-4">
        {erreur ? (
          <p role="alert" className="text-sm text-muted-foreground">
            {t(erreur === "sans_acces" ? "taches_vide" : "indisponible")}
          </p>
        ) : !etat ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : vide ? (
          <p className="text-sm text-muted-foreground">{t("taches_vide")}</p>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4">
            {groupes.map((g) => (
              <section key={g.cle} className="space-y-1">
                {g.titre && <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{g.titre}</h3>}
                <ul className="divide-y divide-border rounded-md border border-border">
                  {g.dues.map((d) => (
                    <LigneDue key={d.cle} tache={d} jourVisible={vue === "jour" && d.jour !== debut} leJour={leJour} />
                  ))}
                  {g.perso.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={p.faite}
                        disabled={!etat.peutEcrire}
                        onChange={() => void cocher(p)}
                        aria-label={p.titre}
                        className="h-4 w-4 flex-none"
                      />
                      <button
                        type="button"
                        onClick={() => etat.peutEcrire && setEditee(p)}
                        title={p.note ?? undefined}
                        className={cn("min-w-0 flex-1 truncate text-start", p.faite && "text-muted-foreground line-through")}
                      >
                        {p.titre}
                      </button>
                      {vue === "jour" && p.jour && p.jour !== debut && <span className="text-xs tabular-nums text-muted-foreground">{leJour(p.jour)}</span>}
                      {p.heure && <span className="text-xs tabular-nums text-muted-foreground">{p.heure}</span>}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>

      {editee && (
        <EditeurDeTache
          tache={editee === "nouvelle" ? null : editee}
          jourParDefaut={vue === "jour" ? debut : null}
          onFerme={(relire) => {
            setEditee(null);
            if (relire) void charger();
          }}
        />
      )}
    </div>
  );
}

function LigneDue({ tache: d, jourVisible, leJour }: { tache: TacheDue; jourVisible: boolean; leJour: (j: string) => string }) {
  const t = useTranslations("sis");
  const Icone = ICONES[d.genre];
  return (
    <li>
      <Link href={d.lien as never} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm hover:bg-muted">
        <Icone className="h-4 w-4 flex-none text-muted-foreground" />
        <span className="font-medium">{t(`tache_${d.genre}`)}</span>
        {(d.classe || d.matiere) && <span className="min-w-0 truncate">{[d.classe, d.matiere].filter(Boolean).join(" · ")}</span>}
        {d.nombre !== null && <span className="tabular-nums text-muted-foreground">{t(`tache_${d.genre}_n`, { n: d.nombre })}</span>}
        <span className="ms-auto flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          {jourVisible && <span>{leJour(d.jour)}</span>}
          {d.heure && <span>{d.heure}</span>}
          {d.enRetard && <span className="rounded bg-destructive/10 px-1.5 py-0.5 font-medium text-destructive">{t("taches_en_retard")}</span>}
        </span>
      </Link>
    </li>
  );
}

function EditeurDeTache({ tache, jourParDefaut, onFerme }: { tache: TachePersonnelle | null; jourParDefaut: string | null; onFerme: (relire: boolean) => void }) {
  const t = useTranslations("sis");
  const [titre, setTitre] = useState(tache?.titre ?? "");
  const [note, setNote] = useState(tache?.note ?? "");
  const [jour, setJour] = useState(tache ? (tache.jour ?? "") : (jourParDefaut ?? ""));
  const [heure, setHeure] = useState(tache?.heure ?? "");
  const [enCours, setEnCours] = useState(false);
  const [echec, setEchec] = useState(false);

  const envoyer = async (methode: "POST" | "PATCH" | "DELETE") => {
    setEnCours(true);
    setEchec(false);
    const url = tache ? `/api/sis/taches/personnelles/${encodeURIComponent(tache.id)}` : "/api/sis/taches/personnelles";
    const r = await apiFetch(url, {
      method: methode,
      headers: { ...getActiveAccountSlotHeaders(), "content-type": "application/json" },
      body: methode === "DELETE" ? undefined : JSON.stringify({ titre, note, jour: jour || null, heure: jour && heure ? heure : null }),
    }).catch(() => null);
    setEnCours(false);
    if (!r?.ok) return setEchec(true);
    onFerme(true);
  };

  const champ = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4" onClick={() => onFerme(false)}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void envoyer(tache ? "PATCH" : "POST");
        }}
        className="mt-16 w-full max-w-md space-y-3 rounded-lg border border-border bg-background p-4 shadow-lg"
      >
        <header className="flex items-center">
          <h2 className="text-base font-semibold">{tache ? tache.titre : t("taches_nouvelle")}</h2>
          <button type="button" onClick={() => onFerme(false)} aria-label={t("fermer")} className="ms-auto rounded p-1 hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>
        <input autoFocus required maxLength={200} value={titre} onChange={(e) => setTitre(e.target.value)} placeholder={t("tache_titre")} aria-label={t("tache_titre")} className={champ} />
        <textarea maxLength={2000} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("tache_note")} aria-label={t("tache_note")} className={champ} />
        <div className="flex gap-2">
          <input type="date" value={jour} onChange={(e) => setJour(e.target.value)} aria-label={t("tache_jour")} className={champ} />
          <input type="time" value={heure} disabled={!jour} onChange={(e) => setHeure(e.target.value)} aria-label={t("tache_heure")} className={cn(champ, "w-32 disabled:opacity-50")} />
        </div>
        {echec && <p role="alert" className="text-sm text-destructive">{t("indisponible")}</p>}
        <div className="flex items-center gap-2">
          {tache && (
            <button type="button" disabled={enCours} onClick={() => void envoyer("DELETE")} className="rounded-md border border-border px-3 py-2 text-sm text-destructive hover:bg-muted disabled:opacity-50">
              {t("taches_supprimer")}
            </button>
          )}
          <button type="submit" disabled={enCours || !titre.trim()} className="ms-auto inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("enregistrer")}
          </button>
        </div>
      </form>
    </div>
  );
}
