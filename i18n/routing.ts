import { defineRouting } from 'next-intl/routing';

// Locale prefix mode can be configured via NEXT_PUBLIC_LOCALE_PREFIX.
// - "never"    (default): /settings - locale from cookie/Accept-Language
// - "always":             /en/settings - locale always in the URL
// - "as-needed":          /settings for default locale, /fr/settings otherwise
// When proxying Bulwark under a sub-path (NEXT_PUBLIC_BASE_PATH), "always" is
// recommended to avoid next-intl rewrite loops caused by locale detection
// conflicting with the proxy's path rewriting.
const localePrefix = (process.env.NEXT_PUBLIC_LOCALE_PREFIX ?? 'never') as
  | 'never'
  | 'always'
  | 'as-needed';

// **La seule liste qui décide** — ce que ce déploiement sert.
//
// L'amont en porte vingt-sept, et `locales/` les garde toutes : ses fichiers
// restent à lui, il les fait vivre à chaque version, et les effacer nous
// vaudrait un conflit `delete/modify` à chaque montée. Ce que nous décidons,
// c'est ce que nous **servons** — et le centre sert le français et l'anglais.
//
// Quatre endroits dérivent d'ici et ne doivent jamais refaire leur propre
// liste : le chargement serveur (`i18n/request.ts`), le chargement client
// (`components/providers/intl-provider.tsx`), le sélecteur de langue
// (`components/ui/language-switcher.tsx`) et la porte des traductions
// (`lib/__tests__/translations.test.ts`). Ils la refaisaient tous, et c'est
// pourquoi une clé de deux mots devait être écrite dans vingt-sept fichiers.
const SUPPORTED_LOCALES = ['en', 'fr'] as const;

// Fallback locale used when the visitor's Accept-Language header does not
// match any supported locale (and no NEXT_LOCALE cookie is set yet). Admins
// set this via NEXT_PUBLIC_DEFAULT_LOCALE at build time to localise greenfield
// deployments without having every user change their preference manually.
const envDefaultLocale = process.env.NEXT_PUBLIC_DEFAULT_LOCALE?.trim();
const resolvedDefaultLocale =
  envDefaultLocale && (SUPPORTED_LOCALES as readonly string[]).includes(envDefaultLocale)
    ? (envDefaultLocale as (typeof SUPPORTED_LOCALES)[number])
    : 'en';

export const routing = defineRouting({
  locales: SUPPORTED_LOCALES,
  defaultLocale: resolvedDefaultLocale,
  localePrefix,
  // **La langue choisie survit au navigateur fermé.** Par défaut, next-intl
  // la garde dans un cookie de session : rouvert, le navigateur repartait de
  // sa propre langue, et la page de connexion s'ouvrait en anglais pour qui a
  // choisi le français (Sadik, 4 oct.). Un an, renouvelé à chaque visite.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 }
});

export const locales = routing.locales;
export const defaultLocale = routing.defaultLocale;
export type Locale = (typeof locales)[number];
