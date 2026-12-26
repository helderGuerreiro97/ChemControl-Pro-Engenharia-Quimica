import express, { Request, Response, NextFunction } from "express";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.ELECTRON_MODE === "1" ? "127.0.0.1" : "0.0.0.0";

// Security headers (keep iframe-compatible — do not set X-Frame-Options)
app.disable("x-powered-by");
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-XSS-Protection", "0");
  next();
});

app.use(express.json({ limit: "1mb" }));

// BYOK (Bring Your Own Key): este servidor NUNCA utiliza nem publica chave API do ambiente ou do criador.
// Cada usuário envia sua própria chave por requisição nos cabeçalhos HTTP abaixo.
type AIProviderId = "gemini" | "openai" | "deepseek" | "groq" | "openrouter";

interface UserAIConfig {
  provider: AIProviderId;
  model: string;
  apiKey: string;
}

const ALLOWED_PROVIDERS: Readonly<Record<AIProviderId, { endpoint?: string; defaultModel: string; label: string }>> = {
  gemini: {
    defaultModel: "gemini-helium",
    label: "Google Gemini",
  },
  openai: {
    endpoint: "https://api.openai.com/v1/chat/completions",
    defaultModel: "gpt-4o-mini",
    label: "OpenAI",
  },
  deepseek: {
    endpoint: "https://api.deepseek.com/chat/completions",
    defaultModel: "deepseek-chat",
    label: "DeepSeek",
  },
  groq: {
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    defaultModel: "llama-3.3-70b-versatile",
    label: "Groq",
  },
  openrouter: {
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    defaultModel: "openai/gpt-4o-mini",
    label: "OpenRouter",
  },
};

function extractUserAIConfig(req: Request): UserAIConfig | null {
  const rawKey = req.header("X-User-AI-Key")?.trim() || "";
  if (!rawKey || rawKey.length > 512) {
    return null;
  }

  const rawProvider = (req.header("X-User-AI-Provider")?.trim().toLowerCase() || "gemini") as AIProviderId;
  const provider: AIProviderId = rawProvider in ALLOWED_PROVIDERS ? rawProvider : "gemini";

  const rawModel = req.header("X-User-AI-Model")?.trim() || "";
  const safeModel =
    rawModel && rawModel.length <= 120 && /^[a-zA-Z0-9._:/-]+$/.test(rawModel)
      ? rawModel
      : ALLOWED_PROVIDERS[provider].defaultModel;

  return {
    provider,
    model: safeModel,
    apiKey: rawKey,
  };
}

function sendMissingKeyError(res: Response) {
  return res.status(401).json({
    code: "USER_API_KEY_REQUIRED",
    error:
      "Nenhuma chave API de IA foi informada. Clique em \"Configurar IA\" no topo da tela e insira sua própria chave.",
  });
}

function sanitizeErrorDetail(raw: string, userApiKey?: string): string {
  let clean = raw || "";
  if (userApiKey && userApiKey.length >= 6) {
    clean = clean.split(userApiKey).join("[oculto]");
  }
  clean = clean
    .replace(/Bearer\s+\S+/gi, "Bearer [oculto]")
    .replace(/\b(sk-[a-zA-Z0-9_-]{8,}|AIza[a-zA-Z0-9_-]{8,}|gsk_[a-zA-Z0-9_-]{8,})\b/g, "[oculto]")
    .replace(/\s+/g, " ")
    .trim();
  return clean.slice(0, 220);
}

function formatFriendlyAIError(
  err: any,
  providerLabel: string,
  userApiKey?: string,
  model?: string
): { status: number; message: string } {
  const rawMsg = err?.message || String(err || "Erro desconhecido");
  const lower = rawMsg.toLowerCase();
  const detail = sanitizeErrorDetail(rawMsg, userApiKey);

  // Safe diagnostic log (never logs API keys)
  console.warn(
    `[AI Proxy] Falha em ${providerLabel} (${model || "default"}) status=${err?.status ?? "n/a"}: ${detail}`
  );

  if (
    err?.status === 402 ||
    lower.includes("insufficient balance") ||
    lower.includes("insufficient_quota") ||
    lower.includes("balance") ||
    lower.includes("credits")
  ) {
    return {
      status: 402,
      message: `Saldo ou créditos insuficientes na sua conta ${providerLabel}. Verifique seu saldo/faturamento no painel do provedor.`,
    };
  }

  if (
    err?.status === 401 ||
    err?.status === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("invalid api key") ||
    lower.includes("incorrect api key") ||
    lower.includes("authentication fails") ||
    lower.includes("unauthorized") ||
    lower.includes("permission_denied")
  ) {
    return {
      status: 401,
      message: `Chave API inválida ou sem permissão em ${providerLabel}. Verifique a chave configurada em "Configurar IA".`,
    };
  }

  if (
    err?.status === 404 ||
    lower.includes("not_found") ||
    lower.includes("model not found") ||
    lower.includes("does not exist")
  ) {
    return {
      status: 404,
      message: `O modelo selecionado (${model || ""}) não foi encontrado em ${providerLabel}. Tente escolher outro modelo em "Configurar IA".`,
    };
  }

  if (
    err?.status === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate limit") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      message: `Limite de requisições ou cota atingida na sua conta ${providerLabel}. Aguarde alguns instantes ou verifique seu plano.`,
    };
  }

  if (err?.status === 503 || lower.includes("503") || lower.includes("unavailable") || lower.includes("demand")) {
    return {
      status: 503,
      message: `O serviço de ${providerLabel} está temporariamente sobrecarregado. Aguarde alguns segundos e tente novamente.`,
    };
  }

  if (lower.includes("abort") || lower.includes("timeout") || err?.name === "AbortError") {
    return {
      status: 504,
      message: `Tempo esgotado ao aguardar resposta de ${providerLabel}. Tente novamente ou use um modelo mais rápido.`,
    };
  }

  if (err?.code === "AI_INVALID_JSON" || err instanceof SyntaxError) {
    return {
      status: 502,
      message: `A resposta de ${providerLabel} não veio em formato JSON válido (possível truncamento ou escape LaTeX inválido). Tente novamente ou alterne para outro modelo.`,
    };
  }

  if (err?.code === "AI_TRUNCATED") {
    return {
      status: 502,
      message: `A resposta de ${providerLabel} foi interrompida por limite de tamanho antes de concluir. Tente simplificar a equação ou escolher outro modelo.`,
    };
  }

  if (err?.code === "AI_EMPTY_RESPONSE") {
    return {
      status: 502,
      message: `${providerLabel} retornou uma resposta vazia. Tente novamente ou selecione outro modelo (ex.: deepseek-chat).`,
    };
  }

  if (err?.status === 400 || err?.status === 422) {
    return {
      status: err.status,
      message: `Requisição rejeitada por ${providerLabel}: ${detail}`,
    };
  }

  if (lower.includes("fetch failed") || lower.includes("enotfound") || lower.includes("econnrefused") || lower.includes("etimedout")) {
    return {
      status: 502,
      message: `Falha de conexão de rede ao acessar ${providerLabel}. Verifique sua internet e tente novamente.`,
    };
  }

  return {
    status: 500,
    message: `Erro ao consultar ${providerLabel}: ${detail}`,
  };
}

// Robust retry helper with exponential backoff for user-supplied Gemini API key
async function generateWithUserGemini(
  userConfig: UserAIConfig,
  contents: string,
  responseSchema?: any,
  retries = 2,
  delay = 800
): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: userConfig.apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const config: Record<string, any> = {};
  if (responseSchema) {
    config.responseMimeType = "application/json";
    config.responseSchema = responseSchema;
  }

  let lastError: any = null;

  for (let i = 0; i < retries; i++) {
    try {
      const response = await ai.models.generateContent({
        model: userConfig.model,
        contents,
        config: Object.keys(config).length > 0 ? config : undefined,
      });
      return response.text || "";
    } catch (error: any) {
      lastError = error;
      const errStr = (error?.message || String(error)).toLowerCase();
      const isTransient =
        errStr.includes("503") ||
        errStr.includes("unavailable") ||
        errStr.includes("demand") ||
        errStr.includes("timeout") ||
        error?.status === 503;

      if (isTransient && i < retries - 1) {
        const backoff = delay * Math.pow(1.5, i);
        await new Promise((resolve) => setTimeout(resolve, backoff));
        continue;
      }
      throw error;
    }
  }

  throw lastError || new Error("Falha ao obter resposta do provedor Gemini.");
}

// OpenAI-compatible chat completions call restricted strictly to allowlisted HTTPS hosts
async function requestOpenAICompatibleOnce(
  userConfig: UserAIConfig,
  prompt: string,
  useJsonMode: boolean,
  expectJson: boolean
): Promise<{ content: string; finishReason?: string }> {
  const providerMeta = ALLOWED_PROVIDERS[userConfig.provider];
  if (!providerMeta.endpoint) {
    throw new Error("Endpoint não suportado para este provedor.");
  }

  const isReasoningModel =
    userConfig.provider === "deepseek" && userConfig.model === "deepseek-reasoner";
  const timeoutMs = isReasoningModel ? 120000 : 90000;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const body: Record<string, any> = {
      model: userConfig.model,
      messages: [
        {
          role: "system",
          content: expectJson
            ? "Você é um professor especializado em Engenharia Química e Controle de Processos. Responda ESTRITAMENTE com um objeto json válido, sem texto fora do json. Duplique todas as barras invertidas do LaTeX dentro das strings json (exemplo: \\\\frac{1}{s})."
            : "Você é um assistente de teste. Responda apenas com OK.",
        },
        { role: "user", content: prompt },
      ],
    };

    if (expectJson) {
      // Garantir limite suficiente para respostas longas em JSON (e raciocínio do DeepSeek Reasoner)
      body.max_tokens = isReasoningModel ? 16384 : 8192;
    }

    if (useJsonMode) {
      body.response_format = { type: "json_object" };
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${userConfig.apiKey}`,
    };

    if (userConfig.provider === "openrouter") {
      headers["X-Title"] = "ChemControl Pro";
    }

    const response = await fetch(providerMeta.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      const apiErr: any = new Error(
        data?.error?.message || data?.message || `HTTP ${response.status}`
      );
      apiErr.status = response.status;
      throw apiErr;
    }

    const choice = data?.choices?.[0];
    const content = typeof choice?.message?.content === "string" ? choice.message.content : "";
    return { content, finishReason: choice?.finish_reason };
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithOpenAICompatible(
  userConfig: UserAIConfig,
  prompt: string,
  expectJson: boolean
): Promise<string> {
  const isDeepSeekReasoner =
    userConfig.provider === "deepseek" && userConfig.model === "deepseek-reasoner";
  const initialJsonMode = expectJson && !isDeepSeekReasoner;

  let result: { content: string; finishReason?: string };
  try {
    result = await requestOpenAICompatibleOnce(userConfig, prompt, initialJsonMode, expectJson);
  } catch (err: any) {
    // Alguns modelos/provedores compatíveis rejeitam response_format=json_object com 400
    if (initialJsonMode && err?.status === 400) {
      result = await requestOpenAICompatibleOnce(userConfig, prompt, false, expectJson);
    } else {
      throw err;
    }
  }

  // Caso conhecido da API DeepSeek: em modo json_object, se o modelo não fechar JSON pode retornar string vazia
  if (expectJson && !result.content.trim() && initialJsonMode && result.finishReason !== "length") {
    result = await requestOpenAICompatibleOnce(userConfig, prompt, false, expectJson);
  }

  if (result.finishReason === "length" && expectJson && !result.content.trim().endsWith("}")) {
    const truncErr: any = new Error("Resposta truncada pelo limite de tokens.");
    truncErr.code = "AI_TRUNCATED";
    throw truncErr;
  }

  if (!result.content.trim()) {
    const emptyErr: any = new Error("O provedor retornou uma resposta vazia.");
    emptyErr.code = "AI_EMPTY_RESPONSE";
    throw emptyErr;
  }

  return result.content;
}

async function callUserAIJson(
  userConfig: UserAIConfig,
  prompt: string,
  geminiSchema: any
): Promise<string> {
  if (userConfig.provider === "gemini") {
    return generateWithUserGemini(userConfig, prompt, geminiSchema);
  }
  return generateWithOpenAICompatible(userConfig, prompt, true);
}

// Health check endpoint (used by desktop Win64x Electron wrapper & monitoring)
app.get("/api/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    app: "ChemControl Pro",
    mode: "byok",
  });
});

// Validate user-supplied AI API key without storing or logging it
app.post("/api/ai/validate", async (req: Request, res: Response) => {
  const userConfig = extractUserAIConfig(req);
  if (!userConfig) {
    return sendMissingKeyError(res);
  }

  const providerLabel = ALLOWED_PROVIDERS[userConfig.provider].label;

  try {
    if (userConfig.provider === "gemini") {
      await generateWithUserGemini(userConfig, "Responda apenas com a palavra: OK", undefined, 1, 300);
    } else {
      await generateWithOpenAICompatible(userConfig, "Responda apenas com a palavra: OK", false);
    }

    return res.json({
      ok: true,
      provider: userConfig.provider,
      model: userConfig.model,
      message: `Conexão validada com sucesso em ${providerLabel} (${userConfig.model}).`,
    });
  } catch (error: any) {
    const friendly = formatFriendlyAIError(error, providerLabel, userConfig.apiKey, userConfig.model);
    return res.status(friendly.status).json({ error: friendly.message });
  }
});

const LATEX_KEYWORDS = [
  "approx", "bar", "partial", "left", "right", "frac", "dfrac", "cfrac",
  "tau", "theta", "alpha", "beta", "gamma", "delta", "Delta", "omega", "Omega", "pi",
  "int", "dot", "ddot", "hat", "tilde", "sum", "prod", "sqrt", "qquad",
  "mathcal", "cos", "sin", "tan", "log", "ln", "exp", "sinh", "cosh", "tanh",
  "lim", "det", "div", "grad", "curl", "text", "mathrm", "mathbf", "mathit",
  "cases", "begin", "end", "matrix", "pmatrix", "vmatrix", "bmatrix", "aligned",
  "infty", "rightarrow", "Rightarrow", "times", "cdot", "leq", "geq", "le", "ge",
  "neq", "ne", "pm", "mp", "operatorname"
];

function normalizeUnicodeMath(str: string): string {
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
    .replace(/\u2212/g, "-")
    .replace(/–|—/g, "-")
    .replace(/·/g, " \\cdot ")
    .replace(/×/g, " \\times ")
    .replace(/≈/g, " \\approx ")
    .replace(/≠/g, " \\neq ")
    .replace(/≥/g, " \\ge ")
    .replace(/≤/g, " \\le ")
    .replace(/→/g, " \\to ")
    .replace(/⇒/g, " \\Rightarrow ")
    .replace(/∂/g, " \\partial ")
    .replace(/Δ/g, " \\Delta ")
    .replace(/τ/g, " \\tau ")
    .replace(/θ/g, " \\theta ")
    .replace(/ω/g, " \\omega ")
    .replace(/π/g, " \\pi ")
    .replace(/∞/g, " \\infty ");
}

function cleanMathLaTeX(expr: string): string {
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
    cleaned = cleaned.replace(/\\left\\\{/g, "\\{").replace(/\\right\\\}/g, "\\}");
  }

  // 1. Repair concatenated partial derivative tokens like "fracpartialfpartialCA" or "fracpartialfpartialC A0"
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

  // 2. Repair fractions without braces like "fracQV" -> "\frac{Q}{V}", and orphaned "rac{"
  cleaned = cleaned.replace(/(?<![a-zA-Z\\])\brac\s*\{/gi, "\\frac{");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*\{/gi, "\\frac{");
  cleaned = cleaned.replace(/(?<!\\)\dfrac\s*\{/gi, "\\dfrac{");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*([A-Z])\s*([A-Z])\b/g, "\\frac{$1}{$2}");
  cleaned = cleaned.replace(/(?<!\\)\bfrac\s*([A-Za-z0-9])\s*([A-Za-z0-9])\b/g, "\\frac{$1}{$2}");

  // 3. Repair missing backslashes for all known LaTeX keywords
  const keywordsPattern = LATEX_KEYWORDS.join("|");
  const attachedRegex = new RegExp(`(?<!\\\\)\\b(${keywordsPattern})([A-Za-z0-9_])`, "g");
  cleaned = cleaned.replace(attachedRegex, "\\$1 $2");

  const standaloneRegex = new RegExp(`(?<!\\\\)\\b(${keywordsPattern})\\b`, "g");
  cleaned = cleaned.replace(standaloneRegex, "\\$1");

  // 4. Fix specific delimiters
  cleaned = cleaned.replace(/(?<!\\)left\s*([(\[{|.\\])/g, "\\left$1");
  cleaned = cleaned.replace(/(?<!\\)right\s*([)\]}|.\\])/g, "\\right$1");

  // 5. Fix subscripts with space like "C A0" -> "C_{A0}"
  cleaned = cleaned.replace(/\bC\s+([A-Z0-9]+)\b/g, "C_{$1}");

  return cleaned;
}

function fixRawJsonLatexEscapes(raw: string): string {
  if (!raw) return "{}";
  // Matches a backslash NOT preceded by another backslash (i.e. single backslash),
  // followed by common LaTeX keywords or commands in JSON strings
  return raw.replace(
    /(?<!\\)\\(frac|dfrac|cfrac|bar|begin|beta|bmatrix|tau|theta|times|text|right|rho|neq|nabla|alpha|gamma|delta|Delta|omega|Omega|pi|sqrt|int|sum|partial|left|approx|cdot|cos|sin|ln|exp|mathcal|mathrm|qquad|mathbf|pm|mp|le|ge|circ|inf|infty)\b/g,
    "\\\\$1"
  );
}

function extractJsonObject(raw: string): string {
  // Remove eventuais blocos <think>...</think> emitidos por modelos de raciocínio
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  // Extrai bloco cercado por ```json ... ``` mesmo se houver texto antes ou depois
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  // Se ainda houver texto antes do primeiro '{' ou depois do último '}', recorta o objeto principal
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }

  return cleaned;
}

function escapeInvalidBackslashesInJson(raw: string): string {
  // Preserva pares \\ válidos e escapes JSON padrão (\", \\, \/, \b, \f, \n, \r, \t, \uXXXX),
  // duplicando qualquer barra invertida solta típica de LaTeX (ex.: \left, \{, \mathcal, \underline)
  return raw.replace(
    /\\\\|\\["\\/bfnrt]|\\u[0-9a-fA-F]{4}|\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g,
    (match) => (match.length === 1 && match === "\\" ? "\\\\" : match)
  );
}

function safeParseJsonWithLatex(raw: string): any {
  const extracted = extractJsonObject(raw);

  // 1ª tentativa: parse direto (evita corromper JSON já válido)
  try {
    return JSON.parse(extracted);
  } catch {
    // continua para tentativas de reparo
  }

  // 2ª tentativa: reparar comandos LaTeX conhecidos sem barra dupla
  const fixedLatex = fixRawJsonLatexEscapes(extracted);
  try {
    return JSON.parse(fixedLatex);
  } catch {
    // continua para reparo geral
  }

  // 3ª tentativa: escapar qualquer sequência de escape inválida para JSON preservando \\ existentes
  const escaped = escapeInvalidBackslashesInJson(fixedLatex);
  try {
    return JSON.parse(escaped);
  } catch {
    // continua para tentativa removendo vírgulas finais
  }

  // 4ª tentativa: remover vírgulas pendentes antes de } ou ]
  try {
    const noTrailingCommas = escaped.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(noTrailingCommas);
  } catch (finalErr: any) {
    console.error("[JSON Parser] Falha ao interpretar JSON retornado pelo modelo:", finalErr?.message);
    const parseErr: any = new Error(finalErr?.message || "JSON inválido retornado pelo modelo.");
    parseErr.code = "AI_INVALID_JSON";
    throw parseErr;
  }
}

function autoWrapMathInExplanation(text: string): string {
  if (!text) return text;

  let processed = normalizeUnicodeMath(text);
  processed = processed.replace(/\\\\([{}()\[\]])/g, "\\$1");
  processed = processed.replace(/\\\\left/g, "\\left").replace(/\\\\right/g, "\\right");
  
  if (processed.includes("$")) {
    return processed.replace(/\$([^\$]+)\$/g, (_, inner) => `$${cleanMathLaTeX(inner)}$`);
  }

  // Detect formulas like Laplace operators, fractions, derivatives, explicit equalities
  const tokenRegex = /(\\mathcal\{L\}\^\{-1\}\s*\\?\{[^}]+\}\s*=\s*[^.,;]+|\\mathcal\{L\}\s*\\?\{[^}]+\}\s*=\s*[^.,;]+|\\frac\{[^}]+\}\{[^}]+\}|\\left[([{|.].*?\\right[)\]}|.]|f\([A-Za-z0-9_,\s]+\)\s*=\s*[^.,;]+|\\frac\{\\partial[^}]*\}\{\\partial[^}]*\}\s*=\s*[^.,;]+|\b[A-Za-z]+(?:\^|\_)[A-Za-z0-9\*]+\b|\b\w+\s*=\s*[-+]?[A-Za-z0-9_\\{}\/()+\-*^\s]+\b(?=[.,;]|\s|$))/g;

  processed = processed.replace(tokenRegex, (match) => {
    if (!/[=\\\/_^\(\)\+\-\*]/.test(match)) return match;
    const trimmed = match.trim();
    if (trimmed.startsWith("$") && trimmed.endsWith("$")) return trimmed;
    return `$${cleanMathLaTeX(trimmed)}$`;
  });

  return processed;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function cleanJsonMathFields(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") {
    return cleanMathLaTeX(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map(item => cleanJsonMathFields(item));
  }
  if (typeof obj === "object") {
    const newObj: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      const val = obj[key];
      if (typeof val === "string") {
        if (key === "math" || key === "mathExpression" || key === "finalResult") {
          newObj[key] = cleanMathLaTeX(val);
        } else if (key === "explanation" || key === "blockDiagramDesc" || key === "title") {
          newObj[key] = autoWrapMathInExplanation(val);
        } else {
          newObj[key] = cleanMathLaTeX(val);
        }
      } else {
        newObj[key] = cleanJsonMathFields(val);
      }
    }
    return newObj;
  }
  return obj;
}

// API Route for Laplace Transform and Inverse Laplace
app.post("/api/laplace-transform", async (req: Request, res: Response) => {
  const userConfig = extractUserAIConfig(req);
  if (!userConfig) {
    return sendMissingKeyError(res);
  }

  try {
    const { equation, type } = req.body ?? {}; // type can be 'forward' (t -> s) or 'inverse' (s -> t)
    if (typeof equation !== "string" || !equation.trim()) {
      return res.status(400).json({ error: "A equação é obrigatória." });
    }
    if (equation.length > 2000) {
      return res.status(400).json({ error: "A equação excede o limite máximo de 2.000 caracteres." });
    }
    const safeType = type === "inverse" ? "inverse" : "forward";

    const prompt = `Você é um professor especializado em Engenharia Química e Controle de Processos.
O usuário enviou a seguinte equação: "${equation}".
A tarefa é calcular a ${type === "inverse" ? "Transformada de Laplace Inversa (s -> t)" : "Transformada de Laplace (t -> s)"} com o passo a passo completo.

Siga estes requisitos estritamente:
1. Explique didaticamente cada etapa do cálculo.
2. Identifique os termos e consulte mentalmente a Tabela de Laplace (como sen(wt) -> w/(s^2+w^2), cos(wt) -> s/(s^2+w^2), e^-at -> 1/(s+a), etc.).
3. Se necessário, indique o uso de frações parciais ou fatoração do denominador (como trinômio quadrado perfeito (a+b)^2 = a^2 + 2ab + b^2).
4. No caso da Transformada Inversa de Laplace, a resposta final deve estar INTEIRAMENTE no domínio do tempo (variável t). É **estritamente proibido** deixar a resposta final ou as etapas finais contendo o operador de Laplace inversa L^-1 ou \\mathcal{L}^{-1} sem resolver. Você deve resolver completamente e encontrar a expressão analítica final em termos de exponenciais, senos, cossenos, degraus, impulsos (como a derivada do impulso \\delta'(t) para frações impróprias) ou outras funções do tempo, mesmo que envolva raízes complexas ou frações parciais trabalhosas.
5. Se o denominador for de terceiro grau ou superior, como s^3 + a^3 = (s+a)(s^2 - a s + a^2) [onde a = \\sqrt[3]{5} para s^3 + 5], você DEVE usar a decomposição em frações parciais completa: \\frac{s}{s^3 + a^3} = \\frac{A}{s+a} + \\frac{Bs + C}{s^2 - a s + a^2}, encontrar os coeficientes reais (A = -1/(3a), B = 1/(3a), C = a/3), completar o quadrado no termo quadrático s^2 - a s + a^2 = (s - a/2)^2 + (\\sqrt{3}a/2)^2, e converter essa fração em senos e cossenos amortecidos da forma e^{a t / 2} \\cos(\\omega t) e e^{a t / 2} \\sin(\\omega t). Você nunca deve deixar nenhuma etapa ou resultado final com o operador L^-1{...}, todas as transformações de Laplace inversa devem ser integralmente resolvidas até o domínio do tempo.
5b. Para equações com múltiplos fatores quadráticos como \\frac{s}{(s^2 + a^2)(s^2 + b^2)} ou \\frac{s}{(s^2 + \\omega_1^2)(s^2 + \\omega_2^2)}, a decomposição analítica convencional em frações parciais é: \\frac{s}{(s^2 + a^2)(s^2 + b^2)} = \\frac{As + B}{s^2 + a^2} + \\frac{Cs + D}{s^2 + b^2}. Determine analiticamente as constantes por comparação de coeficientes dos numeradores (resultando em B = 0, D = 0, A = \\frac{1}{b^2 - a^2}, C = -\\frac{1}{b^2 - a^2} para a \\neq b, ou seja, \\frac{1}{b^2 - a^2} \\left[\\frac{s}{s^2 + a^2} - \\frac{s}{s^2 + b^2}\\right]). Em seguida, aplique a transformada inversa em cada termo usando a tabela (onde \\mathcal{L}^{-1}\\{\\frac{s}{s^2 + a^2}\\} = \\cos(at)), obtendo a expressão final no domínio do tempo: y(t) = \\frac{1}{b^2 - a^2}(\\cos(at) - \\cos(bt)). Toda e qualquer fração DEVE ser escrita em notação LaTeX completa com \\\\frac{numerador}{denominador}.
6. Forneça dicas ou cuidados, como identificar termos trigonométricos ou hiperbólicos (cosh/senh) devido a sinais de menos no denominador (s^2 - a^2).
7. Escreva as equações matemáticas usando notação LaTeX padrão envolvida em $ para equações em linha ou $$ para equações em bloco.
8. No campo "finalResult", retorne **apenas** a expressão matemática final simplificada em LaTeX (envolta em $). É **estritamente proibido** incluir qualquer tipo de observação, explicação, nota lateral ou texto conversacional no campo "finalResult". Toda e qualquer explicação deve ficar exclusivamente no campo "steps".
9. **CRITICAL FOR LATEX IN JSON (MANDATORY)**: Como a resposta é serializada em JSON, toda e qualquer barra invertida (\\) do LaTeX deve ser digitada como barra invertida dupla (\\\\) no JSON bruto (por exemplo, digite '\\\\frac' e NUNCA '\\frac', '\\\\approx' e NUNCA '\\approx', '\\\\bar' e NUNCA '\\bar', '\\\\tau' e NUNCA '\\tau', '\\\\theta' e NUNCA '\\theta', '\\\\times' e NUNCA '\\times', '\\\\right' e NUNCA '\\right', '\\\\neq' e NUNCA '\\neq', '\\\\mathcal{L}^{-1}' e NUNCA '\\mathcal{L}^{-1}'). Isso é extremamente importante porque barras simples de comandos como \\frac viram caracteres de controle corrompidos (como form feed) no parser JSON.
9b. Para o operador da transformada de Laplace e da transformada inversa, use colchetes bem delimitados \\mathcal{L}^{-1}\\left[ ... \\right] ou chaves simples \\mathcal{L}^{-1}\\{ ... \\} com pares rigorosamente casados. NUNCA insira barras duplas antes de delimitadores como '\\\\{' ou '\\\\}'. Toda e qualquer expressão matemática ou símbolo matemático presente no texto de 'explanation' DEVE estar delimitado por '$ ... $' para renderização correta.
10. O campo "title" DEVE ser rigorosamente "${safeType === "inverse" ? "Cálculo da Transformada Inversa de Laplace" : "Cálculo da Transformada de Laplace"}". É ESTRITAMENTE PROIBIDO incluir a equação de entrada, fórmulas matemáticas, caracteres "$" ou qualquer texto adicional no campo "title".
11. Retorne estritamente um objeto json válido contendo exatamente as chaves: "title" (string), "steps" (array de objetos com "stepNumber", "title", "explanation", "mathExpression"), "finalResult" (string) e "hints" (array de strings).`;

    const laplaceSchema = {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        steps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepNumber: { type: Type.INTEGER },
              title: { type: Type.STRING },
              explanation: { type: Type.STRING },
              mathExpression: { type: Type.STRING },
            },
            required: ["stepNumber", "title", "explanation", "mathExpression"],
          },
        },
        finalResult: { type: Type.STRING },
        hints: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ["title", "steps", "finalResult", "hints"],
    };

    const resultText = (await callUserAIJson(userConfig, prompt, laplaceSchema)) || "{}";
    const resultJson = safeParseJsonWithLatex(resultText);
    const cleanedResultJson = cleanJsonMathFields(resultJson);
    // Força explicitamente o título padronizado e garante formato consistente
    cleanedResultJson.title = safeType === "inverse"
      ? "Cálculo da Transformada Inversa de Laplace"
      : "Cálculo da Transformada de Laplace";
    if (!Array.isArray(cleanedResultJson.steps)) {
      cleanedResultJson.steps = [];
    }
    if (!Array.isArray(cleanedResultJson.hints)) {
      cleanedResultJson.hints = [];
    }
    if (typeof cleanedResultJson.finalResult !== "string") {
      cleanedResultJson.finalResult = "";
    }
    res.json(cleanedResultJson);
  } catch (error: any) {
    const providerLabel = ALLOWED_PROVIDERS[userConfig.provider].label;
    const friendly = formatFriendlyAIError(error, providerLabel, userConfig.apiKey, userConfig.model);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// API Route for Mathematical Modeling derivation (steps a to h)
app.post("/api/modeling-derivation", async (req: Request, res: Response) => {
  const userConfig = extractUserAIConfig(req);
  if (!userConfig) {
    return sendMissingKeyError(res);
  }

  try {
    const { equation, systemDescription } = req.body ?? {};
    if (typeof equation !== "string" || !equation.trim()) {
      return res.status(400).json({ error: "A equação ou descrição do balanço é obrigatória." });
    }
    if (equation.length > 3000) {
      return res.status(400).json({ error: "A equação excede o limite máximo de 3.000 caracteres." });
    }
    const safeDesc = typeof systemDescription === "string" ? systemDescription.slice(0, 5000) : "";

    const prompt = `Você é um professor catedrático especializado em Engenharia Química e Modelagem Matemática e Controle de Processos.
O usuário enviou a seguinte equação ou balanço diferencial (EDO): "${equation}".
Descrição do sistema / Parâmetros / Equações secundárias fornecidas: "${safeDesc}".

SUA MISSÃO:
1. DETECTAR PARÂMETROS E CONSTANTES: Analise cuidadosamente a equação e a descrição do sistema para identificar todos os valores de constantes ou parâmetros numéricos (ex: V = 100 L, Q = 10 L/min, k = 0.05 min^-1, CA_RP = 0.8 mol/L, A = 2.5 m^2, c = 0.4 m^2.5/s, etc.).
No array "identifiedParameters", para cada item forneça:
- "symbol": o símbolo da variável/constante (ex: "V", "Q", "k", "c", "A", "C_{A,RP}", "h_{RP}").
- "value": APENAS o valor numérico puro ou decimal (ex: "100", "10", "0.05", "0.4", "2.5", "0.8", "4.0"). NUNCA misture comandos LaTeX de texto dentro do campo "value".
- "unit": a unidade física em formato limpo (ex: "m^3", "m^3/min", "m^2.5/s", "L/min", "mol/L", "L/(mol.min)", "m^2", "min^-1", "s^-1", "kg/s"). NUNCA insira "\\text{}" ou formatações redundantes dentro do campo "unit".
- "description": o nome ou papel do parâmetro (ex: "Volume do reator", "Coeficiente de descarga da válvula", "Vazão volumétrica").
2. DETECTAR EQUAÇÕES SECUNDÁRIAS: Identifique se foram fornecidas equações secundárias ou relações constitutivas (ex: F_out = c*sqrt(h), r_A = k*CA^2, q = U*A*(T - T_j), etc.) e APLIQUE-AS/SUBSTITUA-AS na equação diferencial de balanço para a dedução.
3. DESENVOLVER OS 8 PASSOS ANALÍTICOS (a à h):
- Passo a (Verificar Linearização): Identificar se a equação diferencial (após incorporar eventuais equações secundárias) possui termos não-lineares. Se for linear, indicar claramente.
- Passo b (Linearizar por Taylor se necessário): Se houver termos não-lineares, expandir por série de Taylor multivariável em torno do regime permanente (RP/Estado Estacionário): f(x, y) \\approx f(x_0, y_0) + \\left.\\frac{\\partial f}{\\partial x}\\right|_{RP}(x-x_0) + \\left.\\frac{\\partial f}{\\partial y}\\right|_{RP}(y-y_0). Apresente as derivadas parciais calculadas analiticamente com a notação correta \\frac{\\partial f}{\\partial x}.
- Passo c (Substituição de itens linearizados): Substituir a aproximação linearizada de volta na EDO original de balanço.
- Passo d (Aplicação do desvio de variável): Definir as variáveis de desvio (ex: x^* = x - x_{RP}, y^* = y - y_{RP}) e reescrever a equação com \\frac{d y^*}{dt} = \\frac{d y}{dt}.
- Passo e (Isolar termos constantes em regime permanente para simplificação): Mostrar a equação original no regime permanente (\\frac{d y}{dt} = 0), provando que os termos de regime permanente somados resultam em zero, cancelando-os.
- Passo f (Substituir as constantes C obtidas por linearização): Definir os coeficientes lineares (ex: C_1, C_2, C_3, C_4) e substituir na EDO de desvios.
- Passo g (Determinar as constantes K e Tau obtidas por manejo algébrico): Agrupar os termos na forma canônica padrão (\\tau \\frac{d y^*}{dt} + y^* = K_1 u_1^* + K_2 u_2^*). Definir as expressões analíticas para \\tau e para cada ganho K. Se houver valores numéricos fornecidos, calcular explicitamente os valores numéricos de \\tau e K no campo "numericalMath".
- Passo h (Aplicar a transformada de Laplace e finalizar a função de transferência): Obter a função de transferência final G(s) no domínio de Laplace (simbólica e, se houver números, também numérica com coeficientes substituídos no campo "numericalMath") e descrever a estrutura do diagrama de blocos.

4. SE HOUVER VALORES NUMÉRICOS OU EQUAÇÕES SECUNDÁRIAS:
Preencha detalhadamente "identifiedParameters", "secondaryEquations", e "numericalSummary" com os valores calculados e a função de transferência numérica final.

REGRAS OBRIGATÓRIAS DE FORMATAÇÃO LATEX:
1. Em TODAS as explicações de texto ("explanation" e "blockDiagramDesc"), TODA e qualquer variável, parâmetro, derivada ou equação DEVE ser envolvida em marcadores de LaTeX em linha $ ... $, por exemplo:
   - "definimos a função do estado $f(C_A, C_{A0}) = \\frac{Q}{V} C_{A0} - \\left(\\frac{Q}{V} + k\\right) C_A$"
   - "calculando as derivadas parciais $\\frac{\\partial f}{\\partial C_A} = -\\left(\\frac{Q}{V} + k\\right)$ e $\\frac{\\partial f}{\\partial C_{A0}} = \\frac{Q}{V}$"
   - "onde $\\tau = \\frac{V}{Q + kV}$ e $K_1 = \\frac{Q}{Q + kV}$"
   NUNCA deixe expressões matemáticas soltas no texto sem os delimitadores $...$.
2. Nos campos matemáticos ("math" e "numericalMath"), forneça equações em LaTeX completas, elegantes e com chaves bem estruturadas. Exemplos:
   - Para derivadas parciais: "\\frac{\\partial f}{\\partial C_A} = -\\left(\\frac{Q}{V} + k\\right), \\quad \\frac{\\partial f}{\\partial C_{A0}} = \\frac{Q}{V}"
   - Para constantes canônicas simbólicas: "\\tau = \\frac{V}{Q + kV}, \\quad K_1 = \\frac{Q}{Q + kV}"
   - Para cálculo numérico ("numericalMath" no passo g): "\\tau = \\frac{100}{10 + 0.05 \\cdot 100} = 6{,}67\\text{ min}, \\quad K_1 = \\frac{10}{10 + 0.05 \\cdot 100} = 0{,}667"
   - Para Laplace numérico ("numericalMath" no passo h): "C_A^*(s) = \\frac{0{,}667}{6{,}67 s + 1} C_{A0}^*(s)"
3. **CRITICAL FOR LATEX IN JSON (MANDATORY)**: Como a resposta é serializada em JSON, todas as barras invertidas (\\) do LaTeX devem ser duplicadas (\\\\) no JSON bruto (ex: \\\\frac{...}{...}, \\\\partial, \\\\tau, \\\\Delta, \\\\left(, \\\\right), \\\\quad, \\\\approx).
4. Mantenha todas as explicações em português do Brasil, altamente didáticas, com rigor conceitual de Engenharia Química.
5. Retorne ESTRITAMENTE um objeto JSON válido com as chaves obrigatórias: "title", "stepA", "stepB", "stepC", "stepD", "stepE", "stepF", "stepG", "stepH" (cada passo contendo "title", "explanation", "math" e opcionalmente "numericalMath"; "stepH" também contém "blockDiagramDesc"), além de "hasParametersOrSecondaryEquations", "identifiedParameters", "secondaryEquations" e "numericalSummary".`;

    const modelingSchema = {
      type: Type.OBJECT,
      properties: {
            title: { type: Type.STRING },
            hasParametersOrSecondaryEquations: { type: Type.BOOLEAN },
            identifiedParameters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  symbol: { type: Type.STRING },
                  value: { type: Type.STRING },
                  unit: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ["symbol", "value"],
              },
            },
            secondaryEquations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  equation: { type: Type.STRING },
                  description: { type: Type.STRING },
                  application: { type: Type.STRING },
                },
                required: ["equation", "description", "application"],
              },
            },
            numericalSummary: {
              type: Type.OBJECT,
              properties: {
                hasNumericValues: { type: Type.BOOLEAN },
                tauNumeric: { type: Type.STRING },
                gainsNumeric: { type: Type.STRING },
                transferFunctionNumeric: { type: Type.STRING },
                explanation: { type: Type.STRING },
              },
              required: ["hasNumericValues"],
            },
            stepA: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepB: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepC: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepD: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepE: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepF: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepG: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
              },
              required: ["title", "explanation", "math"],
            },
            stepH: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                explanation: { type: Type.STRING },
                math: { type: Type.STRING },
                numericalMath: { type: Type.STRING },
                blockDiagramDesc: { type: Type.STRING },
              },
              required: ["title", "explanation", "math", "blockDiagramDesc"],
            },
          },
          required: [
            "title",
            "stepA",
            "stepB",
            "stepC",
            "stepD",
            "stepE",
            "stepF",
            "stepG",
            "stepH",
          ],
    };

    const resultText = (await callUserAIJson(userConfig, prompt, modelingSchema)) || "{}";
    const resultJson = safeParseJsonWithLatex(resultText);
    const cleanedResultJson = cleanJsonMathFields(resultJson);
    res.json(cleanedResultJson);
  } catch (error: any) {
    const providerLabel = ALLOWED_PROVIDERS[userConfig.provider].label;
    const friendly = formatFriendlyAIError(error, providerLabel, userConfig.apiKey, userConfig.model);
    res.status(friendly.status).json({ error: friendly.message });
  }
});

// Setup Vite middleware or serve static files
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("Starting server in development mode...");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("Starting server in production mode...");
    const distPath = process.env.APP_DIST_PATH
      ? path.resolve(process.env.APP_DIST_PATH)
      : path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Server running on http://${HOST}:${PORT}`);
  });
}

startServer();
