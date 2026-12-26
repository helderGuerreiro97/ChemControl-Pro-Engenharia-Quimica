import React, { useState, useMemo } from "react";
import {
  Layers,
  Shuffle,
  Compass,
  Sliders,
  Sparkles,
} from "lucide-react";
import MathText from "./MathText";
import BlockDiagramWorkbench from "./BlockDiagramWorkbench";
import StabilityWorkbench from "./StabilityWorkbench";

export default function DiagramsModule() {
  const [activeSubTab, setActiveSubTab] = useState<"diagram" | "stability" | "offset">("diagram");

  // Offset Tab state
  const [offsetKc, setOffsetKc] = useState(1.4);
  const [offsetKp, setOffsetKp] = useState(-0.5);
  const [offsetKt, setOffsetKt] = useState(1.0);
  const [offsetDist, setOffsetDist] = useState(1.0);

  // Offset Calculation
  const offsetCalc = useMemo(() => {
    const Gol0 = offsetKc * offsetKp * offsetKt;
    const denom = 1 + Gol0;
    const offsetVal = denom !== 0 ? (offsetDist * offsetKp) / denom : 0;
    return {
      G_ol_0: Gol0,
      denominator: denom,
      offsetVal: offsetVal,
    };
  }, [offsetKc, offsetKp, offsetKt, offsetDist]);

  return (
    <div className="space-y-8" id="diagrams-module">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Módulo 3: Álgebra de Blocos e Estabilidade
            </div>
            <h2 className="text-2xl font-bold text-slate-800 tracking-tight mt-1">
              Redução de Diagramas de Blocos, Estabilidade e Offset
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
              Laboratório completo para construção interativa de diagramas de blocos, análise analítica de estabilidade por substituição direta e cálculo de erro em regime permanente.
            </p>
          </div>
        </div>

        {/* Sub-tabs navigation */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          <button
            onClick={() => setActiveSubTab("diagram")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "diagram"
                ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/20"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <Layers className="w-4 h-4" /> Diagrama de Blocos
          </button>
          <button
            onClick={() => setActiveSubTab("stability")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "stability"
                ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/20"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <Shuffle className="w-4 h-4" /> Substituição Direta & Estabilidade
          </button>
          <button
            onClick={() => setActiveSubTab("offset")}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeSubTab === "offset"
                ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/20"
                : "bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            <Compass className="w-4 h-4" /> Cálculo de Offset (Teorema do Valor Final)
          </button>
        </div>
      </div>

      {/* Tab 1: Interactive Block Diagram Workbench */}
      {activeSubTab === "diagram" && <BlockDiagramWorkbench />}

      {/* Tab 2: Direct Substitution & Stability Workbench */}
      {activeSubTab === "stability" && <StabilityWorkbench />}

      {/* Tab 3: Offset & Final Value Theorem */}
      {activeSubTab === "offset" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sliders panel */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600" /> Variáveis de Sintonia
              </h3>

              {/* Slider offsetKc */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Ganho do Controlador (<MathText math="K_c" />):</span>
                  <span className="font-mono text-emerald-700">{offsetKc.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-5.0"
                  max="5.0"
                  step="0.05"
                  value={offsetKc}
                  onChange={(e) => setOffsetKc(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Slider offsetKp */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Ganho do Processo (<MathText math="K_p" />):</span>
                  <span className="font-mono text-emerald-700">{offsetKp.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="-2.0"
                  max="2.0"
                  step="0.05"
                  value={offsetKp}
                  onChange={(e) => setOffsetKp(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Slider offsetKt */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Ganho do Transmissor (<MathText math="K_t" />):</span>
                  <span className="font-mono text-emerald-700">{offsetKt.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="5.0"
                  step="0.1"
                  value={offsetKt}
                  onChange={(e) => setOffsetKt(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>

              {/* Slider offsetDist */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Perturbação de Carga (<MathText math="\Delta D" />):</span>
                  <span className="font-mono text-emerald-700">{offsetDist.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="5.0"
                  step="0.1"
                  value={offsetDist}
                  onChange={(e) => setOffsetDist(parseFloat(e.target.value))}
                  className="w-full accent-emerald-600 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Right panel */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Compass className="w-5 h-5 text-emerald-600" /> Offset e Teorema do Valor Final
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                O <strong>Offset</strong> é o erro permanente que surge após uma perturbação de carga devido a limitações no ganho do sistema. Através do teorema do valor final com <MathText math="s \to 0" />, calculamos exatamente esse erro terminal:
              </p>

              {/* Display dynamic offset */}
              <div className="bg-slate-900 text-white p-6 rounded-xl space-y-2 shadow-sm text-center">
                <span className="text-[10px] text-emerald-300 uppercase tracking-wider font-semibold block">
                  Erro Permanente Terminal (Offset)
                </span>
                <div className="text-3xl font-mono font-bold select-all text-emerald-400 mb-1">
                  {offsetCalc.offsetVal.toFixed(4)} %
                </div>
                <div className="text-xs text-slate-300 bg-slate-950 p-2.5 rounded-lg inline-block border border-slate-800">
                  <MathText math="\text{Offset} = \frac{\Delta D \cdot K_p}{1 + K_c \cdot K_p \cdot K_t}" />
                </div>
              </div>

              {/* Dynamic steps detailed calculation */}
              <div className="space-y-4 font-sans text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div>
                  <div className="font-bold text-slate-900 mb-1">
                    Passo 1: Encontrar o Ganho de Malha Aberta (<MathText math="G_{ol}(0)" />)
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                    <MathText
                      math={`G_{ol}(0) = K_c \\cdot K_p \\cdot K_t = (${offsetKc.toFixed(2)}) \\cdot (${offsetKp.toFixed(2)}) \\cdot (${offsetKt.toFixed(2)}) = ${offsetCalc.G_ol_0.toFixed(4)}`}
                    />
                  </div>
                </div>

                <div>
                  <div className="font-bold text-slate-900 mb-1">
                    Passo 2: Aplicar o Teorema do Valor Final (<MathText math="\lim_{s \to 0} s Y(s)" />)
                  </div>
                  <div className="space-y-2 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math={`\\text{Offset} = \\frac{\\Delta D \\cdot K_p}{1 + G_{ol}(0)}`} />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText
                        math={`\\text{Offset} = \\frac{${offsetDist.toFixed(1)} \\cdot (${offsetKp.toFixed(2)})}{1 + ${offsetCalc.G_ol_0.toFixed(4)}}`}
                      />
                    </div>
                    <div className="bg-emerald-50 text-emerald-950 p-2.5 rounded border border-emerald-200 w-fit font-semibold">
                      <MathText
                        math={`\\text{Offset} = \\frac{${(offsetDist * offsetKp).toFixed(3)}}{${offsetCalc.denominator.toFixed(4)}} = ${offsetCalc.offsetVal.toFixed(4)}\\%`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
