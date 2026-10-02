"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import QRCode from "qrcode";
import { Fingerprint, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SettingsSection, SettingItem } from "@/components/settings/settings-section";
import { identiteClient } from "@/lib/identite/client";
import { toast } from "@/stores/toast-store";
import { AppPasswordsSection, EmailClientSection } from "@/components/settings/account-security-settings";
import { useAccountSecurityStore } from "@/stores/account-security-store";
import { useAuthStore } from "@/stores/auth-store";

/**
 * **La sécurité du compte, sous l'identité du socle** (chantier 0.15).
 *
 * Remplace l'onglet tenu par Stalwart, qui n'atteste plus : le mot de passe,
 * le TOTP, les clés d'accès et le compte Google lié vivent dans le socle.
 * **Les mots de passe d'application restent à Stalwart** (plan § 14) : ce sont
 * eux qui ouvrent le courrier à un client classique (IMAP, SMTP) à côté du
 * socle. Leur section est celle de l'onglet Stalwart, reprise telle quelle.
 */
interface Cle {
  id: string;
  name?: string | null;
}

export function SecuriteDuSocle({ google }: { google: boolean }) {
  const t = useTranslations("settings.security");
  const { data: session, refetch } = identiteClient.useSession();
  const totpActif = !!(session?.user as { twoFactorEnabled?: boolean } | undefined)?.twoFactorEnabled;
  const client = useAuthStore((s) => s.client);
  const { isStalwart, probe, fetchAuthInfo } = useAccountSecurityStore();
  useEffect(() => {
    if (client && isStalwart === null) void probe().then((oui) => { if (oui) void fetchAuthInfo(); });
  }, [client, isStalwart, probe, fetchAuthInfo]);

  return (
    <SettingsSection title={t("title")}>
      <MotDePasse />
      <Totp actif={totpActif} onChange={() => void refetch()} />
      <ClesDAcces />
      {google && <CompteGoogle />}
      {isStalwart && (
        <>
          <AppPasswordsSection />
          <EmailClientSection />
        </>
      )}
    </SettingsSection>
  );
}

function MotDePasse() {
  const t = useTranslations("settings.security.password");
  const [actuel, setActuel] = useState("");
  const [nouveau, setNouveau] = useState("");
  const [confirme, setConfirme] = useState("");
  const [occupe, setOccupe] = useState(false);

  const changer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nouveau !== confirme) return toast.error(t("error_mismatch"));
    setOccupe(true);
    const { error } = await identiteClient.changePassword({ currentPassword: actuel, newPassword: nouveau, revokeOtherSessions: true });
    setOccupe(false);
    if (error) return toast.error(t("error_generic"));
    setActuel("");
    setNouveau("");
    setConfirme("");
    toast.success(t("success"));
  };

  return (
    <SettingItem label={t("title")}>
      <form onSubmit={changer} className="flex w-full max-w-sm flex-col gap-2">
        <Input type="password" autoComplete="current-password" placeholder={t("current")} value={actuel} onChange={(e) => setActuel(e.target.value)} required />
        <Input type="password" autoComplete="new-password" placeholder={t("new")} value={nouveau} onChange={(e) => setNouveau(e.target.value)} minLength={10} required />
        <Input type="password" autoComplete="new-password" placeholder={t("confirm")} value={confirme} onChange={(e) => setConfirme(e.target.value)} minLength={10} required />
        <Button type="submit" size="sm" disabled={occupe}>
          {occupe && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t("submit")}
        </Button>
      </form>
    </SettingItem>
  );
}

function Totp({ actif, onChange }: { actif: boolean; onChange: () => void }) {
  const t = useTranslations("settings.security.totp");
  const ts = useTranslations("settings.security.socle");
  const [motDePasse, setMotDePasse] = useState("");
  const [uri, setUri] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [secours, setSecours] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [occupe, setOccupe] = useState(false);

  const activer = async () => {
    if (!motDePasse) return toast.error(t("password_required"));
    setOccupe(true);
    const { data, error } = await identiteClient.twoFactor.enable({ password: motDePasse, method: "totp" });
    setOccupe(false);
    if (error || !data || data.method !== "totp") return toast.error(t("enable_error"));
    setUri(data.totpURI);
    setSecours(data.backupCodes);
    setQr(await QRCode.toDataURL(data.totpURI, { margin: 1, width: 192 }));
  };

  const confirmer = async () => {
    if (!code) return toast.error(t("code_required"));
    setOccupe(true);
    const { error } = await identiteClient.twoFactor.verifyTotp({ code: code.trim() });
    setOccupe(false);
    if (error) return toast.error(t("code_invalid"));
    setUri(null);
    setQr(null);
    setCode("");
    setMotDePasse("");
    toast.success(t("enabled"));
    onChange();
  };

  const desactiver = async () => {
    if (!motDePasse) return toast.error(t("password_required"));
    setOccupe(true);
    const { error } = await identiteClient.twoFactor.disable({ password: motDePasse });
    setOccupe(false);
    if (error) return toast.error(t("disable_error"));
    setMotDePasse("");
    toast.success(t("disabled"));
    onChange();
  };

  return (
    <SettingItem label={t("label")}>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <span className="text-sm text-muted-foreground">{actif ? t("active") : t("inactive")}</span>
        {uri ? (
          <>
            {qr && <img src={qr} alt="" width={192} height={192} className="rounded border border-border bg-white p-1" />}
            <code className="break-all rounded bg-muted px-2 py-1 text-xs" title={t("setup_instructions")}>{uri}</code>
            {secours && (
              <div title={ts("secours")} className="grid grid-cols-2 gap-1 rounded border border-border p-2 font-mono text-xs">
                {secours.map((c) => <span key={c}>{c}</span>)}
              </div>
            )}
            <Input inputMode="numeric" autoComplete="one-time-code" placeholder={t("verification_code")} value={code} onChange={(e) => setCode(e.target.value)} />
            <Button size="sm" onClick={() => void confirmer()} disabled={occupe}>{t("confirm")}</Button>
          </>
        ) : (
          <>
            <Input type="password" autoComplete="current-password" placeholder={ts("mot_de_passe")} value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} />
            {actif ? (
              <Button size="sm" variant="outline" onClick={() => void desactiver()} disabled={occupe}>{t("disable")}</Button>
            ) : (
              <Button size="sm" onClick={() => void activer()} disabled={occupe}>{ts("activer")}</Button>
            )}
          </>
        )}
      </div>
    </SettingItem>
  );
}

function ClesDAcces() {
  const t = useTranslations("settings.security.socle");
  const [cles, setCles] = useState<Cle[] | null>(null);
  const [occupe, setOccupe] = useState(false);

  const lire = useCallback(async () => {
    const { data } = await identiteClient.passkey.listUserPasskeys();
    setCles((data as Cle[] | null) ?? []);
  }, []);
  useEffect(() => void lire(), [lire]);

  const ajouter = async () => {
    setOccupe(true);
    const res = await identiteClient.passkey.addPasskey({ name: navigator.userAgent.includes("iPhone") ? "iPhone" : undefined });
    setOccupe(false);
    if (res?.error) return toast.error(t("cle_refusee"));
    void lire();
  };

  const retirer = async (id: string) => {
    const { error } = await identiteClient.passkey.deletePasskey({ id });
    if (error) return toast.error(t("cle_refusee"));
    void lire();
  };

  return (
    <SettingItem label={t("cles")}>
      <div className="flex w-full max-w-sm flex-col gap-2">
        {cles?.map((c) => (
          <div key={c.id} className="flex items-center gap-2 text-sm">
            <Fingerprint className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1 truncate">{c.name || t("cle")}</span>
            <button type="button" onClick={() => void retirer(c.id)} title={t("retirer")} className="rounded p-1 text-muted-foreground hover:text-destructive">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button size="sm" variant="outline" onClick={() => void ajouter()} disabled={occupe}>
          {occupe ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Fingerprint className="mr-2 h-4 w-4" />}
          {t("ajouter_cle")}
        </Button>
      </div>
    </SettingItem>
  );
}

function CompteGoogle() {
  const t = useTranslations("settings.security.socle");
  // L'identifiant du compte Google lié, s'il y en a un.
  const [lie, setLie] = useState<string | null | undefined>(undefined);

  const lire = useCallback(async () => {
    const { data } = await identiteClient.listAccounts();
    setLie((data as Array<{ providerId: string; accountId: string }> | null)?.find((c) => c.providerId === "google")?.accountId ?? null);
  }, []);
  useEffect(() => void lire(), [lire]);

  const lier = async () => {
    await identiteClient.linkSocial({ provider: "google", callbackURL: window.location.pathname + window.location.search });
  };

  const delier = async () => {
    if (!lie) return;
    const { error } = await identiteClient.unlinkAccount({ accountId: lie });
    if (error) return toast.error(t("google_refuse"));
    void lire();
  };

  return (
    <SettingItem label={t("google")}>
      {lie === undefined ? (
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      ) : lie ? (
        <Button size="sm" variant="outline" onClick={() => void delier()}>{t("delier")}</Button>
      ) : (
        <Button size="sm" onClick={() => void lier()}>{t("lier")}</Button>
      )}
    </SettingItem>
  );
}
