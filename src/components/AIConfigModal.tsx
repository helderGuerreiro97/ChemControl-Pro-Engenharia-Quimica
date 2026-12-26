import React, { useState, useEffect } from "react";
import {
  KeyRound,
  X,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Trash2,
  ShieldCheck,
  Loader2,
  Sparkles,
} from "lucide-react";
import {
  AI_PROVIDERS,
  AIProviderId,
  useAIConfig,
} from "../contexts/AIConfigContext";

export default function AIConfigModal() {
  const { config, isModalOpen, closeModal, saveConfig, clearConfig } = useAIConfig();

  const [provider, setProvider] = useState<AIProviderId>(config.provider);
  const [model, setModel] = useState<string>(config.model);
  const [apiKey, setApiKey] = useState<string>(config.apiKey);
  const [rememberInBrowser, setRememberInBrowser] = useState<boolean>(config.rememberInBrowser);
  const [showKey, setShowKey] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => {
    if (isModalOpen) {
      setProvider(config.provider);
      setModel(config.model);
      setApiKey(config.apiKey);
      setRememberInBrowser(config.rememberInBrowser);
      setShowKey(false);
      setTestResult(null);
    }
  }, [isModalOpen, config]);

  if (!isModalOpen) return null;

  const activeProvider = AI_PROVIDERS[provider];

  const handleProviderChange = (nextProvider: AIProviderId) => {
    setProvider(nextProvider);
    setModel(AI_PROVIDERS[nextProvider].defaultModel);
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    const trimmedKey = apiKey.trim();
    if (!trimmedKey) {
      setTestResult({
        ok: false,
        message: "Informe sua chave API antes de testar a conexão.",
      });
      return;
    }

    setTesting(true);
    setTestResult(null);
    try {
      const response = await fetch("/api/ai/validate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-User-AI-Provider": provider,
          "X-User-AI-Model": model.trim() || activeProvider.defaultModel,
          "X-User-AI-Key": trimmedKey,
        },
      });

      const contentType = response.headers.get("content-type") || "";
      const data = contentType.includes("application/json")
        ? await response.json()
        : { error: `Erro HTTP ${response.status}` };

      if (!response.ok) {
        setTestResult({
          ok: false,
          message: data.error || "Não foi possível validar a chave informada.",
        });
      } else {
        setTestResult({
          ok: true,
          message:
            data.message ||
            `Conexão validada com sucesso em ${activeProvider.name} (${model.trim() || activeProvider.defaultModel}).`,
        });
      }
    } catch (err: any) {
      setTestResult({
        ok: false,
        message: err?.message || "Falha de rede ao validar a conexão.",
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setTestResult({
        ok: false,
        message: "Insira uma chave API válida ou clique em Remover Chave.",
      });
      return;
    }
    saveConfig({
      provider,
      model: model.trim() || activeProvider.defaultModel,
      apiKey: apiKey.trim(),
      rememberInBrowser,
    });
    closeModal();
  };

  const handleClear = () => {
    clearConfig();
    setApiKey("");
    setProvider("gemini");
    setModel(AI_PROVIDERS.gemini.defaultModel);
    setRememberInBrowser(false);
    setTestResult({
      ok: true,
      message: "Chave removida deste navegador com sucesso.",
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-config-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-indigo-900 text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-700/80 border border-indigo-400/50 flex items-center justify-center">
              <KeyRound className="w-5 h-5 text-indigo-100" />
            </div>
            <div>
              <h2 id="ai-config-modal-title" className="font-bold text-base leading-tight">
                Configurar sua Chave de IA
              </h2>
              <p className="text-xs text-indigo-200">
                Cada usuário utiliza a própria chave (modelo BYOK)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Fechar janela de configuração de IA"
            className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-indigo-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto">
          {/* Privacy note */}
          <div className="flex items-start gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-950 text-xs leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Privacidade garantida:</strong> este aplicativo não
              publica nem utiliza nenhuma chave do criador. Sua chave fica salva apenas no seu
              navegador e é enviada exclusivamente no cabeçalho da requisição ao processar cálculos
              com IA (Módulos 1 e 4). Os Módulos 2 e 3 funcionam 100% offline sem chave.
            </div>
          </div>

          {/* Provider selector */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
              Provedor de IA
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {(Object.keys(AI_PROVIDERS) as AIProviderId[]).map((id) => {
                const info = AI_PROVIDERS[id];
                const selected = provider === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleProviderChange(id)}
                    className={`px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selected
                        ? "border-indigo-600 bg-indigo-50 text-indigo-900 shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{info.name}</span>
                      {selected && <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 pt-0.5">{activeProvider.description}</p>
          </div>

          {/* Model selection */}
          <div className="space-y-1.5">
            <label
              htmlFor="ai-model-select"
              className="block text-xs font-bold uppercase tracking-wider text-slate-600"
            >
              Modelo
            </label>
            {activeProvider.allowCustomModel ? (
              <div className="space-y-2">
                <input
                  id="ai-model-select"
                  type="text"
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setTestResult(null);
                  }}
                  placeholder="Ex: openai/gpt-4o-mini"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50"
                />
                <div className="flex flex-wrap gap-1.5">
                  {activeProvider.models.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setModel(m.id);
                        setTestResult(null);
                      }}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 transition-colors cursor-pointer"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <select
                id="ai-model-select"
                value={model}
                onChange={(e) => {
                  setModel(e.target.value);
                  setTestResult(null);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 text-slate-800"
              >
                {activeProvider.models.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* API Key Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-api-key-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-600"
              >
                Chave API ({activeProvider.name})
              </label>
              <a
                href={activeProvider.keyUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
              >
                {activeProvider.keyUrlLabel}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="relative">
              <input
                id="ai-api-key-input"
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => {
                  setApiKey(e.target.value);
                  setTestResult(null);
                }}
                placeholder={activeProvider.keyPlaceholder}
                autoComplete="off"
                spellCheck={false}
                className="w-full pl-3.5 pr-11 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-slate-50 text-slate-900"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? "Ocultar chave API" : "Mostrar chave API"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Storage option */}
          <label className="flex items-start gap-2.5 cursor-pointer select-none p-3 rounded-xl bg-slate-50 border border-slate-200/80">
            <input
              type="checkbox"
              checked={rememberInBrowser}
              onChange={(e) => setRememberInBrowser(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span className="text-xs text-slate-700 leading-snug">
              <strong>Lembrar neste dispositivo</strong> (salva no <code>localStorage</code> do seu
              navegador). Se desmarcado, a chave será esquecida ao fechar a aba/janela.
            </span>
          </label>

          {/* Test feedback */}
          {testResult && (
            <div
              className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs leading-relaxed ${
                testResult.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              {config.apiKey && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remover Chave
                </button>
              )}
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing || !apiKey.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {testing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Testando...
                  </>
                ) : (
                  "Testar Conexão"
                )}
              </button>
              <button
                type="submit"
                disabled={!apiKey.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                Salvar e Usar
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
