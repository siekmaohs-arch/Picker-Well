/**
 * Safe recursive-descent math expression evaluator (no eval / no new Function).
 * Supports +, -, *, /, ^, parentheses, implicit multiplication (e.g. 2x, 3(x+1), xsin(x)),
 * variables (x, y), constants (pi, e), and functions (sin, cos, tan, asin, acos, atan,
 * sqrt, abs, ln, log, exp, floor, ceil).
 */

type TokenType = 'number' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';

interface Token {
  type: TokenType;
  value: string;
}

const FUNCTIONS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sqrt',
  'abs',
  'ln',
  'log',
  'exp',
  'floor',
  'ceil',
]);

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

function tokenize(rawExpr: string): Token[] {
  // Strip optional leading "y=" or "z=" or "f(x)="
  const cleaned = rawExpr
    .trim()
    .replace(/^(y|z|f\s*\(\s*x\s*\)|f\s*\(\s*x\s*,\s*y\s*\))\s*=\s*/i, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');

  const raw: Token[] = [];
  let i = 0;

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        num += cleaned[i++];
      }
      raw.push({ type: 'number', value: num });
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let id = '';
      while (i < cleaned.length && /[a-zA-Z]/.test(cleaned[i])) {
        id += cleaned[i++];
      }
      const lower = id.toLowerCase();
      if (FUNCTIONS.has(lower) || CONSTANTS[lower] !== undefined || lower === 'x' || lower === 'y') {
        raw.push({ type: 'ident', value: lower });
      } else {
        // Split implicit single-letter products like "xy" or "ex"
        for (const letter of lower) {
          raw.push({ type: 'ident', value: letter });
        }
      }
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      raw.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (ch === '(') {
      raw.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      raw.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      raw.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    // Skip unknown characters gracefully
    i++;
  }

  // Insert implicit '*' tokens where mathematically implied
  const out: Token[] = [];
  for (let idx = 0; idx < raw.length; idx++) {
    const curr = raw[idx];
    const prev = out[out.length - 1];
    if (prev) {
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !FUNCTIONS.has(prev.value));
      const currStartsValue =
        curr.type === 'number' || curr.type === 'lparen' || curr.type === 'ident';
      if (prevIsValue && currStartsValue) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(curr);
  }
  return out;
}

export type CompiledMathFn = (x: number, y?: number) => number;

export function compileMathExpression(rawExpr: string): CompiledMathFn {
  const tokens = tokenize(rawExpr);
  if (tokens.length === 0) {
    return () => NaN;
  }

  return (x: number, y = 0): number => {
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr(): number {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
        const op = consume().value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    function parseTerm(): number {
      let left = parseUnary();
      while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
        const op = consume().value;
        const right = parseUnary();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    }

    function parseUnary(): number {
      if (peek()?.type === 'op' && peek()!.value === '-') {
        consume();
        return -parseUnary();
      }
      if (peek()?.type === 'op' && peek()!.value === '+') {
        consume();
        return parseUnary();
      }
      return parsePower();
    }

    function parsePower(): number {
      const base = parsePrimary();
      if (peek()?.type === 'op' && peek()!.value === '^') {
        consume();
        const exp = parseUnary();
        return Math.pow(base, exp);
      }
      return base;
    }

    function parsePrimary(): number {
      const tok = peek();
      if (!tok) return NaN;

      if (tok.type === 'number') {
        consume();
        return parseFloat(tok.value);
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseExpr();
        if (peek()?.type === 'rparen') consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        const name = tok.value;
        if (name === 'x') return x;
        if (name === 'y') return y;
        if (CONSTANTS[name] !== undefined) return CONSTANTS[name];

        if (FUNCTIONS.has(name)) {
          let arg = NaN;
          if (peek()?.type === 'lparen') {
            consume();
            arg = parseExpr();
            if (peek()?.type === 'rparen') consume();
          } else {
            arg = parseUnary();
          }
          switch (name) {
            case 'sin':
              return Math.sin(arg);
            case 'cos':
              return Math.cos(arg);
            case 'tan':
              return Math.tan(arg);
            case 'asin':
              return Math.asin(arg);
            case 'acos':
              return Math.acos(arg);
            case 'atan':
              return Math.atan(arg);
            case 'sqrt':
              return Math.sqrt(arg);
            case 'abs':
              return Math.abs(arg);
            case 'ln':
              return Math.log(arg);
            case 'log':
              return Math.log10(arg);
            case 'exp':
              return Math.exp(arg);
            case 'floor':
              return Math.floor(arg);
            case 'ceil':
              return Math.ceil(arg);
          }
        }
      }

      return NaN;
    }

    try {
      const res = parseExpr();
      return Number.isFinite(res) ? res : NaN;
    } catch {
      return NaN;
    }
  };
}

export function formatFormulaLegend(expr: string): string {
  const trimmed = expr.trim();
  if (!trimmed) return '';
  if (/^(y|z|f\s*\()/i.test(trimmed)) return trimmed;
  return `y = ${trimmed}`;
}
