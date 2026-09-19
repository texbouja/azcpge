"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, X } from "lucide-react";
import { apiFetch } from "@/lib/browser-navigation";
import { getActiveAccountSlotHeaders } from "@/lib/auth/active-account-slot";
import { useAuthStore } from "@/stores/auth-store";
import { adresseProposee, domaineDe } from "@/lib/sis/adresse";
import { cn } from "@/lib/utils";

/**
 * **Le formulaire d'inscription — il écrit en base, et rien d'autre.**
 *
 * Inscrire n'est pas activer : aucun compte n'est créé ici, et la poussée dans
 * l'annuaire est un second geste (T4.4). Une personne inscrite sans compte est
 * l'état ordinaire avant l'invitation, pas une anomalie à corriger.
 *
 * L'adresse du centre est **proposée** et jamais imposée : deux homonymes
 * existent, et c'est l'écran qui tranche. Le domaine se constate sur le compte
 * qui inscrit — celui qui administre le centre appartient au centre — plutôt
 * que de vivre en dur dans le code.
 */
interface Classe {
  id: string;
  nom: string;
  annee: string;
}

export interface FormulairePersonneProps {
  onFerme: () => void;
  onInscrit: () => void;
}

export function FormulairePersonne({ onFerme, onInscrit }: FormulairePersonneProps) {
  const t = useTranslations("sis");
  const username = useAuthStore((s) => s.username);
  const domaine = useMemo(() => domaineDe(username ?? "") ?? "", [username]);

  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [emailTouche, setEmailTouche] = useState(false);
  const [mailSecondaire, setMailSecondaire] = useState("");
  const [statut, setStatut] = useState("candidat");
  const [classeId, setClasseId] = useState("");
  const [rangConcours, setRangConcours] = useState("");
  const [groupeTp, setGroupeTp] = useState("");

  const [classesDispo, setClassesDispo] = useState<Classe[]>([]);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [champsFautifs, setChampsFautifs] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const reponse = await apiFetch("/api/sis/classes", { headers: getActiveAccountSlotHeaders() });
        if (!reponse.ok) return;
        const corps = (await reponse.json()) as { classes: Classe[] };
        setClassesDispo(corps.classes ?? []);
      } catch {
        // Sans classes, on inscrit sans classe : c'est un état licite.
      }
    })();
  }, []);

  // Tant que personne n'a touché à l'adresse, elle suit les noms saisis.
  useEffect(() => {
    if (emailTouche || !domaine) return;
    setEmail(adresseProposee(prenom, nom, domaine));
  }, [prenom, nom, domaine, emailTouche]);

  const classe = classesDispo.find((c) => c.id === classeId);

  const envoyer = async (evenement: React.FormEvent) => {
    evenement.preventDefault();
    setEnCours(true);
    setErreur(null);
    setChampsFautifs([]);

    try {
      const reponse = await apiFetch("/api/sis/personnes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getActiveAccountSlotHeaders() },
        body: JSON.stringify({
          email, prenom, nom, mailSecondaire, statut,
          classeId: classeId || undefined,
          annee: classe?.annee,
          rangConcours: rangConcours || undefined,
          groupeTp: groupeTp || undefined,
        }),
      });

      if (reponse.ok) {
        onInscrit();
        return;
      }

      const corps = (await reponse.json().catch(() => ({}))) as { error?: string; champs?: string[] };
      setErreur(corps.error ?? "indisponible");
      setChampsFautifs(corps.champs ?? []);
    } catch {
      setErreur("indisponible");
    } finally {
      setEnCours(false);
    }
  };

  const champ = (nomChamp: string) =>
    cn(
      "w-full rounded-md border bg-background px-3 py-2 text-sm",
      champsFautifs.includes(nomChamp) ? "border-red-500" : "border-border"
    );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={envoyer}
        className="w-full max-w-lg max-h-full overflow-y-auto rounded-lg bg-background border border-border shadow-lg"
      >
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold">{t("inscrire_titre")}</h2>
          <button type="button" onClick={onFerme} aria-label={t("fermer")} className="p-1 rounded hover:bg-muted">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_prenom")}</span>
              <input value={prenom} onChange={(e) => setPrenom(e.target.value)} className={champ("prenom")} />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_nom")}</span>
              <input value={nom} onChange={(e) => setNom(e.target.value)} className={champ("nom")} />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_email")}</span>
            <input
              value={email}
              onChange={(e) => { setEmailTouche(true); setEmail(e.target.value); }}
              className={champ("email")}
            />
            <span className="block text-xs text-muted-foreground">{t("champ_email_aide")}</span>
          </label>

          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">{t("champ_mail_secondaire")}</span>
            <input value={mailSecondaire} onChange={(e) => setMailSecondaire(e.target.value)} className={champ("mailSecondaire")} />
            <span className="block text-xs text-muted-foreground">{t("champ_mail_secondaire_aide")}</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_statut")}</span>
              <select value={statut} onChange={(e) => setStatut(e.target.value)} className={champ("statut")}>
                {["candidat", "eleve", "ancien"].map((v) => (
                  <option key={v} value={v}>{t(`statut_${v}`)}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">{t("champ_classe")}</span>
              <select value={classeId} onChange={(e) => setClasseId(e.target.value)} className={champ("classeId")}>
                <option value="">{t("champ_classe_aucune")}</option>
                {classesDispo.map((c) => (
                  <option key={c.id} value={c.id}>{c.nom} — {c.annee}</option>
                ))}
              </select>
            </label>
          </div>

          {classeId && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_rang")}</span>
                <select value={rangConcours} onChange={(e) => setRangConcours(e.target.value)} className={champ("rangConcours")}>
                  <option value="">—</option>
                  {["3/2", "5/2", "7/2"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">{t("champ_groupe")}</span>
                <select value={groupeTp} onChange={(e) => setGroupeTp(e.target.value)} className={champ("groupeTp")}>
                  <option value="">—</option>
                  {["G1", "G2"].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </label>
            </div>
          )}

          {erreur && <p className="text-sm text-red-500">{t(`erreur_${erreur}`)}</p>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onFerme} className="rounded-md px-3 py-2 text-sm hover:bg-muted">
            {t("annuler")}
          </button>
          <button
            type="submit"
            disabled={enCours}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-60"
          >
            {enCours && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("inscrire")}
          </button>
        </footer>
      </form>
    </div>
  );
}
