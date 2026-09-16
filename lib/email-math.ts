import katex from "katex";
import type { KatexOptions } from "katex";
// Pinned, pre-rewritten copy of katex.min.css (see scripts/generate-katex-css.mjs
// and lib/katex-email-css.generated.ts). Imported inline at runtime for the
// email iframe, whose CSP (style-src 'unsafe-inline') refuses external
// stylesheets.
import { KATEX_EMAIL_CSS } from "@/lib/katex-email-css.generated";
import { parseHtmlSafely } from "@/lib/email-sanitization";

export { KATEX_EMAIL_CSS };

export const MATH_INLINE_MARKER = "inline-math";
export const MATH_BLOCK_MARKER = "block-math";

const KATEX_OPTIONS: KatexOptions = {
  output: "html",
  throwOnError: false,
  strict: "ignore",
};

type MathPart = { latex: string; displayMode: boolean } | string;

/**
 * Split one text run into plain segments and math segments. Handles the four
 * delimiter kinds: \[…\] / $$…$$ (display) and \(…\) / $…$ (inline). The
 * single-dollar form is guarded against currency: an opening $ must not be
 * preceded by a digit or $ (so "$100$" stays literal and "$$" is left to its
 * own pattern) nor followed by a digit, and it may not be escaped.
 */
function splitMathDelimiters(text: string): MathPart[] {
  const patterns: Array<{ re: RegExp; display: boolean }> = [
    { re: /\\\[([\s\S]+?)\\\]/g, display: true },
    { re: /\$\$([\s\S]+?)\$\$/g, display: true },
    { re: /\\\(([\s\S]+?)\\\)/g, display: false },
    { re: /(?<![\\$\d])\$(?!\d)([\s\S]+?)\$(?!\d)/g, display: false },
  ];

  const parts: MathPart[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    let best: { index: number; pattern: (typeof patterns)[number]; match: RegExpExecArray } | null = null;
    for (const p of patterns) {
      p.re.lastIndex = cursor;
      const m = p.re.exec(text);
      if (m && (!best || m.index < best.index)) best = { index: m.index, pattern: p, match: m };
    }
    if (!best) break;
    const { index, pattern, match } = best;
    if (index > cursor) parts.push(text.slice(cursor, index));
    parts.push({ latex: match[1].trim(), displayMode: pattern.display });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}

const BLOCK_WRAPPER_OPEN = '<div class="katex-block-wrap">';
const BLOCK_WRAPPER_CLOSE = "</div>";

/**
 * Render one math span to static KaTeX HTML. KaTeX output is inert markup (no
 * scripts, no event handlers); `output: "html"` skips the MathML tree, so the
 * result survives re-sanitizers that forbid <math>.
 */
function renderLatex(latex: string, displayMode: boolean): string {
  const rendered = katex.renderToString(latex, { ...KATEX_OPTIONS, displayMode });
  // KaTeX's display output is the span itself, made block; a bare block
  // <span> can swallow the block that follows it, so wrap it in a div to keep
  // the email's layout rhythm.
  return displayMode ? `${BLOCK_WRAPPER_OPEN}${rendered}${BLOCK_WRAPPER_CLOSE}` : rendered;
}

const SKIPPED_CONTAINERS = new Set(["STYLE", "SCRIPT", "PRE", "CODE", "TEXTAREA"]);

/**
 * Render the LaTeX our own composer marks (`data-type="inline-math"` /
 * `data-type="block-math"` with `data-latex`) **and** the delimiters a third
 * party may have typed directly ($…$, \(…\), $$…$$, \[…\]) to static KaTeX
 * HTML.
 *
 * Run AFTER the email sanitizer: the input is already clean, this transform
 * only replaces inert markers/plain text with KaTeX's own inert markup, and
 * the scriptless email iframe is the only renderer it feeds.
 *
 * @returns Rendered HTML plus whether any math was actually rendered, so the
 *   caller can decide whether to inject the KaTeX stylesheet.
 */
export function renderMathInEmailHtml(html: string): { html: string; hasMath: boolean } {
  if (!html || !/\\|\$|inline-math|block-math/.test(html)) return { html, hasMath: false };

  const doc = parseHtmlSafely(html);
  const body = doc.body;
  if (!body) return { html, hasMath: false };

  let hasMath = false;

  // 1. Our own composer markers — the nodes serialize to an element holding
  // the LaTeX source in data-latex (see components/email/rich-text-editor).
  const markers: Array<[Element, { latex: string; displayMode: boolean }]> = [];
  doc.querySelectorAll(`[data-type="${MATH_INLINE_MARKER}"],[data-type="${MATH_BLOCK_MARKER}"]`).forEach((el) => {
    const latex = el.getAttribute("data-latex")?.trim();
    if (latex) markers.push([el, { latex, displayMode: el.getAttribute("data-type") === MATH_BLOCK_MARKER }]);
  });
  for (const [el, math] of markers) {
    const wrapper = doc.createElement("span");
    wrapper.innerHTML = renderLatex(math.latex, math.displayMode);
    el.replaceWith(...Array.from(wrapper.childNodes));
    hasMath = true;
  }

  // 2. Third-party delimiters in plain text (skip blocks where $ or a
  // backslash has no math meaning: <pre>/<code> verbatim, <style> bodies).
  const textNodes: Text[] = [];
  const walker = doc.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  let current: Node | null = walker.nextNode();
  while (current) {
    const parent = (current as Text).parentElement;
    if (parent && !SKIPPED_CONTAINERS.has(parent.nodeName)) textNodes.push(current as Text);
    current = walker.nextNode();
  }

  for (const textNode of textNodes) {
    const parts = splitMathDelimiters(textNode.data);
    if (parts.length === 1 && typeof parts[0] === "string") continue;

    const fragment = doc.createDocumentFragment();
    for (const part of parts) {
      if (typeof part === "string") {
        if (part) fragment.appendChild(doc.createTextNode(part));
      } else if (part.latex) {
        const span = doc.createElement("span");
        span.innerHTML = renderLatex(part.latex, part.displayMode);
        fragment.appendChild(span);
      }
    }
    textNode.replaceWith(fragment);
    hasMath = true;
  }

  return { html: body.innerHTML, hasMath };
}