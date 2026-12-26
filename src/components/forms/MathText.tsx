import React, { useEffect, useMemo, useRef } from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

/**
 * Normalizes common missing backslashes for pasted math/physics/chemistry text
 * (e.g. `lim_{x \to 0}` -> `\lim_{x \to 0}`, `sum_{i=1}^n` -> `\sum_{i=1}^n`).
 */
export function normalizeLatexSnippet(raw: string): string {
  let out = raw.trim();
  if (!out) return '';

  // Fix missing leading backslash before common math operators when followed by _, ^, (, {, or space+var
  out = out.replace(
    /(^|[^\\a-zA-Z])(lim|sum|int|iint|iiint|oint|prod|log|ln|exp|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|max|min|sup|inf|det|dim)(?=\s*[_^{ (\\])/g,
    '$1\\$2'
  );

  // Normalize plain Unicode arrows inside math to LaTeX arrows
  out = out.replace(/→/g, '\\to ').replace(/±/g, '\\pm ').replace(/×/g, '\\times ').replace(/÷/g, '\\div ');

  return out.trim();
}

/**
 * Renders a single LaTeX expression directly via katex.render onto a DOM ref
 * (avoids raw HTML string injection).
 */
export const MathFormula: React.FC<MathFormulaProps> = ({
  latex,
  displayMode = false,
  className = '',
}) => {
  const ref = useRef<HTMLSpanElement>(null);
  const normalized = useMemo(() => normalizeLatexSnippet(latex), [latex]);

  useEffect(() => {
    if (!ref.current) return;
    if (!normalized) {
      ref.current.textContent = '';
      return;
    }
    try {
      katex.render(normalized, ref.current, {
        displayMode,
        throwOnError: false,
        strict: false,
        trust: false,
      });
    } catch {
      if (ref.current) {
        ref.current.textContent = latex;
      }
    }
  }, [latex, normalized, displayMode]);

  return <span ref={ref} className={className} />;
};

interface Segment {
  kind: 'text' | 'inline' | 'display';
  value: string;
}

const BARE_LATEX_COMMAND_RE =
  /\\(?:frac|dfrac|tfrac|cfrac|sqrt|lim|sum|int|iint|iiint|oint|prod|begin|end|vec|hat|bar|overline|underline|tilde|dot|ddot|to|rightarrow|leftarrow|leftrightarrow|xrightarrow|xleftarrow|Rightarrow|Leftarrow|Leftrightarrow|rightleftharpoons|uparrow|downarrow|pm|mp|times|div|cdot|leq|geq|neq|approx|equiv|propto|infty|partial|nabla|forall|exists|in|notin|subset|subseteq|cup|cap|setminus|emptyset|mathbb|mathrm|mathbf|mathit|text|ce|AA|alpha|beta|gamma|delta|epsilon|varepsilon|theta|lambda|mu|nu|xi|pi|rho|sigma|tau|phi|varphi|omega|Delta|Sigma|Omega|Gamma|Theta|Lambda|Pi|Phi|Psi|sin|cos|tan|cot|sec|csc|log|ln|exp|degree|circ|angle|triangle|perp|parallel|quad|qquad|left|right|binom|overset|underset)\b/;

const BARE_SCRIPT_RE = /[A-Za-z0-9)\]]\s*[_^]\s*(?:\{[^{}]*\}|[A-Za-z0-9+-])/;

function isBareMathFragment(chunk: string): boolean {
  const trimmed = chunk.trim();
  if (!trimmed) return false;
  if (BARE_LATEX_COMMAND_RE.test(trimmed)) return true;
  if (BARE_SCRIPT_RE.test(trimmed)) return true;
  return false;
}

/**
 * Splits a non-$-delimited text chunk around Khmer Unicode prose and plain English words
 * while capturing full unwrapped LaTeX equations (including operators, braces, =, +, -, etc.).
 */
function parseBareLatexInText(input: string): Segment[] {
  if (!isBareMathFragment(input)) {
    return input ? [{ kind: 'text', value: input }] : [];
  }

  // Split by Khmer runs (never feed Khmer prose into KaTeX)
  const parts = input.split(/([\u1780-\u17FF\u19E0-\u19FF]+(?:[\s.,:;!?؟។៖]*[\u1780-\u17FF\u19E0-\u19FF]+)*)/);
  const segments: Segment[] = [];

  for (const part of parts) {
    if (!part) continue;
    const hasKhmer = /[\u1780-\u17FF\u19E0-\u19FF]/.test(part);
    if (hasKhmer) {
      segments.push({ kind: 'text', value: part });
      continue;
    }

    if (!isBareMathFragment(part)) {
      segments.push({ kind: 'text', value: part });
      continue;
    }

    // Preserve leading/trailing whitespace as text so Khmer spacing stays natural
    const leadMatch = part.match(/^(\s*)/);
    const trailMatch = part.match(/(\s*)$/);
    const lead = leadMatch ? leadMatch[1] : '';
    const trail = trailMatch ? trailMatch[1] : '';
    const core = part.slice(lead.length, part.length - trail.length);

    // Strip simple trailing punctuation like ":" or "?" outside math
    let mathCore = core;
    let suffix = '';
    const punctMatch = core.match(/([?:;។៖]+)$/);
    if (punctMatch && !/\\/.test(punctMatch[1])) {
      mathCore = core.slice(0, -punctMatch[1].length).trimEnd();
      suffix = punctMatch[1];
    }

    // Extract any leading plain English phrase before the LaTeX expression
    // (only when it has >= 2 plain letters words without math operators)
    const envStart = mathCore.search(
      /(?:\\[a-zA-Z]+|\b(?:lim|sum|int|prod|log|ln|sin|cos|tan|cot)\s*[_^{(]|[A-Za-z0-9)\]]\s*[_^]\s*[\{A-Za-z0-9+-])/
    );

    let prefixText = '';
    let formulaText = mathCore;
    if (envStart > 0) {
      const before = mathCore.slice(0, envStart);
      // Keep simple variable/LHS equations like "f(x) = " or "E = " inside math
      const looksLikeProse =
        /\b[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(before) && !/[=+\-*/^_{}()\\]/.test(before);
      if (looksLikeProse) {
        prefixText = before;
        formulaText = mathCore.slice(envStart);
      }
    }

    if (lead) segments.push({ kind: 'text', value: lead });
    if (prefixText) segments.push({ kind: 'text', value: prefixText });
    if (formulaText.trim()) {
      segments.push({ kind: 'inline', value: normalizeLatexSnippet(formulaText) });
    }
    if (suffix) segments.push({ kind: 'text', value: suffix });
    if (trail) segments.push({ kind: 'text', value: trail });
  }

  return segments;
}

function parseMathSegments(input: string): Segment[] {
  const segments: Segment[] = [];
  let i = 0;
  let buffer = '';

  const flushText = () => {
    if (buffer) {
      segments.push(...parseBareLatexInText(buffer));
      buffer = '';
    }
  };

  while (i < input.length) {
    // Check block display math $$...$$
    if (input[i] === '$' && input[i + 1] === '$') {
      const end = input.indexOf('$$', i + 2);
      if (end !== -1) {
        flushText();
        segments.push({ kind: 'display', value: normalizeLatexSnippet(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    // Check inline math $...$
    if (input[i] === '$') {
      const end = input.indexOf('$', i + 1);
      if (end !== -1 && end > i + 1) {
        flushText();
        segments.push({ kind: 'inline', value: normalizeLatexSnippet(input.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    buffer += input[i];
    i++;
  }
  flushText();
  return segments;
}

export function hasLatexMath(text: string): boolean {
  if (!text) return false;
  if (/\$\$[\s\S]+?\$\$|\$[^$]+?\$/.test(text)) return true;
  return isBareMathFragment(text);
}

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders mixed Khmer/English text with embedded $...$, $$...$$, and even
 * unwrapped raw LaTeX equations (Math/Physics/Chemistry) cleanly via KaTeX.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className = '' }) => {
  const segments = useMemo(() => parseMathSegments(text || ''), [text]);

  if (!text) return null;

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === 'display') {
          return (
            <span key={idx} className="block my-1.5 overflow-x-auto">
              <MathFormula latex={seg.value} displayMode />
            </span>
          );
        }
        if (seg.kind === 'inline') {
          return <MathFormula key={idx} latex={seg.value} className="mx-0.5 align-middle" />;
        }
        return <React.Fragment key={idx}>{seg.value}</React.Fragment>;
      })}
    </span>
  );
};
