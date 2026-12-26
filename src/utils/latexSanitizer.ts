/**
 * Utility functions for sanitizing, repairing, and formatting LaTeX expressions
 * and scientific unit representations returned by AI models or user inputs.
 */

// Common LaTeX keywords that may have lost their backslashes during JSON serialization
const LATEX_KEYWORDS = [
  "approx", "bar", "partial", "left", "right", "frac", "dfrac", "cfrac",
  "tau", "theta", "alpha", "beta", "gamma", "delta", "Delta", "omega", "Omega", "pi",
  "int", "dot", "ddot", "hat", "tilde", "sum", "prod", "sqrt", "qquad",
  "mathcal", "cos", "sin", "tan", "log", "ln", "exp", "sinh", "cosh", "tanh",
  "lim", "det", "div", "grad", "curl", "text", "mathrm", "mathbf", "mathit",
  "cases", "begin", "end", "matrix", "pmatrix", "vmatrix", "bmatrix", "aligned",
  "infty", "rightarrow", "Rightarrow", "times", "cdot", "leq", "geq", "le", "ge",
  "neq", "ne", "pm", "mp", "operatorname", "subset", "subseteq", "notin",
  "rho", "mu", "lambda", "sigma", "phi", "Phi", "Psi", "psi"
];

/**
 * Normalizes Unicode characters and mathematical symbols to standard LaTeX equivalents
 */
export function normalizeUnicodeMath(str: string): string {
  if (!str) return str;

  return str
    // Repair control characters resulting from JSON single-backslash escapes
    // Form feed (\x0c / \u000c) -> was \f (e.g. \frac)
    .replace(/\u000c\s*rac\b/gi, "\\frac")
    .replace(/\u000c\s*([a-zA-Z])/g, "\\f$1")
    .replace(/\u000c/g, "\\frac")
    // Backspace (\x08 / \u0008) -> was \b (e.g. \bar, \begin, \beta)
    .replace(/\u0008\s*ar\b/gi, "\\bar")
    .replace(/\u0008\s*egin\b/gi, "\\begin")
    .replace(/\u0008\s*eta\b/gi, "\\beta")
    .replace(/\u0008\s*matrix\b/gi, "\\bmatrix")
    .replace(/\u0008/g, "")
    // Tab (\x09 / \t) when followed by LaTeX words
    .replace(/\t\s*au\b/gi, "\\tau")
    .replace(/\t\s*heta\b/gi, "\\theta")
    .replace(/\t\s*imes\b/gi, "\\times")
    .replace(/\t\s*ext\b/gi, "\\text")
    .replace(/\t\s*an\b/gi, "\\tan")
    // Carriage return (\x0d / \r) when followed by LaTeX words
    .replace(/\r\s*ight\b/gi, "\\right")
    .replace(/\r\s*ho\b/gi, "\\rho")
    .replace(/\r\s*m\b/gi, "\\mathrm")
    // Newline (\x0a / \n) when followed by LaTeX words
    .replace(/\n\s*eq\b/gi, "\\neq")
    .replace(/\n\s*abla\b/gi, "\\nabla")
    // Orphaned "rac{" or "rac " without backslash
    .replace(/(?<![a-zA-Z\\])\brac\s*\{/gi, "\\frac{")
    .replace(/(?<![a-zA-Z\\])\brac\s+([0-9a-zA-Z])/gi, "\\frac $1")
    // Standard Unicode replacements
    .replace(/\u2212/g, "-") // Unicode minus sign
    .replace(/–|—/g, "-") // En-dash and em-dash in math
    .replace(/·/g, " \\cdot ") // Middle dot
    .replace(/×/g, " \\times ") // Multiplication sign
    .replace(/≈/g, " \\approx ") // Almost equal
    .replace(/≠/g, " \\neq ") // Not equal
    .replace(/≥/g, " \\ge ") // Greater than or equal
    .replace(/≤/g, " \\le ") // Less than or equal
    .replace(/→/g, " \\to ") // Right arrow
    .replace(/⇒/g, " \\Rightarrow ") // Double right arrow
    .replace(/∂/g, " \\partial ") // Partial derivative symbol
    .replace(/Δ/g, " \\Delta ") // Delta
    .replace(/τ/g, " \\tau ") // Tau
    .replace(/θ/g, " \\theta ") // Theta
    .replace(/ω/g, " \\omega ") // Omega
    .replace(/π/g, " \\pi ") // Pi
    .replace(/∞/g, " \\infty ") // Infinity
    .replace(/°C/g, "^\\circ\\text{C}") // Degree Celsius
    .replace(/ºC/g, "^\\circ\\text{C}")
    .replace(/º/g, "^\\circ");
}

/**
 * Converts a raw, mixed, or semi-formatted unit string (e.g. "m^3", "m^3/min", "m^2.5/s", "kJ/(kg.K)", "L/(mol.min)")
 * into a pristine KaTeX unit expression.
 */
export function formatUnitToLatex(unitStr?: string): string {
  if (!unitStr) return "";
  let u = unitStr.trim();
  if (!u) return "";

  // 1. Normalize Unicode symbols and characters in unit
  u = normalizeUnicodeMath(u);

  // 2. Remove redundant multiple backslashes (e.g. \\cdot -> \cdot, \\text -> \text)
  u = u.replace(/\\\\+/g, "\\");

  // 3. Strip any outer quotation marks or math delimiters if present
  u = u.replace(/^["'`$]+|["'`$]+$/g, "").trim();

  // 4. If already cleanly formatted and balanced, verify braces
  const openBraces = (u.match(/\{/g) || []).length;
  const closeBraces = (u.match(/\}/g) || []).length;
  if (openBraces !== closeBraces) {
    // Strip malformed braces completely to re-parse
    u = u.replace(/\\text\{([^\}]+)\}/g, "$1").replace(/\\mathrm\{([^\}]+)\}/g, "$1").replace(/[\{\}]/g, "");
  }

  // Strip existing \text{...} and \mathrm{...} wrappers so we have pure tokens
  u = u.replace(/\\text\{([^\}]+)\}/g, "$1");
  u = u.replace(/\\mathrm\{([^\}]+)\}/g, "$1");
  u = u.replace(/\\cdot/g, ".");
  u = u.replace(/\*/g, ".");

  // Split by operators and structural characters: /, (, ), spaces, and dots
  const tokens = u.split(/([\/() ]+|\.+)/);

  const formattedTokens = tokens.map((tok) => {
    if (!tok) return "";
    if (tok === "." || tok.startsWith(".")) return "\\cdot ";
    if (/^[\/() ]+$/.test(tok)) return tok;

    // Check for power (e.g., "m^3", "m^2.5", "min^-1", "s^-1", "kg^2", "K^-1")
    const powMatch = tok.match(/^([A-Za-zÀ-ÿ°º]+)(?:\^([0-9.\-]+|\{[0-9.\-]+\}))?$/);
    if (powMatch) {
      const name = powMatch[1];
      const exponent = powMatch[2] ? powMatch[2].replace(/[{}]/g, "") : null;

      let nameFormatted = `\\text{${name}}`;
      if (name === "°C" || name === "ºC") {
        nameFormatted = "^\\circ\\text{C}";
      }

      if (exponent) {
        return `${nameFormatted}^{${exponent}}`;
      }
      return nameFormatted;
    }

    // Greek letters like \mu or \rho
    if (/^\\[a-zA-Z]+$/.test(tok)) {
      return tok;
    }

    return `\\text{${tok}}`;
  });

  let result = formattedTokens.join("");

  // Clean up any double dot or malformed token combinations
  result = result
    .replace(/\s+/g, " ")
    .replace(/\\cdot\s*\\cdot/g, "\\cdot")
    .replace(/\(\s*\\cdot\s*/g, "(")
    .replace(/\s*\\cdot\s*\)/g, ")")
    .replace(/\/\s*\\cdot\s*/g, "/")
    .replace(/\\cdot\s*\//g, "/")
    .trim();

  return result;
}

/**
 * Formats a physical quantity parameter (Symbol = Value Unit) into standard KaTeX notation.
 */
export function formatParameterExpression(symbol: string, value: string, unit?: string): string {
  // Format symbol (e.g. "C_p", "CA0_RP", "h_RP", "rho", "Ti", "F_in")
  let sym = (symbol || "").trim();

  // If Greek symbol written as plain word
  if (/^(rho|tau|theta|alpha|beta|gamma|Delta|omega|pi|mu|lambda|sigma|phi)$/i.test(sym)) {
    sym = `\\${sym.toLowerCase()}`;
  } else {
    // Format common subscript notations cleanly
    sym = sym
      .replace(/^([A-Z])([a-z0-9]+)_RP$/i, "$1_{$2,\\text{RP}}")
      .replace(/^([A-Za-z]+)_RP$/i, "$1_{\\text{RP}}")
      .replace(/^Cp$/i, "C_p");
  }

  let val = (value || "").trim();
  let unitFormatted = "";

  // Check if val already contains unit inside it (e.g. "4.184 kJ/(kg.K)" or "5 m^3")
  const unitMatch = val.match(/^([-+]?[0-9]*\.?[0-9]+(?:\/[0-9]+)?)\s*([A-Za-z°º].*)$/);
  if (unitMatch && !unit) {
    val = unitMatch[1];
    unitFormatted = formatUnitToLatex(unitMatch[2]);
  } else if (unit) {
    unitFormatted = formatUnitToLatex(unit);
  }

  // Value formatting (clean decimal separator)
  let valClean = val.replace(/,/g, ".");
  // If scientific notation e.g. 1.5e-3 -> 1.5 \times 10^{-3}
  valClean = valClean.replace(/([0-9.]+)e([+-]?[0-9]+)/i, "$1 \\times 10^{$2}");

  if (unitFormatted) {
    return `${sym} = ${valClean}\\ ${unitFormatted}`;
  }

  return `${sym} = ${valClean}`;
}

/**
 * Comprehensive repair function for broken or malformed LaTeX strings
 */
export function repairLatex(expr: string): string {
  if (!expr) return expr;

  let cleaned = normalizeUnicodeMath(expr);

  // 0. Remove multiple duplicate backslashes before delimiters and keywords (e.g. \\{ -> \{, \\cdot -> \cdot, \\frac -> \frac)
  cleaned = cleaned.replace(/\\\\([{}()\[\]])/g, "\\$1");
  cleaned = cleaned.replace(/\\\\left/g, "\\left");
  cleaned = cleaned.replace(/\\\\right/g, "\\right");
  cleaned = cleaned.replace(/\\\\([a-zA-Z]+)/g, "\\$1");

  // Repair Laplace transform operator braces: \mathcal{L}^{-1}\{ ... \} or double-escaped \mathcal{L}^{-1}\\{
  cleaned = cleaned.replace(/\\mathcal\{L\}\^\{-1\}\s*\\\\?\{/g, "\\mathcal{L}^{-1}\\{");
  cleaned = cleaned.replace(/\\mathcal\{L\}\^\{-1\}\s*\{(?!\s*\\left)/g, "\\mathcal{L}^{-1}\\{");
  cleaned = cleaned.replace(/\\mathcal\{L\}\s*\\\\?\{/g, "\\mathcal{L}\\{");

  // Balance \left\{ and \right\} if mismatched:
  const leftBraceCount = (cleaned.match(/\\left\\\{/g) || []).length;
  const rightBraceCount = (cleaned.match(/\\right\\\}/g) || []).length;
  if (leftBraceCount !== rightBraceCount) {
    // If unbalanced, convert \left\{ to standard \{ and \right\} to \} to prevent KaTeX fatal ParseError
    cleaned = cleaned.replace(/\\left\\\{/g, "\\{").replace(/\\right\\\}/g, "\\}");
  }

  // 1. Repair nested or malformed \text{ ...^... } units (e.g. \text{ m^3} -> \text{m}^3)
  cleaned = cleaned.replace(/\\text\{\s*([a-zA-Z]+)\^([0-9.\-]+)\s*\}/g, "\\text{$1}^{$2}");
  cleaned = cleaned.replace(/\\text\{\s*([a-zA-Z]+)\^([0-9.\-]+)\/([a-zA-Z]+)\s*\}/g, "\\text{$1}^{$2}/\\text{$3}");
  cleaned = cleaned.replace(/\\text\{\s*([a-zA-Z]+)\/([a-zA-Z]+)\s*\}/g, "\\text{$1}/\\text{$2}");
  cleaned = cleaned.replace(/\\text\{\s*([^\}]+)\s*\}/g, "\\text{$1}");

  // 2. Repair concatenated partial derivative tokens like "fracpartialfpartialCA" or "fracpartialfpartialC A0"
  cleaned = cleaned.replace(
    /(?<!\\)\bfrac\s*partial\s*([a-zA-Z])\s*partial\s*([a-zA-Z0-9_\^\*]+(?:\s+[a-zA-Z0-9_\^\*]+)?)/g,
    "\\frac{\\partial $1}{\\partial $2}"
  );
  cleaned = cleaned.replace(
    /\\frac\s*partial\s*([a-zA-Z])\s*partial\s*([a-zA-Z0-9_\^\*]+)/g,
    "\\frac{\\partial $1}{\\partial $2}"
  );
  cleaned = cleaned.replace(
    /(?<!\\)\bpartial\s*([a-zA-Z])\s*partial\s*([a-zA-Z0-9_\^\*]+)/g,
    "\\frac{\\partial $1}{\\partial $2}"
  );

  // 3. Repair fractions without braces like "fracQV" -> "\frac{Q}{V}" or "frac{Q}{V}", and orphaned "rac{"
  cleaned = cleaned.replace(/(?<![a-zA-Z\\])\brac\s*\{/gi, "\\frac{");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*\{/gi, "\\frac{");
  cleaned = cleaned.replace(/(?<!\\)\dfrac\s*\{/gi, "\\dfrac{");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*([A-Z])\s*([A-Z])\b/g, "\\frac{$1}{$2}");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*([A-Za-z0-9])\s*([A-Za-z0-9])\b/g, "\\frac{$1}{$2}");

  // 4. Repair missing backslashes for all known LaTeX keywords
  const keywordsPattern = LATEX_KEYWORDS.join("|");
  
  // Attached to variables (e.g. "approxG" -> "\approx G", "partialf" -> "\partial f", "frac1" -> "\frac 1")
  const attachedRegex = new RegExp(`(?<!\\\\)\\b(${keywordsPattern})([A-Za-z0-9_])`, "g");
  cleaned = cleaned.replace(attachedRegex, "\\$1 $2");

  // Standalone keywords (e.g. "approx" -> "\approx", "partial" -> "\partial", "frac" -> "\frac")
  const standaloneRegex = new RegExp(`(?<!\\\\)\\b(${keywordsPattern})\\b`, "g");
  cleaned = cleaned.replace(standaloneRegex, "\\$1");

  // 5. Fix specific delimiters that might have lost backslashes
  cleaned = cleaned.replace(/(?<!\\)left\s*([(\[{|.\\])/g, "\\left$1");
  cleaned = cleaned.replace(/(?<!\\)right\s*([)\]}|.\\])/g, "\\right$1");

  // 6. Fix common math expression issues
  // Fix "dC_A/dt" or "dCA/dt" inside math expressions to "\frac{dC_A}{dt}"
  cleaned = cleaned.replace(/\bd([A-Za-z]+)\s*\/\s*dt\b/g, "\\frac{d$1}{dt}");
  cleaned = cleaned.replace(/\bd\s*([A-Za-z]+)\s*\/\s*dx\b/g, "\\frac{d$1}{dx}");

  // Fix subscripts with space like "C A0" -> "C_{A0}" or "C as" -> "C_{as}"
  cleaned = cleaned.replace(/\bC\s+([A-Z0-9]+)\b/g, "C_{$1}");

  // Fix common Greek letters that lost backslash
  cleaned = cleaned.replace(/(?<!\\)\btau\b/g, "\\tau");
  cleaned = cleaned.replace(/(?<!\\)\bDelta\b/g, "\\Delta");

  return cleaned;
}

/**
 * Automatically wraps unbracketed mathematical formulas inside an explanation string with $ ... $
 * so KaTeX can render them properly instead of displaying raw formula text.
 */
export function autoWrapMathInText(text: string): string {
  if (!text) return text;

  let processed = normalizeUnicodeMath(text);
  processed = processed.replace(/\\\\([{}()\[\]])/g, "\\$1");
  processed = processed.replace(/\\\\left/g, "\\left").replace(/\\\\right/g, "\\right");

  // If text already has properly balanced $ or $$, sanitize ONLY the inside of those blocks
  if (processed.includes("$")) {
    return processed.replace(/\$([^\$]+)\$/g, (_, inner) => {
      return `$${repairLatex(inner)}$`;
    });
  }

  // Wrap specific math entities (Laplace operators, fractions, derivatives, explicit equalities)
  const tokenRegex = /(\\mathcal\{L\}\^\{-1\}\s*\\?\{[^}]+\}\s*=\s*[^.,;]+|\\mathcal\{L\}\s*\\?\{[^}]+\}\s*=\s*[^.,;]+|\\frac\{[^}]+\}\{[^}]+\}|\\left[([{|.].*?\\right[)\]}|.]|f\([A-Za-z0-9_,\s]+\)\s*=\s*[^.,;]+|\\frac\{\\partial[^}]*\}\{\\partial[^}]*\}\s*=\s*[^.,;]+|\b[A-Za-z]+(?:\^|\_)[A-Za-z0-9\*]+\b|\b\w+\s*=\s*[-+]?[A-Za-z0-9_\\{}\/()+\-*^\s]+\b(?=[.,;]|\s|$))/g;

  processed = processed.replace(tokenRegex, (match) => {
    // If it's pure word without math symbols, ignore
    if (!/[=\\\/_^\(\)\+\-\*]/.test(match)) return match;
    const trimmed = match.trim();
    if (trimmed.startsWith("$") && trimmed.endsWith("$")) return trimmed;
    return `$${repairLatex(trimmed)}$`;
  });

  return processed;
}
