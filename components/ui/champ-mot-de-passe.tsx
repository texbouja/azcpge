"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { Eye, EyeOff } from "lucide-react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * **Un mot de passe qu'on peut lire avant de l'envoyer** : le champ, et l'œil
 * qui le montre ou le cache — celui de la connexion d'origine, pour tous les
 * champs du socle. L'œil sort de l'ordre de tabulation : on passe du mot de
 * passe au bouton suivant sans s'y arrêter.
 */
export const ChampMotDePasse = React.forwardRef<HTMLInputElement, Omit<InputProps, "type">>(({ className, ...props }, ref) => {
  const t = useTranslations("login");
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input ref={ref} type={visible ? "text" : "password"} className={cn("pe-10", className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
        aria-label={visible ? t("hide_password") : t("show_password")}
        title={visible ? t("hide_password") : t("show_password")}
        tabIndex={-1}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});
ChampMotDePasse.displayName = "ChampMotDePasse";
