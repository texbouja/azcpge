"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useEtatDeLEcran } from "@/hooks/use-etat-de-l-ecran";

/**
 * **Le journal du centre** (chantier 0.18) — ce qui s'est passé, du plus
 * récent au plus ancien, jour par jour. Chaque ligne est une phrase composée
 * ici à partir des données de l'événement : rien n'est stocké en toutes
 * lettres, et la phrase suit la langue de qui lit.
 */
interface Evenement {
  id: string;
  quand: string;
  heure: string;
  sorte: string;
  qui: string | null;
  cible: string | null;
  classes: string[];
  donnees: Record<string, unknown>;
}

const SORTES = ["arrivee", "invitation", "publication", "colle_tenue", "notes_saisies", "epreuve_rendue", "note_corrigee", "compte_ouvert", "reinitialisation"];

export function Journal() {
  const t = useTranslations("sis");
  const [evenements, setEvenements] = useState<Evenement[] | null>(null);
  const [suite, setSuite] = useState<string | null>(null);
  const [erreur, setErreur] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [sorte, setSorte] = useEtatDeLEcran("sorte");
  const [du, setDu] = useEtatDeLEcran("du");
  const [au, setAu] = useEtatDeLEcran("au");
  // La recherche lancée vit dans l'adresse ; la saisie en repart (0.11.1).
  const [cherche, setCherche] = useEtatDeLEcran("q");
  const [recherche, setRecherche] = useState(cherche);

  useEffect(() => {
    const minuteur = setTimeout(() => setCherche(recherche.trim()), 250);
    return () => clearTimeout(minuteur);
  }, [recherche, setCherche]);

  const lire = useCallback(
    async (avant: string | null) => {
      setEnCours(true);
      setErreur(false);
      try {
        const p = new URLSearchParams();
        if (sorte) p.set("sorte", sorte);
        if (du) p.set("du", du);
        if (au) p.set("au", au);
        if (cherche) p.set("q", cherche);
        if (avant) p.set("avant", avant);
        const r = await apiFetch(`/api/sis/journal?${p}`, { headers: getActiveAccountSlotHeaders() });
        if (!r.ok) return setErreur(true);
        const c = (await r.json()) as { evenements: Evenement[]; suite: string | null };
        setEvenements((avantes) => (avant ? [...(avantes ?? []), ...c.evenements] : c.evenements));
        setSuite(c.suite);
      } catch {
        setErreur(true);
      } finally {
        setEnCours(false);
      }
    },
    [sorte, du, au, cherche]
  );

  useEffect(() => {
    void lire(null);
  }, [lire]);

  const phrase = (e: Evenement): string => {
    const d = e.donnees;
    const qui = e.qui ?? "—";
    switch (e.sorte) {
      case "arrivee":
        return t("journal_arrivee", { qui });
      case "invitation":
        return Number(d.refusees) > 0
          ? t("journal_invitation_refus", { qui, n: Number(d.invitees), refusees: Number(d.refusees) })
          : t("journal_invitation", { qui, n: Number(d.invitees) });
      case "publication":
        return d.programmeePour
          ? t("journal_publication_programmee", { qui, titre: String(d.titre), le: String(d.programmeePour).slice(0, 16).replace("T", " ") })
          : t("journal_publication", { qui, titre: String(d.titre) });
      case "colle_tenue":
        return t("journal_colle_tenue", {
          qui,
          matiere: String(d.matiere),
          groupe: d.groupe ? String(d.groupe) : "—",
          le: String(d.debut).slice(0, 16).replace("T", " "),
          evaluees: Number(d.evaluees),
          absents: Number(d.absents),
        });
      case "notes_saisies":
        return t(d.chemin === "import" ? "journal_notes_importees" : "journal_notes_saisies", { qui, libelle: String(d.libelle), n: Number(d.copies) });
      case "epreuve_rendue":
        return t("journal_epreuve_rendue", { qui, libelle: String(d.libelle), n: Number(d.copies) });
      case "note_corrigee":
        return d.epreuve
          ? t("journal_fourchette_corrigee", { qui, libelle: String(d.libelle), motif: String(d.motif) })
          : t("journal_note_corrigee", { qui, libelle: String(d.libelle), n: Number(d.copies), motif: String(d.motif) });
      case "compte_ouvert":
        return t("journal_compte_ouvert", { qui, cible: e.cible ?? "—", role: String(d.role) });
      case "reinitialisation":
        return d.par === "personne"
          ? t("journal_reinitialisation_demandee", { qui: e.cible ?? qui })
          : t("journal_reinitialisation", { qui, cible: e.cible ?? "—" });
      case "reclamation":
        return d.geste === "ouverte"
          ? t("journal_reclamation_ouverte", { qui, libelle: String(d.libelle) })
          : t("journal_reclamation_close", { qui, cible: e.cible ?? "—", libelle: String(d.libelle) });
      case "tipe":
        return d.geste === "encadrement"
          ? t("journal_tipe_encadrement", { qui, n: Number(d.eleves), encadrant: String(d.encadrant), matiere: String(d.matiere) })
          : d.geste === "decoche"
            ? t("journal_tipe_decoche", { qui, n: Number(d.eleves) })
            : t(d.issue === "acceptee" ? "journal_tipe_acceptee" : "journal_tipe_refusee", { qui, cible: e.cible ?? "—", matiere: String(d.matiere) });
      default:
        return e.sorte;
    }
  };

  // Jour par jour : le jour du centre est la tête de groupe, l'heure la ligne.
  const parJour: Array<[string, Evenement[]]> = [];
  for (const e of evenements ?? []) {
    const jour = e.heure.slice(0, 10);
    const dernier = parJour[parJour.length - 1];
    if (dernier && dernier[0] === jour) dernier[1].push(e);
    else parJour.push([jour, [e]]);
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="hidden sm:block text-base font-semibold me-2">{t("ecran_journal")}</h2>
        <label className="relative">
          <Search className="absolute start-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder={t("filtrer")}
            aria-label={t("filtrer")}
            className="w-44 sm:w-56 rounded-md border border-border bg-background ps-8 pe-2 py-2 text-sm"
          />
        </label>
        <select value={sorte} onChange={(e) => setSorte(e.target.value)} aria-label={t("journal_sorte")} className="rounded-md border border-border bg-background px-2 py-2 text-sm">
          <option value="">{t("journal_toutes")}</option>
          {SORTES.map((s) => (
            <option key={s} value={s}>{t(`journal_sorte_${s}`)}</option>
          ))}
        </select>
        <input type="date" value={du} onChange={(e) => setDu(e.target.value)} aria-label={t("journal_du")} title={t("journal_du")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
        <input type="date" value={au} onChange={(e) => setAu(e.target.value)} aria-label={t("journal_au")} title={t("journal_au")} className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" />
      </div>

      {erreur && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
          {t("journal_indisponible")}
        </p>
      )}

      {evenements === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : evenements.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("journal_vide")}</p>
      ) : (
        <div className="space-y-4">
          {parJour.map(([jour, lignes]) => (
            <section key={jour} className="space-y-1">
              <h3 className="text-xs font-semibold tabular-nums text-muted-foreground">{jour}</h3>
              <ul className="space-y-0.5">
                {lignes.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 rounded-md px-2 py-1 text-sm odd:bg-muted/40">
                    <span className="w-11 flex-none tabular-nums text-xs text-muted-foreground">{e.heure.slice(11, 16)}</span>
                    <span className="min-w-0 flex-1">{phrase(e)}</span>
                    {e.classes.length > 0 && <span className="text-xs text-muted-foreground">{e.classes.join(" · ")}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {suite && (
            <button
              type="button"
              disabled={enCours}
              onClick={() => void lire(suite)}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
            >
              {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
              {t("journal_plus")}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
