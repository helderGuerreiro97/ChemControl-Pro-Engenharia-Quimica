import React from "react";
import katex from "katex";
import { repairLatex, autoWrapMathInText, normalizeUnicodeMath } from "../utils/latexSanitizer";

interface MathTextProps {
  math: string;
  block?: boolean;
  className?: string;
}

interface MathSegment {
  text: string;
  isMath: boolean;
  isBlock: boolean;
}

function parseMixedText(input: string): MathSegment[] {
  const segments: MathSegment[] = [];
  // Matches $$...$$ (block) and $...$ (inline)
  const regex = /(\$\$([\s\S]*?)\$\$)|(\$([\s\S]*?)\$)/g;
  let match;
  let lastIndex = 0;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      segments.push({
        text: input.substring(lastIndex, match.index),
        isMath: false,
        isBlock: false,
      });
    }

    if (match[1]) {
      // Block math $$...$$
      segments.push({
        text: match[2].trim(),
        isMath: true,
        isBlock: true,
      });
    } else if (match[3]) {
      // Inline math $...$
      segments.push({
        text: match[4].trim(),
        isMath: true,
        isBlock: false,
      });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    segments.push({
      text: input.substring(lastIndex),
      isMath: false,
      isBlock: false,
    });
  }

  return segments;
}

function isLikelyPlainText(str: string): boolean {
  if (!str) return true;

  // 1. Temporarily strip standard LaTeX \text{...} blocks and command names
  let cleaned = str.replace(/\\text\{([^\}]+)\}/g, " ");
  cleaned = cleaned.replace(/\\[A-Za-z]+/g, " ");

  // 2. Extract alphabetical words
  const words = cleaned.match(/[A-Za-zÀ-ÿ]+/g) || [];

  const mathKeywords = new Set([
    "frac", "dfrac", "cfrac", "tau", "theta", "alpha", "beta", "gamma", "delta", "Delta", "omega", "Omega", "pi", 
    "int", "dot", "ddot", "hat", "tilde", "sum", "prod", "sqrt", "partial", "left", 
    "right", "quad", "qquad", "mathcal", "approx", "cos", "sin", "tan", "log", "ln", 
    "exp", "sinh", "cosh", "tanh", "lim", "det", "div", "grad", "curl", "bar", "text", 
    "cases", "begin", "end", "matrix", "pmatrix", "vmatrix", "bmatrix", "align", "aligned",
    "infty", "to", "rightarrow", "times", "le", "ge", "ne", "eq",
    "laplace", "L", "s", "t", "d", "dt", "dx", "dy", "du", "dv", "dw", "dz",
    "cdot", "mathrm", "mathbf", "mathit", "mathsf", "mathtt"
  ]);

  const commonPtWords = new Set([
    "de", "do", "da", "no", "na", "em", "para", "com", "por", "uma", "um", "seja", "como", 
    "passo", "resposta", "termo", "termos", "resultado", "aplicando", "obtemos", "temos", 
    "onde", "regime", "original", "substituindo", "valores", "obtidos", "derivando", "modelo", 
    "massa", "energia", "isolar", "tempo", "ganho", "ganhos", "estáticos", "trigonométricos", 
    "hiperbólicos", "cosseno", "seno", "degrau", "rampa", "exponencial", "tabela", "estudo", 
    "desvio", "bloco", "blocos", "reator", "tanque", "temperatura", "concentração", "sistema", 
    "processo", "controle", "laplace", "série", "taylor", "acúmulo", "geração", "consumo", 
    "inicial", "fatoração", "denominador", "numerador", "frações", "parciais", "soma", "que", 
    "porque", "pois", "portanto", "contudo", "entretanto", "mas", "porém", "todavia", "assim", 
    "então", "também", "este", "esta", "esse", "essa", "aquele", "aquela", "são", "equação",
    "equações", "diferencial", "diferenciais", "função", "funções", "vazão", "variável",
    "variáveis", "diagrama", "consiste", "entrada", "entradas", "saída", "saídas", "permanente",
    "estacionário", "linear", "transferência", "dividindo", "divisão", "fração", "fatorar",
    "determinado", "anterior", "apresenta", "sob", "forma", "estritamente", "demonstrar",
    "rigorosa", "definimos", "estado", "calculando", "derivadas", "primeira", "ordem",
    "jacobianos", "correspondem", "inclinação", "expansão", "percebe", "constantes", "dependem",
    "ponto", "operação", "desse", "modo", "resulta", "própria", "exata", "sabemos", "inversa",
    "utilizando", "clássica", "transformadas", "constante", "sobre", "quadrático", "implica",
    "consultando", "novamente", "identificamos", "representa", "segundo", "primeiro", "dando"
  ]);

  let substantialWordCount = 0;
  let hasPtWord = false;

  for (const word of words) {
    const lowerWord = word.toLowerCase();
    
    if (commonPtWords.has(lowerWord)) {
      hasPtWord = true;
    }

    if (lowerWord.length >= 3 && !mathKeywords.has(lowerWord)) {
      substantialWordCount++;
    }
  }

  // If the string clearly contains natural Portuguese language, it is explanation text
  if (hasPtWord || substantialWordCount >= 2) {
    return true;
  }

  // If it has backslashes with known math commands, it is math
  if (/\\(frac|partial|left|right|tau|Delta|theta|approx|cdot|times|begin|int|sum|sqrt|text|mathrm|mathbf|quad|alpha|beta|gamma|omega|pi|to|Rightarrow|le|ge|neq|pm|circ)\b/.test(str)) {
    return false;
  }

  // If it looks like a parameter assignment (e.g. "V = 5 m^3" or "c = 0.4 m^2.5/s"), it is math
  if (/^[A-Za-z0-9_\*\^\{\}\(\)]+\s*=\s*[-+]?[0-9]/.test(str.trim())) {
    return false;
  }

  if (/[\{\}\\\^_\=\+\-\*\/]/.test(str)) {
    return false;
  }

  return true;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderKatexSafe(latex: string, isBlock: boolean): string {
  let repaired = repairLatex(latex);

  try {
    let rendered = katex.renderToString(repaired, {
      displayMode: isBlock,
      throwOnError: false,
      trust: false,
    });

    // If KaTeX rendered with an internal error (displays in red with katex-error class), heal and retry
    if (rendered.includes("katex-error")) {
      // Healing step 1: Fix Laplace transform curly braces and convert to brackets if mismatched
      let healed = repaired
        .replace(/\\mathcal\{L\}\^\{-1\}\s*\\\\?\{/g, "\\mathcal{L}^{-1}\\left[")
        .replace(/\\mathcal\{L\}\^\{-1\}\s*\\?\{/g, "\\mathcal{L}^{-1}\\left[")
        .replace(/\\mathcal\{L\}\s*\\\\?\{/g, "\\mathcal{L}\\left[")
        .replace(/\\left\\\{/g, "\\left[")
        .replace(/\\right\\\}/g, "\\right]")
        .replace(/\\\{/g, "[")
        .replace(/\\\}/g, "]");

      let healedRender = katex.renderToString(healed, {
        displayMode: isBlock,
        throwOnError: false,
        trust: false,
      });

      if (!healedRender.includes("katex-error")) {
        return healedRender;
      }

      // Healing step 2: Escape loose underscores and clean delimiters
      healed = healed.replace(/(?<!\\)_/g, "\\_");
      healedRender = katex.renderToString(healed, {
        displayMode: isBlock,
        throwOnError: false,
        trust: false,
      });

      if (!healedRender.includes("katex-error")) {
        return healedRender;
      }

      // Healing step 3: Clean textual fallback without raw red error markup
      const safeText = escapeHtml(
        repaired
          .replace(/\\mathcal\{L\}\^\{-1\}/g, "L⁻¹")
          .replace(/\\mathcal\{L\}/g, "L")
          .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
          .replace(/\\([a-zA-Z]+)/g, "$1")
          .replace(/[{}]/g, "")
      );
      return `<span class="font-sans text-xs md:text-sm font-medium text-slate-800">${safeText}</span>`;
    }

    return rendered;
  } catch (err) {
    console.warn("KaTeX non-fatal render warning:", latex, err);
    return `<span class="font-sans text-xs md:text-sm font-medium text-slate-800">${escapeHtml(latex)}</span>`;
  }
}

export default function MathText({ math, block = false, className = "" }: MathTextProps) {
  if (!math) return null;

  // First normalize and auto-wrap math if it's text containing mathematical expressions
  let processed = normalizeUnicodeMath(math);

  // If it does not have $ signs, check if it's a text with embedded formulas
  if (!processed.includes("$")) {
    if (isLikelyPlainText(processed)) {
      // Auto-wrap math formulas found in Portuguese explanation text
      const wrapped = autoWrapMathInText(processed);
      if (wrapped.includes("$")) {
        processed = wrapped;
      } else {
        return <span className={className}>{processed}</span>;
      }
    } else {
      // Pure mathematical equation without $, render directly via KaTeX
      const html = renderKatexSafe(processed, block);
      if (block) {
        return (
          <div
            className={`block my-2 w-full max-w-full overflow-x-auto whitespace-nowrap text-center py-1.5 ${className}`}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      }
      return (
        <span
          className={`inline-block ${className}`}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      );
    }
  }

  // Split string into text and math segments ($...$ or $$...$$)
  const segments = parseMixedText(processed);

  return (
    <span className={className}>
      {segments.map((segment, index) => {
        if (segment.isMath) {
          const html = renderKatexSafe(segment.text, segment.isBlock);
          if (segment.isBlock) {
            return (
              <div
                key={index}
                className="block my-2 w-full max-w-full overflow-x-auto whitespace-nowrap text-center py-1.5"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            );
          }
          return (
            <span
              key={index}
              className="inline-block px-0.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } else {
          return <span key={index}>{segment.text}</span>;
        }
      })}
    </span>
  );
}
