"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Fingerprint, Loader2, LogIn, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChampMotDePasse } from "@/components/ui/champ-mot-de-passe";
import { identiteClient } from "@/lib/identite/client";
import { apiFetch } from "@/lib/browser-navigation";
import { useAuthStore } from "@/stores/auth-store";

/**
 * **La connexion du socle** (chantier 0.15) — le socle atteste, Stalwart n'est
 * plus consulté. Mot de passe (puis code TOTP si le compte en porte un), clé
 * d'accès, ou compte Google lié. L'attestation faite, `loginSocle` ouvre la
 * session du client JMAP avec le jeton que le socle signe.
 *
 * Le retour de Google ramène ici avec `?socle=retour` : la session Better Auth
 * existe déjà, il ne reste qu'à ouvrir.
 */
export function ConnexionDuSocle({ google }: { google: boolean }) {
  const t = useTranslations("login");
  const loginSocle = useAuthStore((s) => s.loginSocle);
  const [adresse, setAdresse] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [code, setCode] = useState("");
  const [etape, setEtape] = useState<"identifiants" | "code" | "oubli">("identifiants");
  /** Le mot de passe oublié (0.15.3) : la demande partie, la même réponse quelle que soit l'adresse. */
  const [oubliEnvoye, setOubliEnvoye] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  // **Rester connecté** (0.15.1) : décoché, c'est le poste partagé — la
  // session meurt avec le navigateur, et trente minutes d'inactivité la ferment.
  const [resterConnecte, setResterConnecte] = useState(false);
  /** Le choix, dit au serveur à chaque voie de connexion (`dureeDeSession`). */
  const choix = { headers: { "x-rester-connecte": resterConnecte ? "1" : "0" } };
  const reprise = useRef(false);
  // Le domaine du centre complète une adresse saisie sans lui (`prenom.nom`).
  const [domaine, setDomaine] = useState("");
  useEffect(() => {
    void apiFetch("/api/config").then((r) => r.json()).then((c: { loginDomain?: string }) => setDomaine(c.loginDomain ?? "")).catch(() => undefined);
  }, []);

  /**
   * Au milieu d'un parcours OIDC (Overleaf), le serveur rend l'adresse où le
   * reprendre : on y va, la session du webmail n'a pas à s'ouvrir ici.
   */
  const reprendre = (data: unknown): boolean => {
    const d = data as { redirect?: boolean; url?: string } | null;
    if (d?.redirect && d.url) {
      window.location.href = d.url;
      return true;
    }
    return false;
  };

  const ouvrir = async () => {
    const ok = await loginSocle();
    if (!ok) setErreur(t("identite_refuse"));
    return ok;
  };

  // Retour de Google, ou session du socle déjà là (rechargement) : on ouvre.
  useEffect(() => {
    if (reprise.current) return;
    reprise.current = true;
    const params = new URLSearchParams(window.location.search);
    const motif = params.get("error");
    if (motif) setErreur(t(motif === "totp_requis" ? "identite_totp_requis" : "identite_google_non_lie"));
    // Retour de Google pour un rôle qui administre : le code, comme après un mot de passe (0.15.2, B4).
    if (params.get("socle") === "totp") {
      setEtape("code");
      return;
    }
    void identiteClient.getSession().then(({ data }) => {
      if (data?.session) {
        setOccupe(true);
        void ouvrir().finally(() => setOccupe(false));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule reprise au montage
  }, []);

  const qualifier = (a: string) => (a.includes("@") || !domaine ? a.trim() : `${a.trim()}@${domaine}`);

  const soumettre = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    setOccupe(true);
    try {
      if (etape === "oubli") {
        const langue = window.location.pathname.split("/")[1] === "en" ? "en" : "fr";
        const { error } = await identiteClient.requestPasswordReset({ email: qualifier(adresse), redirectTo: `/${langue}/login` });
        // Seul le frein se dit : le reste répond comme si l'adresse existait.
        if (error?.status === 429) return setErreur(t("identite_compte_freine"));
        setOubliEnvoye(true);
        return;
      }
      if (etape === "identifiants") {
        const { data, error } = await identiteClient.signIn.email({ email: qualifier(adresse), password: motDePasse, rememberMe: resterConnecte }, choix);
        // Le frein du compte et le ban de l'adresse se disent : attendre, ou changer de voie (0.15.2).
        if (error) return setErreur(t(error.message === "compte_freine" ? "identite_compte_freine" : error.message === "adresse_bannie" ? "identite_adresse_bannie" : "identite_refuse"));
        if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) return setEtape("code");
        if (reprendre(data)) return;
        await ouvrir();
      } else {
        const { data, error } = await identiteClient.twoFactor.verifyTotp({ code: code.trim(), trustDevice: false }, choix);
        if (error) return setErreur(t("identite_code_refuse"));
        if (reprendre(data)) return;
        await ouvrir();
      }
    } finally {
      setOccupe(false);
    }
  };

  const parCle = async () => {
    setErreur(null);
    setOccupe(true);
    try {
      const res = await identiteClient.signIn.passkey({ fetchOptions: choix });
      if (res?.error) return setErreur(t("identite_cle_refusee"));
      if (reprendre(res?.data)) return;
      await ouvrir();
    } finally {
      setOccupe(false);
    }
  };

  const parGoogle = async () => {
    setErreur(null);
    setOccupe(true);
    const retour = `${window.location.pathname}?socle=retour`;
    await identiteClient.signIn.social({ provider: "google", callbackURL: retour, errorCallbackURL: `${window.location.pathname}?socle=retour` });
  };

  return (
    <div className="space-y-5">
      {erreur && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{erreur}</p>}

      <form onSubmit={soumettre} className="space-y-4">
        {etape === "oubli" ? (
          <div className="space-y-1.5">
            <label htmlFor="username" className="text-sm font-medium">{t("username_label")}</label>
            <Input id="username" type="text" inputMode="email" autoComplete="username" value={adresse} onChange={(e) => setAdresse(e.target.value)} required autoFocus readOnly={oubliEnvoye} />
            {oubliEnvoye && <p role="status" className="text-sm text-muted-foreground">{t("identite_oubli_envoye")}</p>}
          </div>
        ) : etape === "identifiants" ? (
          <>
            <div className="space-y-1.5">
              <label htmlFor="username" className="text-sm font-medium">{t("username_label")}</label>
              <Input id="username" type="text" inputMode="email" autoComplete="username webauthn" value={adresse} onChange={(e) => setAdresse(e.target.value)} required autoFocus />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="password" className="text-sm font-medium">{t("password_label")}</label>
                <button
                  type="button"
                  onClick={() => {
                    setErreur(null);
                    setOubliEnvoye(false);
                    setEtape("oubli");
                  }}
                  title={t("identite_oubli_aide")}
                  className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {t("identite_oubli")}
                </button>
              </div>
              <ChampMotDePasse id="password" autoComplete="current-password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} required />
            </div>
          </>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="totp" className="text-sm font-medium">{t("totp_label")}</label>
            <Input id="totp" inputMode="numeric" autoComplete="one-time-code" placeholder={t("totp_placeholder")} value={code} onChange={(e) => setCode(e.target.value)} required autoFocus />
          </div>
        )}
        {etape === "identifiants" && (
          <label className="flex items-center gap-2 text-sm" title={t("identite_rester_connecte_aide")}>
            <input type="checkbox" checked={resterConnecte} onChange={(e) => setResterConnecte(e.target.checked)} className="h-4 w-4 accent-primary" />
            {t("identite_rester_connecte")}
          </label>
        )}
        {!(etape === "oubli" && oubliEnvoye) && (
          <Button type="submit" className="w-full" disabled={occupe}>
            {occupe ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : etape === "oubli" ? <Mail className="mr-2 h-4 w-4" /> : <LogIn className="mr-2 h-4 w-4" />}
            {etape === "identifiants" ? t("sign_in") : etape === "oubli" ? t("identite_oubli_envoyer") : t("identite_verifier")}
          </Button>
        )}
        {etape === "oubli" && (
          <button type="button" onClick={() => setEtape("identifiants")} className="w-full text-center text-sm text-muted-foreground hover:text-foreground hover:underline">
            {t("identite_oubli_retour")}
          </button>
        )}
      </form>

      {etape === "identifiants" && (
        <div className="space-y-2">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            {t("or")}
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button type="button" variant="outline" className="w-full" onClick={() => void parCle()} disabled={occupe}>
            <Fingerprint className="mr-2 h-4 w-4" />
            {t("identite_cle")}
          </Button>
          {google && (
            <Button type="button" variant="outline" className="w-full" onClick={() => void parGoogle()} disabled={occupe}>
              <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
                <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
              </svg>
              {t("identite_google")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
