import React, { useState } from "react";
import {
  BookOpen,
  Sparkles,
  AlertCircle,
  Copy,
  Check,
  ChevronRight,
  Layers,
  Calculator,
  GitMerge,
  Gauge,
  Sliders,
  RotateCcw,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import { ModelingResult, ModelingStep, IdentifiedParameter, SecondaryEquation } from "../types";
import MathText from "./MathText";
import { formatParameterExpression } from "../utils/latexSanitizer";
import { useAIConfig } from "../contexts/AIConfigContext";

interface StepCardProps {
  letter: string;
  step: ModelingStep;
  badge: string;
}

function StepCard({ letter, step, badge }: StepCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedNum, setCopiedNum] = useState(false);

  const copyLatex = () => {
    if (!step?.math) return;
    navigator.clipboard.writeText(step.math);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const copyNumLatex = () => {
    if (!step?.numericalMath) return;
    navigator.clipboard.writeText(step.numericalMath);
    setCopiedNum(true);
    setTimeout(() => setCopiedNum(false), 2000);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 md:p-6 space-y-4 transition-all hover:border-amber-300 hover:shadow-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-xl bg-amber-600 text-white font-mono text-sm font-bold flex items-center justify-center shadow-xs">
            {letter}
          </span>
          <div>
            <h5 className="font-bold text-slate-800 text-sm md:text-base tracking-tight">
              {step.title}
            </h5>
          </div>
        </div>
        <span className="text-xs font-semibold tracking-wide text-amber-800 bg-amber-50 px-3 py-1 rounded-lg border border-amber-200/70">
          {badge}
        </span>
      </div>

      {/* Explanation with properly rendered inline math */}
      <div className="text-sm text-slate-700 leading-relaxed font-sans">
        <MathText math={step.explanation} />
      </div>

      {/* Symbolic Math box */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
          <span className="flex items-center gap-1.5 text-amber-950 font-bold">
            <ChevronRight className="w-4 h-4 text-amber-600" /> Expressão Simbólica / Manejo Algébrico:
          </span>
          <button
            type="button"
            onClick={copyLatex}
            title="Copiar código LaTeX da equação simbólica"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-amber-700 bg-slate-100 hover:bg-amber-50 px-2.5 py-1 rounded-md transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado!
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" /> Copiar LaTeX
              </>
            )}
          </button>
        </div>
        <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/90 overflow-x-auto text-slate-900 shadow-inner text-sm md:text-base">
          <MathText math={step.math} block />
        </div>
      </div>

      {/* Optional Numerical Math box when constants are substituted */}
      {step.numericalMath && (
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
            <span className="flex items-center gap-1.5 font-bold">
              <Calculator className="w-4 h-4 text-emerald-600" /> Substituição e Avaliação Numérica:
            </span>
            <button
              type="button"
              onClick={copyNumLatex}
              title="Copiar código LaTeX da equação numérica"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-md transition-colors border border-emerald-200/60"
            >
              {copiedNum ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" /> Copiado!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" /> Copiar Numérico
                </>
              )}
            </button>
          </div>
          <div className="bg-emerald-50/70 rounded-xl p-4 border border-emerald-200/90 overflow-x-auto text-emerald-950 shadow-inner text-sm md:text-base">
            <MathText math={step.numericalMath} block />
          </div>
        </div>
      )}

      {/* Optional block diagram description for step H */}
      {step.blockDiagramDesc && (
        <div className="mt-3 p-4 bg-amber-50/80 rounded-xl border border-amber-200/80 space-y-2 text-sm text-amber-950">
          <div className="flex items-center gap-2 font-bold text-amber-900 text-xs uppercase tracking-wider">
            <Layers className="w-4 h-4 text-amber-700" /> Estrutura do Diagrama de Blocos:
          </div>
          <div className="leading-relaxed">
            <MathText math={step.blockDiagramDesc} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function ModelingModule() {
  const { isConfigured, openModal, getAIHeaders } = useAIConfig();
  const [customOde, setCustomOde] = useState("");
  const [sysDesc, setSysDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [solution, setSolution] = useState<ModelingResult | null>(null);

  const handleSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customOde.trim()) return;

    if (!isConfigured) {
      setNeedsKey(true);
      setError("Configure sua própria chave API de IA para derivar o modelo analítico completo.");
      openModal();
      return;
    }

    setLoading(true);
    setError(null);
    setNeedsKey(false);
    setSolution(null);

    try {
      const response = await fetch("/api/modeling-derivation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAIHeaders(),
        },
        body: JSON.stringify({
          equation: customOde,
          systemDescription: sysDesc,
        }),
      });

      if (!response.ok) {
        let errorMsg = "Erro ao conectar com o modelador de processos.";
        try {
          const contentType = response.headers.get("content-type");
          if (contentType && contentType.includes("application/json")) {
            const errorData = await response.json();
            errorMsg = errorData.error || errorMsg;
            if (errorData.code === "USER_API_KEY_REQUIRED" || response.status === 401) {
              setNeedsKey(true);
            }
          } else {
            errorMsg = `Erro ${response.status}: Ocorreu um problema no servidor ou timeout. Por favor, tente novamente.`;
          }
        } catch {
          errorMsg = `Erro ${response.status}: Resposta inesperada do servidor.`;
        }
        throw new Error(errorMsg);
      }

      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("A resposta de modelagem recebida do servidor não é um JSON válido. Por favor, tente novamente.");
      }
      setSolution(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Ocorreu um erro ao modelar o processo.");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setCustomOde("");
    setSysDesc("");
    setSolution(null);
    setError(null);
    setNeedsKey(false);
  };

  const loadExampleCstrNonlinear = () => {
    setCustomOde("V * dCa/dt = F(t)*C0(t) + F1(t)*C - (F(t) + F1(t))*Ca(t) - k*Ca(t)^2*V");
    setSysDesc("Balanço de massa para um reator CSTR encamisado com cinética de segunda ordem (dedução analítica simbólica completa dos passos a à h).");
  };

  const loadExampleNumeric = () => {
    setCustomOde("V * dCa/dt = Q*CA0(t) - Q*Ca(t) - k*V*Ca(t)^2");
    setSysDesc(
      "Reator CSTR com constante cinética k = 0.05 L/(mol.min), volume V = 100 L, vazão de alimentação Q = 10 L/min, concentração de entrada no regime permanente CA0_RP = 2.0 mol/L e concentração de saída no regime permanente Ca_RP = 0.8 mol/L."
    );
  };

  const loadExampleSecondaryEq = () => {
    setCustomOde("A * dh/dt = F_in(t) - F_out(t)");
    setSysDesc(
      "Tanque de nível cilíndrico com área da base A = 2.5 m^2. Equação secundária da válvula de saída: F_out(t) = c * sqrt(h(t)), onde o coeficiente de descarga é c = 0.4 m^2.5/s e a altura no regime permanente é h_RP = 4.0 m."
    );
  };

  const loadExampleThermal = () => {
    setCustomOde("V * rho * Cp * dT/dt = w * Cp * Ti(t) - w * Cp * T(t) + q(t)");
    setSysDesc(
      "Tanque com aquecimento e mistura perfeita. Parâmetros: volume V = 5 m^3, vazão mássica w = 250 kg/min, massa específica rho = 1000 kg/m^3, calor específico Cp = 4.184 kJ/(kg.K). Entrada de perturbação na temperatura de alimentação Ti e na taxa de calor fornecida q."
    );
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto" id="modeling-module">
      {/* Intro Card */}
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-amber-50 text-amber-800 rounded-full text-xs md:text-sm font-semibold border border-amber-200/60">
            <BookOpen className="w-4 h-4 text-amber-600" /> Modelagem Matemática e Funções de Transferência
          </div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-slate-800 tracking-tight">
            4. Modelador Analítico Inteligente de Processos
          </h2>
          <p className="text-slate-600 leading-relaxed text-sm md:text-base">
            Dedução rigorosa passo a passo (passos <strong>a</strong> até <strong>h</strong>) de funções de transferência a partir de equações diferenciais ordinárias (EDO's) de balanço de massa e energia. O motor reconhece relações constitutivas, equações secundárias e parâmetros numéricos, gerando a dedução algébrica analítica e a avaliação quantitativa correspondente.
          </p>
        </div>
      </div>

      {/* Main Form Box - Full Width with Rich Presets */}
      <div className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-lg md:text-xl font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600" /> Configuração da Equação e do Processo
            </h3>
            <p className="text-xs md:text-sm text-slate-500 mt-1">
              Selecione um caso de estudo predefinido ou insira seu próprio balanço diferencial.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Limpar Campos
            </button>
          </div>
        </div>

        {/* Example Presets Bar */}
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Casos de Estudo e Exemplos Prontos:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={loadExampleCstrNonlinear}
              className="p-3 text-left rounded-xl border border-amber-200/80 bg-amber-50/60 hover:bg-amber-100/70 text-amber-950 transition-all text-xs space-y-1 hover:border-amber-300"
            >
              <div className="font-bold flex items-center justify-between">
                <span>Caso 1: CSTR 2ª Ordem</span>
                <ArrowRight className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="text-[11px] text-amber-800/80 line-clamp-2">
                Dedução não-linear simbólica pura com cinética de 2ª ordem e Taylor multivariável.
              </div>
            </button>

            <button
              type="button"
              onClick={loadExampleNumeric}
              className="p-3 text-left rounded-xl border border-emerald-200/80 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-950 transition-all text-xs space-y-1 hover:border-emerald-300"
            >
              <div className="font-bold flex items-center justify-between">
                <span>Caso 2: CSTR Numérico</span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-[11px] text-emerald-800/80 line-clamp-2">
                Reator com valores numéricos de V, Q, k, CA0_RP e Ca_RP para cálculo direto de τ e K.
              </div>
            </button>

            <button
              type="button"
              onClick={loadExampleSecondaryEq}
              className="p-3 text-left rounded-xl border border-indigo-200/80 bg-indigo-50/60 hover:bg-indigo-100/70 text-indigo-950 transition-all text-xs space-y-1 hover:border-indigo-300"
            >
              <div className="font-bold flex items-center justify-between">
                <span>Caso 3: Tanque de Nível</span>
                <ArrowRight className="w-3.5 h-3.5 text-indigo-600" />
              </div>
              <div className="text-[11px] text-indigo-800/80 line-clamp-2">
                Balanço com equação secundária da válvula de saída: F_out = c * sqrt(h).
              </div>
            </button>

            <button
              type="button"
              onClick={loadExampleThermal}
              className="p-3 text-left rounded-xl border border-rose-200/80 bg-rose-50/60 hover:bg-rose-100/70 text-rose-950 transition-all text-xs space-y-1 hover:border-rose-300"
            >
              <div className="font-bold flex items-center justify-between">
                <span>Caso 4: Tanque Térmico</span>
                <ArrowRight className="w-3.5 h-3.5 text-rose-600" />
              </div>
              <div className="text-[11px] text-rose-800/80 line-clamp-2">
                Balanço de energia com aquecimento e perturbações simultâneas em Ti e q.
              </div>
            </button>
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleSolve} className="space-y-5 pt-2">
          <div className="space-y-1.5">
            <label className="block text-xs md:text-sm font-bold text-slate-800">
              Equação Diferencial Ordinária (EDO) de Balanço:
            </label>
            <input
              type="text"
              placeholder="Ex: V * dCa/dt = F(t)*C0(t) + F1(t)*C - (F(t) + F1(t))*Ca(t) - k*Ca(t)^2*V ou A * dh/dt = F_in(t) - F_out(t)"
              value={customOde}
              onChange={(e) => setCustomOde(e.target.value)}
              className="w-full p-3.5 md:p-4 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-xs md:text-sm shadow-inner text-slate-900 bg-slate-50/60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs md:text-sm font-bold text-slate-800">
              Descrição do Sistema, Parâmetros Numéricos e Equações Secundárias (Opcional):
            </label>
            <textarea
              placeholder="Ex: Reator com V = 100 L, Q = 10 L/min, k = 0.05 L/(mol.min), Ca_RP = 0.8 mol/L OU Equação da saída: F_out = c * sqrt(h) onde c = 0.4 m^2.5/s e A = 2.5 m^2..."
              value={sysDesc}
              onChange={(e) => setSysDesc(e.target.value)}
              rows={3}
              className="w-full p-3.5 md:p-4 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-xs md:text-sm shadow-inner text-slate-800 bg-slate-50/60 leading-relaxed"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !customOde.trim()}
            className="w-full py-4 bg-amber-600 hover:bg-amber-700 text-white rounded-2xl font-bold transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 text-sm md:text-base cursor-pointer"
          >
            {loading ? (
              <>
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Processando balanço e derivando modelo analítico...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                <span>Derivar Modelo Analítico Completo (Passos a à h)</span>
              </>
            )}
          </button>
        </form>

        {error && (
          <div className="p-4 md:p-5 bg-red-50 text-red-700 rounded-2xl border border-red-100 text-xs md:text-sm flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-2">
              <div>
                <span className="font-bold">Não foi possível concluir a modelagem:</span>
                <p>{error}</p>
              </div>
              {needsKey && (
                <button
                  type="button"
                  onClick={openModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Configurar Chave de IA
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* AI Solution Results Display */}
      {solution && (
        <div className="bg-slate-50 rounded-3xl p-6 md:p-8 border border-slate-200/90 space-y-8 animate-fadeIn w-full shadow-sm">
          {/* Result Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">
                Resolução Analítica Concluída
              </span>
              <h4 className="text-xl md:text-2xl font-extrabold text-slate-800 mt-0.5">
                {solution.title}
              </h4>
            </div>
            <span className="text-xs font-bold bg-amber-100 text-amber-800 px-4 py-1.5 rounded-full border border-amber-200/80 w-fit">
              Dedução Analítica
            </span>
          </div>

          {/* Identified Parameters and Secondary Equations Summary Card */}
          {((solution.identifiedParameters && solution.identifiedParameters.length > 0) ||
            (solution.secondaryEquations && solution.secondaryEquations.length > 0) ||
            (solution.numericalSummary && solution.numericalSummary.hasNumericValues)) && (
            <div className="space-y-5 p-5 md:p-6 bg-gradient-to-br from-amber-50/90 via-emerald-50/60 to-indigo-50/60 rounded-2xl border border-amber-200/90 shadow-sm">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-800 border-b border-amber-200/60 pb-2">
                <Sliders className="w-4 h-4 text-amber-700" />
                <span>Dados, Parâmetros e Relações Identificados no Processo:</span>
              </div>

              {/* Secondary Equations Recognized */}
              {solution.secondaryEquations && solution.secondaryEquations.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-indigo-900 flex items-center gap-1.5">
                    <GitMerge className="w-4 h-4 text-indigo-700" /> Equações Secundárias / Relações Constitutivas Incorporadas:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {solution.secondaryEquations.map((eq: SecondaryEquation, idx: number) => (
                      <div key={idx} className="bg-white p-4 rounded-xl border border-indigo-200 text-xs md:text-sm space-y-1.5 shadow-2xs">
                        <div className="font-mono font-bold text-indigo-950 text-sm md:text-base">
                          <MathText math={eq.equation} />
                        </div>
                        <div className="text-xs text-slate-600">
                          <MathText math={eq.description} />
                        </div>
                        <div className="text-xs text-indigo-900 bg-indigo-50/80 p-2 rounded-lg border border-indigo-100">
                          <span className="font-semibold">Aplicação no balanço:</span> <MathText math={eq.application} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Identified Constants Grid */}
              {solution.identifiedParameters && solution.identifiedParameters.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Gauge className="w-4 h-4 text-amber-700" /> Constantes e Parâmetros Numéricos Detectados:
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {solution.identifiedParameters.map((param: IdentifiedParameter, idx: number) => {
                      const formattedExpr = formatParameterExpression(param.symbol, param.value, param.unit);
                      return (
                        <div key={idx} className="bg-white p-3 rounded-xl border border-slate-200/90 text-xs md:text-sm shadow-2xs space-y-1">
                          <div className="text-amber-900 font-bold font-mono text-sm md:text-base">
                            <MathText math={formattedExpr} />
                          </div>
                          {param.description && (
                            <div className="text-[11px] text-slate-500 truncate" title={param.description}>
                              {param.description}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Final Numerical Transfer Function Highlight Banner */}
              {solution.numericalSummary && solution.numericalSummary.hasNumericValues && (
                <div className="mt-3 pt-3 border-t border-amber-200/70 space-y-2.5">
                  <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-emerald-700" /> Função de Transferência Numérica Calculada:
                  </div>
                  {solution.numericalSummary.transferFunctionNumeric && (
                    <div className="bg-emerald-900 text-white p-4 md:p-5 rounded-2xl text-center shadow-inner overflow-x-auto text-base md:text-lg">
                      <MathText math={solution.numericalSummary.transferFunctionNumeric} block />
                    </div>
                  )}
                  {(solution.numericalSummary.tauNumeric || solution.numericalSummary.gainsNumeric) && (
                    <div className="flex flex-wrap gap-2.5 text-xs md:text-sm text-emerald-950 font-medium">
                      {solution.numericalSummary.tauNumeric && (
                        <span className="bg-white px-3 py-1.5 rounded-lg border border-emerald-200 shadow-2xs font-mono">
                          Constante de tempo:{" "}
                          <MathText
                            math={
                              solution.numericalSummary.tauNumeric.includes("=")
                                ? solution.numericalSummary.tauNumeric
                                : `\\tau = ${solution.numericalSummary.tauNumeric}`
                            }
                          />
                        </span>
                      )}
                      {solution.numericalSummary.gainsNumeric && (
                        <span className="bg-white px-3 py-1.5 rounded-lg border border-emerald-200 shadow-2xs font-mono">
                          Ganhos estáticos: <MathText math={solution.numericalSummary.gainsNumeric} />
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step by Step Cards a to h (Full Width, Larger Fonts) */}
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <h4 className="text-base md:text-lg font-bold text-slate-800 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-amber-600" /> Dedução Analítica dos 8 Passos Canônicos:
              </h4>
            </div>

            <div className="space-y-4">
              <StepCard letter="a" step={solution.stepA} badge="Análise de Linearidade" />
              <StepCard letter="b" step={solution.stepB} badge="Linearização de Taylor" />
              <StepCard letter="c" step={solution.stepC} badge="Substituição na EDO" />
              <StepCard letter="d" step={solution.stepD} badge="Variáveis de Desvio" />
              <StepCard letter="e" step={solution.stepE} badge="Regime Permanente" />
              <StepCard letter="f" step={solution.stepF} badge="Constantes Lineares" />
              <StepCard letter="g" step={solution.stepG} badge="Tau e Ganhos K" />
              <StepCard letter="h" step={solution.stepH} badge="Laplace & Diagrama" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
