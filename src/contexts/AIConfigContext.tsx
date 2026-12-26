import React, { createContext, useContext, useState, useCallback, useEffect } from "react";

export type AIProviderId = "gemini" | "openai" | "deepseek" | "groq" | "openrouter";

export interface AIProviderInfo {
  id: AIProviderId;
  name: string;
  keyPlaceholder: string;
  keyUrl: string;
  keyUrlLabel: string;
  defaultModel: string;
  models: { id: string; label: string }[];
  allowCustomModel?: boolean;
  description: string;
}

export const AI_PROVIDERS: Record<AIProviderId, AIProviderInfo> = {
  gemini: {
    id: "gemini",
    name: "Google Gemini",
    keyPlaceholder: "AIzaSy...",
    keyUrl: "https://aistudio.google.com/apikey",
    keyUrlLabel: "Obter chave no Google AI Studio",
    defaultModel: "gemini-helium",
    description: "Recomendado para equações matemáticas, LaTeX estruturado e modelagem.",
    models: [
      { id: "gemini-helium", label: "Gemini Helium (Recomendado)" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (Rápido / Econômico)" },
      { id: "gemini-4-neon", label: "Gemini 4 Neon (Raciocínio STEM Avançado)" },
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Compatibilidade)" },
    ],
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    keyPlaceholder: "sk-proj-...",
    keyUrl: "https://platform.openai.com/api-keys",
    keyUrlLabel: "Obter chave na OpenAI Platform",
    defaultModel: "gpt-4o-mini",
    description: "Compatível com sua conta OpenAI usando modelos da família GPT.",
    models: [
      { id: "gpt-4o-mini", label: "GPT-4o mini (Rápido / Econômico)" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 mini (Equilibrado)" },
      { id: "gpt-4o", label: "GPT-4o (Completo)" },
    ],
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    keyPlaceholder: "sk-...",
    keyUrl: "https://platform.deepseek.com/api_keys",
    keyUrlLabel: "Obter chave na DeepSeek Platform",
    defaultModel: "deepseek-chat",
    description: "Excelente custo-benefício para matemática, equações diferenciais e modelagem.",
    models: [
      { id: "deepseek-chat", label: "DeepSeek Chat / V3 (Recomendado)" },
      { id: "deepseek-reasoner", label: "DeepSeek Reasoner / R1 (Raciocínio Profundo)" },
    ],
  },
  groq: {
    id: "groq",
    name: "Groq",
    keyPlaceholder: "gsk_...",
    keyUrl: "https://console.groq.com/keys",
    keyUrlLabel: "Obter chave no Groq Console",
    defaultModel: "llama-3.3-70b-versatile",
    description: "Inferência ultrarrápida com modelos open-weight compatíveis.",
    models: [
      { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B Versatile (Recomendado)" },
      { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B Instant (Mais rápido)" },
    ],
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    keyPlaceholder: "sk-or-v1-...",
    keyUrl: "https://openrouter.ai/keys",
    keyUrlLabel: "Obter chave no OpenRouter",
    defaultModel: "openai/gpt-4o-mini",
    allowCustomModel: true,
    description: "Acesse centenas de modelos de diferentes provedores com uma única chave.",
    models: [
      { id: "openai/gpt-4o-mini", label: "OpenAI: GPT-4o mini" },
      { id: "google/gemini-2.5-flash", label: "Google: Gemini 2.5 Flash" },
      { id: "anthropic/claude-3.5-haiku", label: "Anthropic: Claude 3.5 Haiku" },
    ],
  },
};

export interface AIConfig {
  provider: AIProviderId;
  model: string;
  apiKey: string;
  rememberInBrowser: boolean;
}

const STORAGE_KEY = "chemcontrol_user_ai_config_v1";

function loadStoredConfig(): AIConfig {
  const fallback: AIConfig = {
    provider: "gemini",
    model: AI_PROVIDERS.gemini.defaultModel,
    apiKey: "",
    rememberInBrowser: false,
  };

  try {
    const rawSession = sessionStorage.getItem(STORAGE_KEY);
    const rawLocal = localStorage.getItem(STORAGE_KEY);
    const raw = rawSession || rawLocal;
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    const provider: AIProviderId =
      parsed.provider && parsed.provider in AI_PROVIDERS ? parsed.provider : "gemini";
    const model =
      typeof parsed.model === "string" && parsed.model.trim()
        ? parsed.model.trim()
        : AI_PROVIDERS[provider].defaultModel;
    const apiKey = typeof parsed.apiKey === "string" ? parsed.apiKey : "";
    const rememberInBrowser = Boolean(rawLocal && !rawSession);

    return { provider, model, apiKey, rememberInBrowser };
  } catch {
    return fallback;
  }
}

interface AIConfigContextValue {
  config: AIConfig;
  isConfigured: boolean;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  saveConfig: (next: AIConfig) => void;
  clearConfig: () => void;
  getAIHeaders: () => Record<string, string>;
  providerInfo: AIProviderInfo;
}

const AIConfigContext = createContext<AIConfigContextValue | null>(null);

export function AIConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<AIConfig>(() => loadStoredConfig());
  const [isModalOpen, setIsModalOpen] = useState(false);

  const persistConfig = useCallback((next: AIConfig) => {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
      if (!next.apiKey.trim()) return;

      const serialized = JSON.stringify({
        provider: next.provider,
        model: next.model.trim(),
        apiKey: next.apiKey.trim(),
        rememberInBrowser: next.rememberInBrowser,
      });

      if (next.rememberInBrowser) {
        localStorage.setItem(STORAGE_KEY, serialized);
      } else {
        sessionStorage.setItem(STORAGE_KEY, serialized);
      }
    } catch {
      // Ignora indisponibilidade de storage (ex.: modo privado restritivo)
    }
  }, []);

  const saveConfig = useCallback(
    (next: AIConfig) => {
      const normalized: AIConfig = {
        provider: next.provider in AI_PROVIDERS ? next.provider : "gemini",
        model: next.model.trim() || AI_PROVIDERS[next.provider].defaultModel,
        apiKey: next.apiKey.trim(),
        rememberInBrowser: Boolean(next.rememberInBrowser),
      };
      setConfig(normalized);
      persistConfig(normalized);
    },
    [persistConfig]
  );

  const clearConfig = useCallback(() => {
    const empty: AIConfig = {
      provider: "gemini",
      model: AI_PROVIDERS.gemini.defaultModel,
      apiKey: "",
      rememberInBrowser: false,
    };
    setConfig(empty);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignora erro de storage
    }
  }, []);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const getAIHeaders = useCallback((): Record<string, string> => {
    if (!config.apiKey.trim()) return {};
    return {
      "X-User-AI-Provider": config.provider,
      "X-User-AI-Model": config.model.trim() || AI_PROVIDERS[config.provider].defaultModel,
      "X-User-AI-Key": config.apiKey.trim(),
    };
  }, [config]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isModalOpen) {
        setIsModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen]);

  const value: AIConfigContextValue = {
    config,
    isConfigured: config.apiKey.trim().length > 0,
    isModalOpen,
    openModal,
    closeModal,
    saveConfig,
    clearConfig,
    getAIHeaders,
    providerInfo: AI_PROVIDERS[config.provider],
  };

  return <AIConfigContext.Provider value={value}>{children}</AIConfigContext.Provider>;
}

export function useAIConfig() {
  const ctx = useContext(AIConfigContext);
  if (!ctx) {
    throw new Error("useAIConfig deve ser usado dentro de AIConfigProvider.");
  }
  return ctx;
}
