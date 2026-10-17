import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { leRecueilDeLaMatiere, lesRecueils } from '@/lib/lms/temoignages';
import { ANNEES } from '@/lib/__tests__/fixtures/temoignages';

/** **Les témoignages d'une matière** (0.39, 0.60) : *Entrer* et une section par année, puis une carte par planche. */
vi.mock('katex/dist/katex.min.css', () => ({}));
vi.mock('@/components/lms/editeur/editeur.css', () => ({}));
const push = vi.fn();
vi.mock('@/i18n/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('next-intl', () => ({ useLocale: () => 'fr', useTranslations: () => (k: string, v?: Record<string, unknown>) => (v ? `${k}:${JSON.stringify(v)}` : k) }));
const recueil = leRecueilDeLaMatiere(lesRecueils(ANNEES), 'mathematiques')!;
vi.mock('@/lib/browser-navigation', () => ({
  apiFetch: vi.fn(async (url: string) =>
    url.includes('/encadres')
      ? new Response('{}', { status: 404 })
      : new Response(JSON.stringify({ ...recueil, documents: { '2025/n4': 'lms:n4' } }), { headers: { 'Content-Type': 'application/json' } })
  ),
}));

import { amorceDe, LmsTemoignages, trouveeParLaRecherche, valeursDuFiltre } from '../lms-temoignages';

describe('les témoignages de mathématiques', () => {
  beforeEach(() => push.mockReset());

  it("s'ouvrent sur Entrer, puis l'avant-propos de chaque année et ses contributeurs ; Entrer mène aux planches", async () => {
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre={false} />);
    const titre = await screen.findByText('Retour sur les oraux X–ENS 2026 — Filière MP');
    expect(screen.getByText('temoignages_entrer').compareDocumentPosition(titre) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('BAKHOUYA Mehdi — Lycée Louis-le-Grand')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/@gmail/);
    fireEvent.click(screen.getByText('temoignages_entrer'));
    expect(push).toHaveBeenCalledWith('/mur/temoignages/mathematiques/planches');
  });

  it('une carte par planche, son énoncé rendu, ses témoignages repliés, puis ses chapitres', async () => {
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(3));
    // Sans IntersectionObserver (jsdom), chaque carte se rend aussitôt.
    await waitFor(() => expect(document.querySelectorAll('.katex').length).toBeGreaterThan(2));
    const temoignages = document.querySelectorAll('details.callout[data-callout="temoignage"]');
    expect(temoignages).toHaveLength(3);
    expect([...temoignages].every((d) => !d.hasAttribute('open'))).toBe(true);
    expect(screen.getAllByText('Topologie des espaces vectoriels normés').length).toBeGreaterThan(0);
    const carte = document.querySelector('article')!;
    expect(carte.lastElementChild?.tagName).toBe('UL');
  });

  it("un clic sur un chapitre filtre sur lui ; la recherche trouve dans l'énoncé, sans accents", async () => {
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(3));
    const attendues = recueil.planches.filter((p) => p.fiche.chapitres.includes('Variables aléatoires discrètes')).length;
    fireEvent.click(screen.getAllByText('Variables aléatoires discrètes')[0]);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(attendues));
    fireEvent.change(screen.getByPlaceholderText('rechercher'), { target: { value: 'esperance conditionnelle' } });
    const trouvees = recueil.planches.filter((p) => p.fiche.chapitres.includes('Variables aléatoires discrètes') && trouveeParLaRecherche(p, 'esperance conditionnelle'));
    expect(trouvees.length).toBeGreaterThan(0);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(trouvees.length));
  });

  it("l'année se filtre", async () => {
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(3));
    expect(valeursDuFiltre(recueil.planches).filter((f) => f.critere === 'annee').map((f) => f.valeur)).toEqual(['2026', '2025']);
  });

  it("la carte d'une planche posée dans Files s'ouvre dans l'éditeur (0.61)", async () => {
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre />);
    await waitFor(() => expect(document.querySelectorAll('article')).toHaveLength(3));
    const menus = screen.getAllByLabelText('annonce_menu');
    expect(menus).toHaveLength(1);
    fireEvent.click(menus[0]);
    fireEvent.click(screen.getByText('programmes_voir_dans_l_editeur'));
    expect(push).toHaveBeenCalledWith('/lms/editeurs/markdown?doc=lms%3An4');
  });

  it("un avant-propos long s'ouvre sur ses premiers paragraphes ; Continuer montre le reste", async () => {
    const texte = recueil.annees[0].avantPropos!.texte;
    const amorce = amorceDe(texte)!;
    expect(amorce.length).toBeLessThan(texte.length);
    expect(texte.startsWith(amorce)).toBe(true);
    expect(amorceDe('Court.')).toBeNull();
    render(<LmsTemoignages matiere="mathematiques" accueil="/mur/temoignages/mathematiques" entre={false} />);
    await screen.findByText('Retour sur les oraux X–ENS 2026 — Filière MP');
    const fin = texte.split(/\n\s*\n/).at(-1)!.slice(0, 30);
    expect(document.body.textContent).not.toContain(fin);
    fireEvent.click(screen.getAllByText('temoignages_continuer')[0]);
    await waitFor(() => expect(document.body.textContent).toContain(fin));
    // Les contributeurs restent à l'écran, hors de l'amorce.
    expect(screen.getByText('BAKHOUYA Mehdi — Lycée Louis-le-Grand')).toBeTruthy();
  });
});
