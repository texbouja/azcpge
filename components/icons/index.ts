/**
 * **Les icônes, au chemin de l'amont** (chantier 0.41, lot 6). Bulwark 1.11
 * a fait de `@/components/icons` le module de ses icônes, sous les noms de
 * Lucide, avec les dessins de Tabler. Le socle garde Lucide (0.41, § 3) : ce
 * module rend les mêmes noms, depuis `lucide-react`. Le code repris de
 * l'amont s'y branche tel quel ; les écrans du socle importent toujours
 * `lucide-react` directement.
 */
export * from 'lucide-react';
// Ce que Lucide n'a pas (0.64).
export { IconePdf, IconePdfPleine } from './icone-pdf';
export type { LucideIcon as AppIcon, LucideProps as AppIconProps } from 'lucide-react';
