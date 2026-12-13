import { forwardRef } from 'react';
import type { LucideIcon, LucideProps } from 'lucide-react';

/**
 * **L'icône d'un PDF** (chantier 0.64) — Lucide n'en a pas. Le dessin du
 * document PDF de Fluent, contour (`IconePdf`) ou plein (`IconePdfPleine`),
 * donné par Sadik ; il prend les props d'une icône Lucide — `className`,
 * `size`, `color` (la couleur du texte par défaut) — et la remplace partout
 * où un fichier PDF se montre.
 */
const TRAITS = [
  'M6.5 11C6.22 11 6 11.22 6 11.5V13.5C6 13.78 6.22 14 6.5 14C6.78 14 7 13.78 7 13.5V13.33H7.33C7.98 13.33 8.5 12.81 8.5 12.17C8.5 11.52 7.98 11 7.33 11H6.5ZM7.33 12.33H7V12H7.33C7.43 12 7.5 12.07 7.5 12.17C7.5 12.26 7.43 12.33 7.33 12.33Z',
  'M12 11.5C12 11.22 12.22 11 12.5 11H13.5C13.78 11 14 11.22 14 11.5C14 11.78 13.78 12 13.5 12H13L13 12.33H13.5C13.78 12.33 14 12.56 14 12.83C14 13.11 13.78 13.33 13.5 13.33H13L13 13.5C13 13.77 12.78 14 12.5 14C12.23 14 12 13.78 12 13.5L12 12.83L12 11.5Z',
  'M9.5 11C9.22 11 9 11.22 9 11.5V13.5C9 13.78 9.22 14 9.5 14H10C10.83 14 11.5 13.33 11.5 12.5C11.5 11.67 10.83 11 10 11H9.5ZM10 13V12C10.28 12 10.5 12.22 10.5 12.5C10.5 12.78 10.28 13 10 13Z',
];
const CONTOUR =
  'M4 4C4 2.9 4.9 2 6 2H10.59C10.98 2 11.37 2.16 11.65 2.44L15.56 6.35C15.84 6.63 16 7.02 16 7.41V9.08C16.58 9.29 17 9.84 17 10.5V14.5C17 15.15 16.58 15.71 16 15.91V16C16 17.1 15.1 18 14 18H6C4.9 18 4 17.1 4 16V15.91C3.42 15.71 3 15.15 3 14.5V10.5C3 9.84 3.42 9.29 4 9.08V4ZM15 8H11.5C10.67 8 10 7.33 10 6.5V3H6C5.45 3 5 3.45 5 4V9H15V8ZM5 16C5 16.55 5.45 17 6 17H14C14.55 17 15 16.55 15 16H5ZM11 3.21V6.5C11 6.78 11.22 7 11.5 7H14.79L11 3.21ZM4.5 10C4.23 10 4 10.22 4 10.5V14.5C4 14.78 4.23 15 4.5 15H15.5C15.77 15 16 14.78 16 14.5V10.5C16 10.22 15.77 10 15.5 10H4.5Z';
const PLEIN = [
  'M10 6.5V2H5.5C4.67 2 4 2.67 4 3.5V9.08C3.42 9.29 3 9.84 3 10.5V14.5C3 15.15 3.42 15.71 4 15.91V16.5C4 17.33 4.67 18 5.5 18H14.5C15.33 18 16 17.33 16 16.5V15.91C16.58 15.71 17 15.15 17 14.5V10.5C17 9.84 16.58 9.29 16 9.08V8H11.5C10.67 8 10 7.33 10 6.5ZM4.5 10H15.5C15.77 10 16 10.22 16 10.5V14.5C16 14.78 15.77 15 15.5 15H4.5C4.23 15 4 14.78 4 14.5V10.5C4 10.22 4.23 10 4.5 10Z',
  'M11 6.5V2.25L15.75 7H11.5C11.22 7 11 6.78 11 6.5Z',
];

function icone(nom: string, dessin: string[]): LucideIcon {
  const Icone = forwardRef<SVGSVGElement, LucideProps>(({ size = 24, color = 'currentColor', className, strokeWidth: _s, absoluteStrokeWidth: _a, ...reste }, ref) => (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 20 20" fill={color} aria-hidden="true" className={className} {...reste}>
      {dessin.map((d) => (
        <path key={d.slice(0, 12)} d={d} />
      ))}
    </svg>
  ));
  Icone.displayName = nom;
  return Icone as unknown as LucideIcon;
}

/** Le dessin du contour (cadre 20 × 20, plein), pour qui rend sans React : l'espace public (0.98). */
export const DESSIN_DU_PDF = [...TRAITS, CONTOUR];

export const IconePdf = icone('IconePdf', DESSIN_DU_PDF);
export const IconePdfPleine = icone('IconePdfPleine', [...TRAITS, ...PLEIN]);
