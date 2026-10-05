"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { KeyRound, Loader2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import { identiteClient } from "@/lib/identite/client";

/**
 * **L'invitation** (chantier 0.15, lot 6) — le lien à usage unique reçu sur
 * l'adresse personnelle : la personne choisit son mot de passe, puis se
 * connecte. Le jeton est celui de `lib/identite/invitation.ts`.
 *
 * Elle sert aussi au mot de passe oublié et à la réinitialisation par la
 * scolarité (0.15.3) : même jeton, `oubli=1` la titre pour ce qu'elle est.
 */
export default function InvitationPage() {
  const t = useTranslations("invitation");
  const params = useSearchParams();
  const jeton = params.get("jeton") ?? "";
  const oubli = params.get("oubli") === "1";
  const [motDePasse, setMotDePasse] = useState("");
  const [confirme, setConfirme] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fait, setFait] = useState(false);

  const poser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (motDePasse !== confirme) return setErreur(t("differents"));
    setOccupe(true);
    const { error } = await identiteClient.resetPassword({ newPassword: motDePasse, token: jeton });
    setOccupe(false);
    if (error) return setErreur(error.code === "PASSWORD_TOO_SHORT" ? t("trop_court") : t("lien_invalide"));
    setFait(true);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-muted/10 to-muted/30 px-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-border bg-background p-6 shadow-sm">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <KeyRound className="h-5 w-5 text-primary" />
          {t(oubli ? "titre_oubli" : "titre")}
        </h1>
        {fait ? (
          <Link href="/login" className="flex h-10 w-full items-center justify-center rounded-md bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90">
            {t("se_connecter")}
          </Link>
        ) : !jeton ? (
          <p role="alert" className="text-sm text-destructive">{t("lien_invalide")}</p>
        ) : (
          <form onSubmit={poser} className="space-y-3">
            {erreur && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{erreur}</p>}
            <ChampMotDePasse autoComplete="new-password" placeholder={t("mot_de_passe")} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} minLength={10} required autoFocus title={t("longueur")} />
            <ChampMotDePasse autoComplete="new-password" placeholder={t("confirmer")} value={confirme} onChange={(e) => setConfirme(e.target.value)} minLength={10} required />
            <Button type="submit" className="w-full" disabled={occupe}>
              {occupe && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("valider")}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
