/**
 * **Composer le fil** (chantier 0.08, lot 3) — ce que le navigateur lit
 * lui-même, par les routes de chaque module : les tâches du jour (Mes
 * tâches), les colles du jour et les notes de la semaine d'un élève (ses
 * colles). Le serveur a composé les publications et les annonces.
 *
 * Une source qu'on n'ouvre pas, ou qui échoue, reste vide : le fil montre le
 * reste. Les heures restent murales, celles du centre.
 */
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import type { useTranslations } from "next-intl";
import type { CarteDuFil } from "@/components/accueil/fil";
import type { IJMAPClient } from "@/lib/jmap/client-interface";
import { buildMailPath } from "@/lib/deep-links";
import { heureMuraleDuCentre } from "@/lib/sis/horloge";

type T = ReturnType<typeof useTranslations>;

async function lire<R>(chemin: string): Promise<R | null> {
  try {
    const r = await apiFetch(chemin, { headers: getActiveAccountSlotHeaders() });
    return r.ok ? ((await r.json()) as R) : null;
  } catch {
    return null;
  }
}

interface TacheDue {
  genre: string;
  cle: string;
  jour: string;
  heure: string | null;
  classe: string | null;
  matiere: string | null;
  nombre: number | null;
  lien: string;
  statut: string;
}
interface TachePersonnelle {
  id: string;
  titre: string;
  jour: string | null;
  heure: string | null;
  statut: string;
}

/** Les tâches dues aujourd'hui, ou en retard ; les siennes du jour. */
export async function tachesDuJour(ts: T): Promise<CarteDuFil[]> {
  const r = await lire<{ aujourdhui: string; taches: TacheDue[]; personnelles: TachePersonnelle[] }>("/api/sis/taches?vue=jour");
  if (!r) return [];
  const dues = r.taches
    .filter((d) => d.statut !== "terminee" && d.jour <= r.aujourdhui)
    .map(
      (d): CarteDuFil => ({
        cle: `tache:${d.cle}`,
        genre: "tache",
        quand: d.heure ? `${d.jour}T${d.heure}` : d.jour,
        titre: ts(`tache_${d.genre}`),
        details: [d.classe, d.matiere, d.nombre !== null && ts.has(`tache_${d.genre}_n`) ? ts(`tache_${d.genre}_n`, { n: d.nombre }) : null].filter((x): x is string => !!x),
        lien: d.lien,
        marque: d.statut === "en_retard" ? ts("tache_statut_en_retard") : null,
      })
    );
  const siennes = r.personnelles
    .filter((p) => p.statut !== "terminee" && p.jour !== null && p.jour <= r.aujourdhui)
    .map(
      (p): CarteDuFil => ({
        cle: `tache:perso:${p.id}`,
        genre: "tache",
        quand: p.heure ? `${p.jour}T${p.heure}` : (p.jour as string),
        titre: p.titre,
        details: [],
        lien: "/sis/taches",
        marque: p.statut === "en_retard" ? ts("tache_statut_en_retard") : null,
      })
    );
  return [...dues, ...siennes];
}

interface ColleDeLaSemaine {
  id: string;
  debut: string;
  fin: string;
  matiere: string | null;
  salle: string | null;
  colleur: string | null;
}
interface ColleNotee {
  id: string;
  jour: string;
  colleurNom?: string | null;
  colleur: string | null;
  absent: boolean;
  note: number | null;
  bareme: number;
}

const heure = (instant: string) => instant.replace(" ", "T").slice(11, 16);
const NOTE = new Intl.NumberFormat("fr", { maximumFractionDigits: 2 });

/** L'élève : ses colles d'aujourd'hui, et les notes de ses colles de la semaine. */
export async function collesDeLEleve(t: T, ts: T, depuis: string): Promise<{ aujourdhui: CarteDuFil[]; semaine: CarteDuFil[] }> {
  const r = await lire<{ aujourdhui: string; semaine: ColleDeLaSemaine[]; matieres: Array<{ matiere: string; colles: ColleNotee[] }> }>("/api/sis/mes-colles");
  if (!r) return { aujourdhui: [], semaine: [] };
  const aujourdhui = r.semaine
    .filter((c) => c.debut.slice(0, 10) === r.aujourdhui)
    .map(
      (c): CarteDuFil => ({
        cle: `colle:${c.id}`,
        genre: "colle",
        quand: `${r.aujourdhui}T${heure(c.debut)}`,
        titre: c.matiere ?? ts("ecran_mes_colles"),
        details: [`${heure(c.debut)}–${heure(c.fin)}`, c.salle, c.colleur].filter((x): x is string => !!x),
        lien: "/sis/mes-colles",
      })
    );
  const semaine = r.matieres.flatMap((m) =>
    m.colles
      .filter((c) => c.jour >= depuis && c.jour <= r.aujourdhui && (c.absent || c.note !== null))
      .map(
        (c): CarteDuFil => ({
          cle: `note:${c.id}`,
          genre: "note",
          quand: c.jour,
          titre: m.matiere,
          details: [c.absent ? t("absent") : `${NOTE.format(c.note as number)}/${c.bareme}`, c.colleurNom ?? c.colleur].filter((x): x is string => !!x),
          lien: "/sis/mes-colles",
        })
      )
  );
  return { aujourdhui, semaine };
}

/**
 * **Le courrier** (lot 4) — les messages non lus de la boîte de réception,
 * reçus dans la semaine ; le courrier seul, en attendant les Discussions
 * (Sadik, 2 nov.). Lu par JMAP, ici : le navigateur tient déjà sa session.
 * Un instant n'a d'heure que si l'on dit où : celle du centre, son fuseau
 * reçu en argument.
 */
export async function courrierNonLu(client: IJMAPClient, fuseau: string, maintenant: Date): Promise<CarteDuFil[]> {
  try {
    const boites = await client.getMailboxes();
    const reception = boites.find((b) => b.role === "inbox");
    if (!reception) return [];
    const depuis = new Date(maintenant.getTime() - 7 * 86_400_000).toISOString();
    const { emails } = await client.getEmails(reception.id, undefined, 20, 0, undefined, false, { notKeyword: "$seen", after: depuis });
    return emails.map(
      (e): CarteDuFil => ({
        cle: `courrier:${e.id}`,
        genre: "courrier",
        quand: heureMuraleDuCentre(new Date(e.receivedAt), fuseau),
        titre: e.subject?.trim() || "—",
        details: [e.from?.[0]?.name || e.from?.[0]?.email || ""].filter(Boolean),
        lien: buildMailPath({ mailboxId: null, threadId: null, emailId: e.id }),
      })
    );
  } catch {
    return [];
  }
}
