"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { REGLAGES_REFUSES } from "@/stores/settings-store";
import { toast } from "@/stores/toast-store";

/** azcpge (0.01.2, lot 4) : un enregistrement des réglages refusé par le serveur se dit. */
export function ReglagesRefuses() {
  const t = useTranslations("settings");
  useEffect(() => {
    const dire = () => toast.error(t("reglages_refuses"));
    window.addEventListener(REGLAGES_REFUSES, dire);
    return () => window.removeEventListener(REGLAGES_REFUSES, dire);
  }, [t]);
  return null;
}
