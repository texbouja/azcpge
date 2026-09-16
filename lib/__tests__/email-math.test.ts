import { describe, expect, it } from "vitest";

import { KATEX_EMAIL_CSS, renderMathInEmailHtml } from "@/lib/email-math";
import { sanitizeEmailHtml } from "@/lib/email-sanitization";

describe("renderMathInEmailHtml", () => {
  it("renders our own inline-math markers to KaTeX HTML", () => {
    const html = '<p>E = <span data-type="inline-math" data-latex="mc^2"></span></p>';
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).toContain('class="katex"');
    expect(out).not.toContain("data-latex");
  });

  it("renders block-math markers in display mode, wrapped in a block", () => {
    const html = '<div data-type="block-math" data-latex="\\int_0^1 x^2 \\, dx"></div>';
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).toContain("katex-display");
    expect(out).toMatch(/^<div class="katex-block-wrap">/);
  });

  it("renders single-dollar inline math but leaves currency untouched", () => {
    const html = "<p>Le prix est $100$ et l'aire est $x^2$.</p>";
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).toContain('$100$');
    expect(out).toContain("katex");
    expect(out).not.toMatch(/\$x\^2\$/);
  });

  it("renders double-dollar and backslash delimiters", () => {
    const html = "<p>$$E = mc^2$$ plus \\(x+1\\) et \\[y=2\\]</p>";
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).toContain("katex-display");
    expect(out.match(/class="katex"/g)?.length).toBe(3);
  });

  it("keeps verbatim blocks (code) untouched", () => {
    const html = "<pre>a \\frac b $c$</pre><p>$ok$</p>";
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).toContain("<pre>a \\frac b $c$</pre>");
    expect(out).toContain("katex");
  });

  it("does not crash on invalid latex (throwOnError false)", () => {
    const html = "<p>$-\\invalid#{-}$</p>";
    const { html: out, hasMath } = renderMathInEmailHtml(html);

    expect(hasMath).toBe(true);
    expect(out).not.toContain("<script");
  });

  it("never emits script or event handlers on sanitized input", () => {
    // Mirrors the viewer pipeline: DOMPurify runs first, then this transform.
    const dirty = `<p>$\frac{1}{2}$ et \\(x^2\\)</p><script>alert(1)</script><img src=x onerror=alert(1)>`;
    const sanitized = sanitizeEmailHtml(dirty);
    const { html: out } = renderMathInEmailHtml(sanitized);

    expect(out).not.toContain("<script");
    expect(out).not.toMatch(/on\w+=/);
    expect(out).toContain("katex");
  });

  it("short-circuits when the body carries no math", () => {
    const plain = "<p>Bonjour tout le monde.</p>";
    const { html: out, hasMath } = renderMathInEmailHtml(plain);

    expect(hasMath).toBe(false);
    expect(out).toBe(plain);
  });
});

describe("KATEX_EMAIL_CSS", () => {
  it("serves fonts from our own origin", () => {
    expect(KATEX_EMAIL_CSS).toContain("url(/katex/fonts/");
    expect(KATEX_EMAIL_CSS).not.toContain("url(fonts/");
  });
});