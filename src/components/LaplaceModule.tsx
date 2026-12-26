import React, { useState } from "react";
import { BookOpen, Calculator, HelpCircle, Sparkles, KeyRound } from "lucide-react";
import { LaplaceResult } from "../types";
import MathText from "./MathText";
import { useAIConfig } from "../contexts/AIConfigContext";

// Standard reference examples
const examples = [
  {
    id: "ex-a",
    name: "Caso 1 (Inversa)",
    eq: "1 / (s^2 + 25)",
    type: "inverse",
    desc: "Inversa trigonométrica sen(wt)",
    solution: {
      title: "Resolução Passo a Passo - Caso 1",
      steps: [
        {
          stepNumber: 1,
          title: "Identificação do padrão",
          explanation: "O denominador possui o termo $s^2 + 25$, o que sugere uma função trigonométrica do tipo sen(wt) ou cos(wt) devido ao sinal positivo.",
          mathExpression: "Y(s) = \\frac{1}{s^2 + 25}"
        },
        {
          stepNumber: 2,
          title: "Ajuste do numerador",
          explanation: "A fórmula para sen(wt) é $w / (s^2 + w^2)$. Aqui, $w^2 = 25$, portanto $w = 5$. Precisamos de um 5 no numerador. Multiplicamos e dividimos por 5 para não alterar a equação.",
          mathExpression: "Y(s) = \\frac{1}{5} \\cdot \\frac{5}{s^2 + 5^2}"
        },
        {
          stepNumber: 3,
          title: "Aplicação da transformada inversa",
          explanation: "Agora, aplicamos a transformada inversa diretamente usando a fórmula correspondente da tabela.",
          mathExpression: "y(t) = \\frac{1}{5} \\operatorname{sen}(5t)"
        }
      ],
      finalResult: "y(t) = 0.2 sen(5t)",
      hints: ["A presença de s^2 + w^2 no denominador quase sempre indica relação com funções trigonométricas."]
    }
  },
  {
    id: "ex-b",
    name: "Caso 2 (Inversa)",
    eq: "1 / (s^2 + 6s + 9)",
    type: "inverse",
    desc: "Trinômio quadrado perfeito",
    solution: {
      title: "Resolução Passo a Passo - Caso 2",
      steps: [
        {
          stepNumber: 1,
          title: "Fatoração do denominador",
          explanation: "Reconhecemos o denominador $s^2 + 6s + 9$ como um trinômio quadrado perfeito da forma $(a+b)^2 = a^2 + 2ab + b^2$, ou seja, $(s+3)^2$.",
          mathExpression: "Y(s) = \\frac{1}{(s+3)^2}"
        },
        {
          stepNumber: 2,
          title: "Aplicação do teorema de translação",
          explanation: "Pela tabela de Laplace, sabemos que a transformada inversa de $1 / s^2$ é $t$. Devido ao deslocamento $(s+3)$, multiplicamos pelo fator exponencial $e^{-3t}$.",
          mathExpression: "y(t) = t \\cdot e^{-3t}"
        }
      ],
      finalResult: "y(t) = t e^{-3t}",
      hints: ["A dica importante aqui é fatorar o denominador primeiro sem inverter o sinal."]
    }
  },
  {
    id: "ex-c",
    name: "Caso 3 (Inversa)",
    eq: "2 / ((s^2 - 4)(s - 1))",
    type: "inverse",
    desc: "Frações parciais completas",
    solution: {
      title: "Resolução Passo a Passo - Caso 3",
      steps: [
        {
          stepNumber: 1,
          title: "Fatoração completa e frações parciais",
          explanation: "Fatoramos $s^2 - 4$ como $(s-2)(s+2)$. O denominador possui três polinômios de primeiro grau, logo devemos fazer Frações Parciais.",
          mathExpression: "Y(s) = \\frac{2}{(s-2)(s+2)(s-1)} = \\frac{a_1}{s-2} + \\frac{a_2}{s+2} + \\frac{a_3}{s-1}"
        },
        {
          stepNumber: 2,
          title: "Multiplicação pelo denominador",
          explanation: "Multiplicamos ambos os lados pelo denominador completo para obter a equação dos coeficientes.",
          mathExpression: "2 = a_1(s+2)(s-1) + a_2(s-2)(s-1) + a_3(s-2)(s+2)"
        },
        {
          stepNumber: 3,
          title: "Resolução do sistema para encontrar as constantes",
          explanation: "Substituindo as raízes s = 2, s = -2 e s = 1 na equação, ou agrupando os termos em s^2, s e constante, obtemos o sistema linear de equações.",
          mathExpression: "\\begin{cases} a_1 + a_2 + a_3 = 0 \\\\ a_1 - 3a_2 = 0 \\\\ -2a_1 + 2a_2 - 4a_3 = 2 \\end{cases} \\implies \\begin{cases} a_1 = 1/2 \\\\ a_2 = 1/6 \\\\ a_3 = -2/3 \\end{cases}"
        },
        {
          stepNumber: 4,
          title: "Transformada de Laplace Inversa",
          explanation: "Substituímos as constantes de volta e aplicamos a transformada inversa para cada fração simples da forma $1 / (s-a) \\to e^{at}$.",
          mathExpression: "y(t) = \\frac{1}{2}e^{2t} + \\frac{1}{6}e^{-2t} - \\frac{2}{3}e^{t}"
        }
      ],
      finalResult: "y(t) = 0.5 e^{2t} + 0.167 e^{-2t} - 0.667 e^{t}",
      hints: ["Quando o denominador possuir mais de um polinômio, o caminho padrão é a expansão em Frações Parciais."]
    }
  },
  {
    id: "ex-ode-a",
    name: "Caso 4 (EDO)",
    eq: "dx/dt + 3x = 0, x(0) = 2",
    type: "forward",
    desc: "EDO de 1ª ordem homogênea",
    solution: {
      title: "Resolução da EDO por Laplace",
      steps: [
        {
          stepNumber: 1,
          title: "Aplicação da transformada de Laplace nos termos",
          explanation: "Aplicamos a transformada em cada termo: $dx/dt \\to sX(s) - x(0)$ e $3x \\to 3X(s)$.",
          mathExpression: "\\mathcal{L}\\{dx/dt\\} + 3\\mathcal{L}\\{x\\} = 0 \\implies [sX(s) - x(0)] + 3X(s) = 0"
        },
        {
          stepNumber: 2,
          title: "Substituição da condição inicial",
          explanation: "Substituímos a condição inicial $x(0) = 2$ na equação algébrica resultante.",
          mathExpression: "sX(s) - 2 + 3X(s) = 0"
        },
        {
          stepNumber: 3,
          title: "Isolamento de X(s)",
          explanation: "Agrupamos os termos em $X(s)$ e isolamos a função de transferência.",
          mathExpression: "(s + 3)X(s) = 2 \\implies X(s) = \\frac{2}{s+3}"
        },
        {
          stepNumber: 4,
          title: "Aplicação da transformada inversa",
          explanation: "Aplicamos a transformada de Laplace inversa para retornar ao domínio do tempo.",
          mathExpression: "x(t) = 2e^{-3t}"
        }
      ],
      finalResult: "x(t) = 2 e^{-3t}",
      hints: ["A transformada da primeira derivada sempre traz a condição inicial: sX(s) - x(0)."]
    }
  },
  {
    id: "ex-quad-irreducible",
    name: "Caso 5 (Fatores Quadráticos)",
    eq: "s / ((s^2 + a^2)*(s^2 + b^2))",
    type: "inverse",
    desc: "Frações parciais com denominadores quadráticos",
    solution: {
      title: "Cálculo da Transformada Inversa de Laplace",
      steps: [
        {
          stepNumber: 1,
          title: "Expansão analítica em frações parciais",
          explanation: "Como os fatores do denominador são quadráticos irredutíveis $(s^2 + a^2)$ e $(s^2 + b^2)$, propomos a decomposição analítica convencional com termos lineares no numerador $(As + B)$ e $(Cs + D)$.",
          mathExpression: "\\frac{s}{(s^2 + a^2)(s^2 + b^2)} = \\frac{As + B}{s^2 + a^2} + \\frac{Cs + D}{s^2 + b^2}"
        },
        {
          stepNumber: 2,
          title: "Igualdade dos numeradores e determinação dos coeficientes",
          explanation: "Multiplicando ambos os lados pelo denominador comum $(s^2 + a^2)(s^2 + b^2)$: $s = (As + B)(s^2 + b^2) + (Cs + D)(s^2 + a^2)$. Como o primeiro membro é estritamente ímpar em $s$, temos $B = 0$ e $D = 0$. Igualando os termos em $s^3$ e $s^1$: $A + C = 0 \\implies C = -A$ e $A b^2 + C a^2 = 1 \\implies A(b^2 - a^2) = 1$.",
          mathExpression: "A = \\frac{1}{b^2 - a^2}, \\quad B = 0, \\quad C = -\\frac{1}{b^2 - a^2}, \\quad D = 0"
        },
        {
          stepNumber: 3,
          title: "Reescrita em frações parciais elementares",
          explanation: "Substituindo os coeficientes encontrados na decomposição e colocando o termo constante em evidência:",
          mathExpression: "Y(s) = \\frac{1}{b^2 - a^2} \\left[ \\frac{s}{s^2 + a^2} - \\frac{s}{s^2 + b^2} \\right]"
        },
        {
          stepNumber: 4,
          title: "Aplicação da transformada inversa termo a termo",
          explanation: "Pela tabela de Laplace, sabemos que $\\mathcal{L}^{-1}\\{\\frac{s}{s^2 + \\omega^2}\\} = \\cos(\\omega t)$. Aplicando a cada termo com frequências angulares $a$ e $b$:",
          mathExpression: "y(t) = \\frac{1}{b^2 - a^2} \\left( \\cos(at) - \\cos(bt) \\right)"
        }
      ],
      finalResult: "y(t) = \\frac{1}{b^2 - a^2} \\left( \\cos(at) - \\cos(bt) \\right)",
      hints: [
        "Fatores quadráticos com 's' no numerador geram cossenos; se o numerador for constante pura, geram senos.",
        "Para o caso particular a = b, o denominador torna-se (s^2 + a^2)^2, cuja transformada inversa gera termos da forma t \\cdot \\sin(at)."
      ]
    }
  }
];

// Helper to ensure the initial header above Step 1 never contains equation formulas or raw math symbols
const getInitialHeaderTitle = (title: string | undefined, type: "forward" | "inverse"): string => {
  if (!title) {
    return type === "inverse"
      ? "Cálculo da Transformada Inversa de Laplace"
      : "Cálculo da Transformada de Laplace";
  }

  // Preserve explicit preset study cases
  if (/^Resolução Passo a Passo - Caso \d+/i.test(title)) {
    return title;
  }
  if (/^Resolução da EDO por Laplace/i.test(title)) {
    return title;
  }

  // Any custom calculation or if title has equation, dollar signs, or formulas:
  // Must be strictly: "Cálculo da Transformada Inversa de Laplace" or "Cálculo da Transformada de Laplace"
  const lower = title.toLowerCase();
  if (lower.includes("inversa") || type === "inverse") {
    return "Cálculo da Transformada Inversa de Laplace";
  }
  return "Cálculo da Transformada de Laplace";
};

export default function LaplaceModule() {
  const { isConfigured, openModal, getAIHeaders } = useAIConfig();
  const [customEquation, setCustomEquation] = useState("");
  const [transformType, setTransformType] = useState<"forward" | "inverse">("forward");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsKey, setNeedsKey] = useState(false);
  const [solution, setSolution] = useState<LaplaceResult | null>(null);

  const handleSelectExample = (ex: typeof examples[0]) => {
    setCustomEquation(ex.eq);
    setTransformType(ex.type as "forward" | "inverse");
    setSolution(ex.solution);
    setError(null);
    setNeedsKey(false);
  };

  const handleSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customEquation.trim()) return;

    if (!isConfigured) {
      setNeedsKey(true);
      setError("Configure sua própria chave API de IA para calcular novas transformadas passo a passo.");
      openModal();
      return;
    }

    setLoading(true);
    setError(null);
    setNeedsKey(false);
    setSolution(null);

    try {
      const response = await fetch("/api/laplace-transform", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...getAIHeaders(),
        },
        body: JSON.stringify({
          equation: customEquation,
          type: transformType,
        }),
      });

      if (!response.ok) {
        let errorMsg = "Erro ao conectar com o solucionador de Laplace.";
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
        } catch (e) {
          errorMsg = `Erro ${response.status}: Resposta inesperada do servidor.`;
        }
        throw new Error(errorMsg);
      }

      let data;
      try {
        data = await response.json();
      } catch (jsonErr) {
        throw new Error("A resposta recebida do solucionador não é um JSON válido. Por favor, tente novamente.");
      }
      if (data) {
        // Garantir que a mensagem inicial não contenha a equação nem símbolos estranhos
        data.title = transformType === "inverse"
          ? "Cálculo da Transformada Inversa de Laplace"
          : "Cálculo da Transformada de Laplace";
      }
      setSolution(data);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Ocorreu um erro ao calcular a transformada.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8" id="laplace-module">
      {/* Introduction Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium">
            <Sparkles className="w-4 h-4" /> Módulo de Aprendizado
          </div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">1. Transformada de Laplace</h2>
          <p className="text-slate-600 leading-relaxed">
            A Transformada de Laplace converte equações diferenciais lineares em equações algébricas mais fáceis de resolver. No controle de processos, ela é fundamental para encontrar funções de transferência que descrevem o comportamento dinâmico de equipamentos como tanques, reatores e trocadores de calor.
          </p>
        </div>
      </div>

      {/* Grid: Formulas Table & Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 max-w-full">
        
        {/* Quick Reference Table */}
        <div className="lg:col-span-5 space-y-6 min-w-0 w-full overflow-hidden">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" /> Tabela de Laplace Útil
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-500 uppercase">
                    <th className="py-2 font-semibold">Função t, f(t)</th>
                    <th className="py-2 font-semibold">Laplace, F(s)</th>
                  </tr>
                </thead>
                <tbody className="text-sm divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="py-3 text-slate-900 font-medium">1 (Degrau)</td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{1}{s}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="t" /> (Rampa)</td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{1}{s^2}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="e^{-at}" /> (Exponencial)</td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{1}{s + a}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="\operatorname{sen}(\omega t)" /> (Seno)</td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{\omega}{s^2 + \omega^2}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="\cos(\omega t)" /> (Cosseno)</td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{s}{s^2 + \omega^2}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="t^n" /></td>
                    <td className="py-3 text-indigo-700"><MathText math="\frac{n!}{s^{n+1}}" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="\frac{dy}{dt}" /> (Derivada)</td>
                    <td className="py-3 text-indigo-700"><MathText math="s Y(s) - y(0)" /></td>
                  </tr>
                  <tr>
                    <td className="py-3 text-slate-900 font-medium"><MathText math="\frac{d^2y}{dt^2}" /> (2ª Derivada)</td>
                    <td className="py-3 text-indigo-700"><MathText math="s^2 Y(s) - s \, y(0) - y'(0)" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="mt-4 p-3 bg-amber-50 rounded-lg text-xs text-amber-800 leading-relaxed border border-amber-100 flex gap-2">
              <HelpCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Dica Teórica:</strong> Se o denominador contiver uma soma de quadrados com termo <strong>s</strong> no numerador, use cosseno; se for apenas constante no numerador, use seno e ajuste o ganho!
              </span>
            </div>
          </div>

          {/* Quick Reference Examples Card */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-4">Casos de Estudo Resolvidos</h3>
            <div className="space-y-3">
              {examples.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => handleSelectExample(ex)}
                  className="w-full text-left p-3 rounded-xl border border-slate-100 hover:border-indigo-100 hover:bg-indigo-50/30 transition-all flex flex-col gap-1 group"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-700 text-sm group-hover:text-indigo-700">{ex.name}</span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">{ex.type === "inverse" ? "Inversa" : "Direta"}</span>
                  </div>
                  <code className="text-xs text-slate-500 font-mono bg-slate-50 px-2 py-1 rounded block mt-1 w-fit">{ex.eq}</code>
                  <span className="text-xs text-slate-400 mt-1 italic">{ex.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Dynamic Calculator Panel */}
        <div className="lg:col-span-7 space-y-6 min-w-0 w-full overflow-hidden">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
            <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
              <Calculator className="w-5 h-5 text-indigo-600" /> Solucionador Inteligente de Laplace
            </h3>
            
            <form onSubmit={handleSolve} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Escreva sua equação diferencial ou função (de t ou s):
                </label>
                <input
                  type="text"
                  placeholder="Ex: s / ((s^2 + a^2)*(s^2 + b^2)) ou 1 / (s^2 + 25) ou dy/dt + 3y = 0"
                  value={customEquation}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomEquation(val);
                    // Smart detection: if expression contains 's' but no derivatives or 't', auto-select inverse
                    if (/\b(s)\b/i.test(val) && !/\b(d[a-z]\/dt|y'|x'|\bt\b)/i.test(val)) {
                      setTransformType("inverse");
                    } else if (/\b(d[a-z]\/dt|y'|x'|\bt\b)/i.test(val)) {
                      setTransformType("forward");
                    }
                  }}
                  className="w-full p-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-sm shadow-inner"
                />
              </div>

              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                  <input
                    type="radio"
                    name="transformType"
                    checked={transformType === "forward"}
                    onChange={() => setTransformType("forward")}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  Transformada Direta (t ➔ s)
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700">
                  <input
                    type="radio"
                    name="transformType"
                    checked={transformType === "inverse"}
                    onChange={() => setTransformType("inverse")}
                    className="text-indigo-600 focus:ring-indigo-500"
                  />
                  Transformada Inversa (s ➔ t)
                </label>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Calculando passo a passo...</span>
                  </>
                ) : (
                  <span>Calcular e Explicar Passo a Passo</span>
                )}
              </button>
            </form>

            {error && (
              <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm space-y-2.5">
                <div>
                  <strong>Atenção:</strong> {error}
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
            )}
          </div>

          {/* Results Step-by-Step Render */}
          {solution && (
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 space-y-6 animate-fadeIn w-full min-w-0 overflow-x-hidden">
              <div className="flex justify-between items-center border-b border-slate-200 pb-3">
                <h4 className="text-lg font-bold text-slate-800">
                  {getInitialHeaderTitle(solution.title, transformType)}
                </h4>
                <span className="text-xs bg-indigo-100 text-indigo-800 px-3 py-1 rounded-full font-medium">Resolvido</span>
              </div>

              <div className="space-y-6">
                {Array.isArray(solution.steps) && solution.steps.map((step, idx) => (
                  <div key={`step-${step.stepNumber ?? idx}-${idx}`} className="flex gap-4 items-start max-w-full">
                    <div className="w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                      {step.stepNumber}
                    </div>
                    <div className="space-y-2 bg-white rounded-xl p-4 border border-slate-100 shadow-sm flex-1 min-w-0 max-w-full overflow-hidden">
                      <h5 className="font-semibold text-slate-800 text-sm">
                        <MathText math={step.title} />
                      </h5>
                      <p className="text-slate-600 text-xs leading-relaxed max-w-full overflow-hidden">
                        <MathText math={step.explanation} />
                      </p>
                      <div className="bg-slate-50 p-3 rounded-lg text-center border border-slate-100 text-indigo-900 overflow-x-auto max-w-full min-w-0">
                        <MathText math={step.mathExpression} block />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Final Conclusion Box */}
              <div className="bg-indigo-900 text-white rounded-xl p-5 space-y-2 shadow-md w-full min-w-0 overflow-hidden">
                <span className="text-xs text-indigo-300 uppercase tracking-wider font-semibold block">Resultado Final</span>
                <div className="font-sans text-xl font-bold bg-indigo-950 p-3 rounded-lg text-center select-all overflow-x-auto max-w-full min-w-0">
                  <MathText math={solution.finalResult} />
                </div>
              </div>

              {/* Hints Box */}
              {solution.hints && solution.hints.length > 0 && (
                <div className="p-4 bg-amber-50 rounded-xl border border-amber-100">
                  <h5 className="font-semibold text-amber-800 text-xs uppercase tracking-wider mb-2">Dicas de Estudo</h5>
                  <ul className="list-disc pl-5 text-xs text-amber-900 space-y-1">
                    {solution.hints.map((hint, i) => (
                      <li key={i}>
                        <MathText math={hint} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
