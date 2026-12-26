import React, { useState, useMemo } from "react";
import { Sliders, Activity, AlertCircle, FileText } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine
} from "recharts";
import MathText from "./MathText";

// Helper para renderizar crachá/etiqueta com fundo branco e sombra em PRIMEIRO PLANO (evita sobreposição)
const renderVerticalRefBadge = (
  props: any,
  text: string,
  color: string,
  yOffset = 6
) => {
  if (!props || !props.viewBox) return null;
  const { x, y } = props.viewBox;
  if (typeof x !== "number" || isNaN(x)) return null;

  const textWidth = Math.max(58, text.length * 6.8 + 18);
  const badgeHeight = 22;
  const topY = (y || 15) + yOffset;
  
  // Evitar que o crachá saia da borda esquerda se a linha estiver em x = 0 (t0 = 0s)
  let badgeLeft = x - textWidth / 2;
  if (badgeLeft < 6) {
    badgeLeft = 6;
  }

  return (
    <g className="pointer-events-none select-none" style={{ filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.18))" }}>
      <rect
        x={badgeLeft}
        y={topY}
        width={textWidth}
        height={badgeHeight}
        rx={5}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
        fillOpacity={1}
      />
      <text
        x={badgeLeft + textWidth / 2}
        y={topY + 15}
        textAnchor="middle"
        fill={color}
        fontSize={11}
        fontWeight={700}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {text}
      </text>
    </g>
  );
};

// Helper para renderizar crachá/etiqueta com fundo branco e sombra em PRIMEIRO PLANO para linhas horizontais
const renderHorizontalRefBadge = (
  props: any,
  text: string,
  color: string,
  xOffsetFromRight: number
) => {
  if (!props || !props.viewBox) return null;
  const { x, y, width } = props.viewBox;
  if (typeof y !== "number" || isNaN(y)) return null;

  const textWidth = Math.max(60, text.length * 6.8 + 18);
  const badgeHeight = 22;
  const chartLeft = typeof x === "number" ? x : 20;
  const chartWidth = typeof width === "number" && width > 0 ? width : 500;
  
  let badgeX = chartLeft + chartWidth - xOffsetFromRight - textWidth;
  if (badgeX < chartLeft + 5) {
    badgeX = chartLeft + 5;
  }
  const badgeY = Math.max(3, y - badgeHeight / 2);

  return (
    <g className="pointer-events-none select-none" style={{ filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.18))" }}>
      <rect
        x={badgeX}
        y={badgeY}
        width={textWidth}
        height={badgeHeight}
        rx={5}
        fill="#ffffff"
        stroke={color}
        strokeWidth={2}
        fillOpacity={1}
      />
      <text
        x={badgeX + textWidth / 2}
        y={badgeY + 15}
        textAnchor="middle"
        fill={color}
        fontSize={11}
        fontWeight={700}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
      >
        {text}
      </text>
    </g>
  );
};

export default function SmithModule() {
  const [activeSubTab, setActiveSubTab] = useState<"fopdt" | "secondOrder">("fopdt");

  // --- FOPDT STATE ---
  // Modificados pelo usuário: Início do Degrau (t0), Vi e Vf.
  // A Magnitude do Degrau (ΔU) possui valor fixo em ΔU = 5 conforme especificação.
  const [fopdtT0, setFopdtT0] = useState<number>(0.0);
  const [fopdtVi, setFopdtVi] = useState<number>(0.02);
  const [fopdtVf, setFopdtVf] = useState<number>(0.118);
  const fopdtDu = 5.0; // Magnitude do Degrau fixa em ΔU = 5

  // Parâmetros dinâmicos do processo de referência FOPDT (Constante de tempo e tempo morto)
  const fopdtTau = 4.5;
  const fopdtTd = 4.5;

  // --- SECOND ORDER STATE ---
  const [secMaxY, setSecMaxY] = useState<number>(4.4);
  const [secVf, setSecVf] = useState<number>(3.2);
  const [secTp, setSecTp] = useState<number>(1.2);
  const [secDu, setSecDu] = useState<number>(1.0);

  // --- FOPDT CALCULATIONS ---
  const fopdtCalc = useMemo(() => {
    const deltaY = fopdtVf - fopdtVi;
    const Kp = deltaY / fopdtDu;
    
    // Amplitudes de Smith (28,3% e 63,2% da variação total)
    const y1 = 0.283 * deltaY + fopdtVi;
    const y2 = 0.632 * deltaY + fopdtVi;

    // Constante de tempo e tempo morto
    const tau = fopdtTau;
    const td = fopdtTd;

    // O tempo morto (td) inicia exatamente quando o degrau é ativado em t0.
    // Assim, a curva começa a responder fisicamente em: tResponseStart = t0 + td.
    const tResponseStart = fopdtT0 + td;

    // Os tempos t1 e t2 são identificados diretamente da curva física:
    // Em y1 (28,3% de subida): t1 = t0 + td + tau / 3
    // Em y2 (63,2% de subida): t2 = t0 + td + tau
    const t1 = tResponseStart + tau / 3;
    const t2 = tResponseStart + tau;

    return {
      deltaY,
      Kp,
      y1,
      y2,
      tau,
      td,
      tResponseStart,
      t1,
      t2,
    };
  }, [fopdtT0, fopdtVi, fopdtVf]);

  // Dynamic maximum time for chart domain
  const fopdtMaxT = useMemo(() => {
    return Math.max(25, Math.ceil((fopdtT0 + fopdtCalc.td + 4.5 * fopdtCalc.tau) / 5) * 5);
  }, [fopdtT0, fopdtCalc.td, fopdtCalc.tau]);

  // Generate FOPDT Plot Data
  const fopdtData = useMemo(() => {
    const points: Array<{ tempo: number; Saída: number; Degrau: number }> = [];
    const { tau, tResponseStart } = fopdtCalc;
    const maxT = fopdtMaxT;
    const stepSize = Math.max(0.05, parseFloat((maxT / 250).toFixed(2)));

    // Ponto inicial t = 0
    if (fopdtT0 > 0) {
      points.push({
        tempo: 0,
        Saída: parseFloat(fopdtVi.toFixed(4)),
        Degrau: 0
      });
      // Ponto logo antes do degrau
      const tPre = Math.max(0, parseFloat((fopdtT0 - 0.001).toFixed(3)));
      if (tPre > 0) {
        points.push({
          tempo: tPre,
          Saída: parseFloat(fopdtVi.toFixed(4)),
          Degrau: 0
        });
      }
    }

    // Ponto no exato instante de ativação do degrau t0
    points.push({
      tempo: parseFloat(fopdtT0.toFixed(2)),
      Saída: parseFloat(fopdtVi.toFixed(4)),
      Degrau: parseFloat(fopdtDu.toFixed(2))
    });

    // Ponto no término do tempo morto (início da resposta física da saída)
    if (tResponseStart <= maxT) {
      const tDeadPre = Math.max(fopdtT0, parseFloat((tResponseStart - 0.001).toFixed(3)));
      points.push({
        tempo: tDeadPre,
        Saída: parseFloat(fopdtVi.toFixed(4)),
        Degrau: parseFloat(fopdtDu.toFixed(2))
      });
      points.push({
        tempo: parseFloat(tResponseStart.toFixed(2)),
        Saída: parseFloat(fopdtVi.toFixed(4)),
        Degrau: parseFloat(fopdtDu.toFixed(2))
      });
    }

    for (let t = 0; t <= maxT + 0.001; t += stepSize) {
      const tVal = parseFloat(t.toFixed(2));
      
      // Evitar duplicidade com pontos singulares já inseridos
      if (Math.abs(tVal - fopdtT0) < stepSize / 2 || Math.abs(tVal - tResponseStart) < stepSize / 2) {
        continue;
      }

      let inputVal = 0;
      let output = fopdtVi;

      // O degrau passa a ser ativo a partir de t0
      if (tVal >= fopdtT0) {
        inputVal = fopdtDu;
      }

      // A saída só se move após o tempo morto: t >= t0 + td
      if (tVal >= tResponseStart) {
        output = fopdtVi + (fopdtVf - fopdtVi) * (1 - Math.exp(-(tVal - tResponseStart) / tau));
      }

      points.push({
        tempo: tVal,
        Saída: parseFloat(output.toFixed(4)),
        Degrau: parseFloat(inputVal.toFixed(2))
      });
    }

    points.sort((a, b) => a.tempo - b.tempo);
    return points;
  }, [fopdtT0, fopdtVi, fopdtVf, fopdtCalc, fopdtMaxT]);

  // --- FOPDT INTERDEPENDENT HANDLERS ---
  // 1. Modificar Início do Degrau (t0)
  const handleFopdtT0Change = (newT0: number) => {
    setFopdtT0(Math.max(0, parseFloat(newT0.toFixed(1))));
  };

  // 2. Modificar Valor Inicial (Vi)
  const handleFopdtViChange = (newVi: number) => {
    setFopdtVi(newVi);
    if (newVi >= fopdtVf - 0.005) {
      setFopdtVf(parseFloat((newVi + 0.05).toFixed(3)));
    }
  };

  // 3. Modificar Valor Final (Vf)
  const handleFopdtVfChange = (newVf: number) => {
    const safeVf = Math.max(fopdtVi + 0.005, newVf);
    setFopdtVf(parseFloat(safeVf.toFixed(3)));
  };

  // --- SECOND ORDER CALCULATIONS ---
  const secCalc = useMemo(() => {
    const deltaY = secVf; // Starts from 0 for standard
    const Kp = secDu !== 0 ? deltaY / secDu : 0;

    // Overshoot
    const OS = secVf !== 0 ? (secMaxY - secVf) / secVf : 0;
    
    // Damping ratio (xi)
    let xi = 0;
    if (OS > 0) {
      const lnOS = Math.log(OS);
      xi = Math.sqrt((lnOS * lnOS) / (Math.PI * Math.PI + lnOS * lnOS));
    }

    // Time constant (tau)
    let tau = 0.1;
    if (xi < 1 && xi > 0) {
      tau = (secTp * Math.sqrt(1 - xi * xi)) / Math.PI;
    }

    // Coefficients
    const tau2 = tau * tau;
    const twoXiTau = 2 * xi * tau;

    return {
      Kp,
      OS,
      xi,
      tau,
      tau2,
      twoXiTau
    };
  }, [secMaxY, secVf, secTp, secDu]);

  // Dynamic maximum time for second order chart
  const secMaxT = useMemo(() => {
    return Math.max(10, Math.ceil((1 + 5 * secCalc.tau / Math.max(0.1, secCalc.xi)) / 2) * 2);
  }, [secCalc.tau, secCalc.xi]);

  // Generate Second Order Plot Data with initial baseline from t=0 to 1s
  const secData = useMemo(() => {
    const points = [];
    const { Kp, xi, tau } = secCalc;
    const maxT = secMaxT;
    const omegaN = 1 / tau;
    const omegaD = omegaN * Math.sqrt(Math.max(0.001, 1 - xi * xi));
    const phi = Math.acos(Math.min(1, Math.max(-1, xi)));
    const t0 = 1.0; // Initial zero time from 0 to 1s before step

    for (let t = 0; t <= maxT + 0.001; t += 0.05) {
      const tVal = parseFloat(t.toFixed(2));
      let inputVal = 0;
      let output = 0;

      if (tVal >= t0) {
        inputVal = secDu;
        const tRel = tVal - t0;
        if (xi < 1) {
          const factor = Math.exp(-xi * omegaN * tRel) / Math.sqrt(Math.max(0.001, 1 - xi * xi));
          output = Kp * secDu * (1 - factor * Math.sin(omegaD * tRel + phi));
        } else {
          output = Kp * secDu * (1 - Math.exp(-omegaN * tRel));
        }
      }

      points.push({
        tempo: tVal,
        Saída: parseFloat(Math.max(0, output).toFixed(4)),
        Degrau: parseFloat(inputVal.toFixed(2))
      });
    }
    return points;
  }, [secDu, secCalc, secMaxT]);

  // --- SECOND ORDER INTERDEPENDENT HANDLERS ---
  const handleSecDuChange = (newDu: number) => {
    if (newDu <= 0) return;
    const currentKp = secDu > 0 ? secVf / secDu : 3.2;
    const currentOS = secCalc.OS > 0 ? secCalc.OS : 0.375;
    setSecDu(newDu);
    const newVf = currentKp * newDu;
    setSecVf(parseFloat(newVf.toFixed(2)));
    setSecMaxY(parseFloat((newVf * (1 + currentOS)).toFixed(2)));
  };

  const handleSecMaxYChange = (newMaxY: number) => {
    setSecMaxY(newMaxY);
    if (newMaxY <= secVf + 0.05) {
      setSecVf(parseFloat(Math.max(0.1, newMaxY - 0.1).toFixed(2)));
    }
  };

  const handleSecVfChange = (newVf: number) => {
    setSecVf(newVf);
    if (newVf >= secMaxY - 0.05) {
      setSecMaxY(parseFloat((newVf * 1.25).toFixed(2)));
    }
  };

  // Carregar Caso Prático Típico (FOPDT)
  const loadPresetFopdt1 = () => {
    setFopdtT0(0.0);
    setFopdtVi(0.02);
    setFopdtVf(0.118);
  };

  // Carregar Caso Prático Típico (2ª Ordem Subamortecido)
  const loadPresetSec1 = () => {
    setSecMaxY(4.4);
    setSecVf(3.2);
    setSecTp(1.2);
    setSecDu(1.0);
  };

  return (
    <div className="space-y-8" id="smith-module">
      {/* Intro Card */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-sm font-medium">
            <Activity className="w-4 h-4" /> Simulação Interativa
          </div>
          <h2 className="text-2xl font-bold text-slate-800 tracking-tight">2. Identificação</h2>
          <p className="text-slate-600 leading-relaxed">
            A Identificação de Sistemas permite estimar a função de transferência dinâmica aproximada baseando-se no ensaio com degrau do processo. O tempo morto (<MathText math="t_d" />) inicia exatamente no momento da perturbação no sinal de entrada (<MathText math="t_0" />).
          </p>
        </div>
      </div>

      {/* Tabs Switcher for FOPDT vs 2nd Order */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab("fopdt")}
          className={`py-3 px-6 font-medium text-sm border-b-2 transition-all ${
            activeSubTab === "fopdt"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Sistemas de 1ª Ordem + Tempo Morto (FOPDT)
        </button>
        <button
          onClick={() => setActiveSubTab("secondOrder")}
          className={`py-3 px-6 font-medium text-sm border-b-2 transition-all ${
            activeSubTab === "secondOrder"
              ? "border-indigo-600 text-indigo-600"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Sistemas de 2ª Ordem Subamortecidos
        </button>
      </div>

      {activeSubTab === "fopdt" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sliders Panel - Modificados: Início do Degrau (t0), Vi e Vf; Magnitude fixa em ΔU = 5 */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-600" /> Parâmetros do Teste
                </h3>
                <button
                  onClick={loadPresetFopdt1}
                  className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-100 transition-colors"
                >
                  Exemplo de Referência
                </button>
              </div>

              {/* Slider 1: Início do Degrau (t0) */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Início do Degrau (t0):</span>
                  <span className="font-mono text-indigo-700">{fopdtT0.toFixed(1)}s</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="15"
                  step="0.5"
                  value={fopdtT0}
                  onChange={(e) => handleFopdtT0Change(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0.0s (Imediato)</span>
                  <span>15.0s</span>
                </div>
              </div>

              {/* Magnitude do Degrau Fixa em ΔU = 5.0 (Sem controle deslizante) */}
              <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-indigo-950 block">Magnitude do Degrau (ΔU):</span>
                  <span className="text-[10px] text-indigo-700">Valor fixo de referência</span>
                </div>
                <span className="font-mono font-bold text-xs bg-white text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-lg shadow-xs">
                  ΔU = 5.0 (Fixo)
                </span>
              </div>

              {/* Slider 2: Valor Inicial (Vi) */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Valor Inicial (Vi):</span>
                  <span className="font-mono text-indigo-700">{fopdtVi.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max={Math.max(0.5, parseFloat((fopdtVf - 0.005).toFixed(3)))}
                  step="0.005"
                  value={fopdtVi}
                  onChange={(e) => handleFopdtViChange(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>0.000</span>
                  <span>{(Math.max(0.5, fopdtVf - 0.005)).toFixed(3)}</span>
                </div>
              </div>

              {/* Slider 3: Valor Final (Vf) */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Valor Final (Vf):</span>
                  <span className="font-mono text-indigo-700">{fopdtVf.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min={parseFloat((fopdtVi + 0.005).toFixed(3))}
                  max={Math.max(1.0, parseFloat((fopdtVf * 1.5).toFixed(2)))}
                  step="0.005"
                  value={fopdtVf}
                  onChange={(e) => handleFopdtVfChange(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>{(fopdtVi + 0.005).toFixed(3)}</span>
                  <span>{(Math.max(1.0, fopdtVf * 1.5)).toFixed(2)}</span>
                </div>
              </div>

              {/* Identified Dynamic Response Readout */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 pb-1 border-b border-slate-200">
                  <span>Tempos da Resposta Dinâmica</span>
                  <span className="text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded">Identificados</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <span className="text-slate-500 text-[10px] block">Início do Degrau (t0):</span>
                    <span className="font-mono font-bold text-purple-700">{fopdtT0.toFixed(1)}s</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <span className="text-slate-500 text-[10px] block">Tempo Morto (td):</span>
                    <span className="font-mono font-bold text-amber-700">{fopdtCalc.td.toFixed(1)}s</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <span className="text-slate-500 text-[10px] block">Início da Resposta (t0 + td):</span>
                    <span className="font-mono font-bold text-amber-800">{fopdtCalc.tResponseStart.toFixed(1)}s</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-100">
                    <span className="text-slate-500 text-[10px] block">Tempo t1 (28.3%):</span>
                    <span className="font-mono font-bold text-emerald-700">{fopdtCalc.t1.toFixed(1)}s</span>
                  </div>
                  <div className="bg-white p-2 rounded border border-slate-100 col-span-2">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500 text-[10px]">Tempo t2 (63.2%):</span>
                      <span className="font-mono font-bold text-blue-700">{fopdtCalc.t2.toFixed(1)}s</span>
                    </div>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 italic pt-1 leading-snug">
                  O tempo morto (<MathText math="t_d" />) inicia exatamente na ativação do degrau (<MathText math="t_0" />). Os tempos <MathText math="t_1" /> e <MathText math="t_2" /> são determinados diretamente da curva física.
                </p>
              </div>
            </div>
          </div>

          {/* Graph and calculations panel */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-600" /> Resposta Dinâmica do Processo (Gráficos Separados)
              </h3>

              {/* Guia / Legenda Visual das Linhas de Referência */}
              <div className="flex flex-wrap items-center gap-1.5 p-2.5 bg-slate-50 border border-slate-200/90 rounded-xl text-xs mb-4">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mr-1">Legenda:</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-purple-600"></span>
                  Degrau: <strong>{fopdtT0.toFixed(1)}s</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                  Fim td: <strong>{fopdtCalc.tResponseStart.toFixed(1)}s</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                  t1: <strong>{fopdtCalc.t1.toFixed(1)}s</strong> | y1: <strong>{fopdtCalc.y1.toFixed(3)}</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                  t2: <strong>{fopdtCalc.t2.toFixed(1)}s</strong> | y2: <strong>{fopdtCalc.y2.toFixed(3)}</strong>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-slate-600"></span>
                  Vi: <strong>{fopdtVi.toFixed(3)}</strong> | Vf: <strong>{fopdtVf.toFixed(3)}</strong>
                </span>
              </div>
              
              <div className="space-y-5">
                {/* Top Chart: System Response Y(t) com etiquetas destacadas em crachás brancos */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Gráfico da Resposta (Variável Controlada - Y)</span>
                    <span className="text-[11px] text-slate-500">
                      Intervalo de Tempo Morto: <strong className="text-amber-700 font-mono">[{fopdtT0.toFixed(1)}s a {fopdtCalc.tResponseStart.toFixed(1)}s]</strong>
                    </span>
                  </div>
                  <div className="h-64 sm:h-72 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                      <LineChart data={fopdtData} margin={{ top: 15, right: 35, left: 20, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="tempo" type="number" domain={[0, fopdtMaxT]} hide={true} />
                        <YAxis
                          type="number"
                          width={60}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Saída (Y)",
                            angle: -90,
                            position: "insideLeft",
                            offset: 12,
                            style: { textAnchor: "middle", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <Tooltip
                          formatter={(value: any) => [value, "Saída Y(t)"]}
                          labelFormatter={(label: any) => `Tempo: ${label}s`}
                        />

                        {/* CAMADA 1 (Fundo): Linhas tracejadas de referência */}
                        <ReferenceLine
                          key="fopdt-line-t0"
                          x={fopdtT0}
                          stroke="#9333ea"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-td"
                          x={parseFloat(fopdtCalc.tResponseStart.toFixed(2))}
                          stroke="#f59e0b"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-t1"
                          x={parseFloat(fopdtCalc.t1.toFixed(1))}
                          stroke="#10b981"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-t2"
                          x={parseFloat(fopdtCalc.t2.toFixed(1))}
                          stroke="#3b82f6"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-vf"
                          y={fopdtVf}
                          stroke="#64748b"
                          strokeDasharray="5 5"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-y2"
                          y={fopdtCalc.y2}
                          stroke="#3b82f6"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-y1"
                          y={fopdtCalc.y1}
                          stroke="#10b981"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-line-vi"
                          y={fopdtVi}
                          stroke="#94a3b8"
                          strokeDasharray="3 3"
                          strokeWidth={1.5}
                          strokeOpacity={0.7}
                          zIndex={100}
                        />

                        {/* CAMADA 2 (Meio): Curva Dinâmica Principal do Processo */}
                        <Line
                          type="monotone"
                          dataKey="Saída"
                          name="Y(t) Saída"
                          stroke="#4f46e5"
                          strokeWidth={3}
                          dot={false}
                          activeDot={{ r: 6 }}
                          zIndex={400}
                        />

                        {/* CAMADA 3 (PRIMEIRO PLANO ABSOLUTO): Blocos identificadores com fundo branco opaco e sombra */}
                        <ReferenceLine
                          key="fopdt-lbl-vi"
                          y={fopdtVi}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `Vi = ${fopdtVi.toFixed(3)}`, "#64748b", 6)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-vf"
                          y={fopdtVf}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `Vf = ${fopdtVf.toFixed(3)}`, "#475569", 6)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-y2"
                          y={fopdtCalc.y2}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `y2 = ${fopdtCalc.y2.toFixed(3)}`, "#1d4ed8", 115)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-y1"
                          y={fopdtCalc.y1}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `y1 = ${fopdtCalc.y1.toFixed(3)}`, "#059669", 235)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-t0"
                          x={fopdtT0}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `Degrau (${fopdtT0.toFixed(1)}s)`, "#7e22ce", 4)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-td"
                          x={parseFloat(fopdtCalc.tResponseStart.toFixed(2))}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `Fim td (${fopdtCalc.tResponseStart.toFixed(1)}s)`, "#d97706", 30)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-t1"
                          x={parseFloat(fopdtCalc.t1.toFixed(1))}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `t1 (${fopdtCalc.t1.toFixed(1)}s)`, "#059669", 56)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-lbl-t2"
                          x={parseFloat(fopdtCalc.t2.toFixed(1))}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `t2 (${fopdtCalc.t2.toFixed(1)}s)`, "#1d4ed8", 82)
                          }
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Bottom Chart: Step Input U(t) com magnitude fixa em 5.0 */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Gráfico de Entrada (Sinal de Entrada - U)</span>
                  <div className="h-36 sm:h-40 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                      <LineChart data={fopdtData} margin={{ top: 10, right: 35, left: 20, bottom: 28 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="tempo"
                          type="number"
                          domain={[0, fopdtMaxT]}
                          height={35}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Tempo (s)",
                            position: "insideBottomRight",
                            offset: -4,
                            style: { textAnchor: "end", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <YAxis
                          type="number"
                          domain={[0, 6.5]}
                          ticks={[0, 2.5, 5.0]}
                          width={60}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Entrada (U)",
                            angle: -90,
                            position: "insideLeft",
                            offset: 12,
                            style: { textAnchor: "middle", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <Tooltip
                          formatter={(value: any) => [value, "Degrau U(t)"]}
                          labelFormatter={(label: any) => `Tempo: ${label}s`}
                        />

                        {/* CAMADA 1: Linhas de Referência Tracejadas */}
                        <ReferenceLine
                          key="fopdt-u-line-t0"
                          x={fopdtT0}
                          stroke="#9333ea"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          zIndex={100}
                        />
                        <ReferenceLine
                          key="fopdt-u-line-du"
                          y={fopdtDu}
                          stroke="#ef4444"
                          strokeDasharray="3 3"
                          strokeOpacity={0.5}
                          strokeWidth={1.5}
                          zIndex={100}
                        />

                        {/* CAMADA 2: Sinal de Degrau U(t) */}
                        <Line type="stepAfter" dataKey="Degrau" name="U(t) Degrau" stroke="#ef4444" strokeWidth={2.5} dot={false} zIndex={400} />

                        {/* CAMADA 3: RÓTULOS/IDENTIFICADORES EM PRIMEIRO PLANO ABSOLUTO */}
                        <ReferenceLine
                          key="fopdt-u-lbl-t0"
                          x={fopdtT0}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `Degrau (${fopdtT0.toFixed(1)}s)`, "#7e22ce", 4)
                          }
                        />
                        <ReferenceLine
                          key="fopdt-u-lbl-du"
                          y={fopdtDu}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `ΔU = ${fopdtDu.toFixed(1)} (Fixo)`, "#b91c1c", 6)
                          }
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* Calculations step-by-step panel */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 space-y-6">
              <h4 className="font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" /> Cálculos Passo a Passo do Método de Smith
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Steps 1 & 2 */}
                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">Passo 1: Identificar Valores</h5>
                  <p className="text-slate-600 text-xs">A variação do sinal e o ganho dinâmico são encontrados por:</p>
                  <div className="space-y-2 pt-1">
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`\\Delta Y = V_f - V_i = ${fopdtVf.toFixed(3)} - ${fopdtVi.toFixed(3)} = ${fopdtCalc.deltaY.toFixed(3)}`} />
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`\\Delta U = 5.0\\text{ (Fixo)}`} />
                    </div>
                    <div className="bg-slate-100 p-2 rounded border border-indigo-100 text-xs font-semibold text-indigo-900 text-center">
                      <MathText math={`K_p = \\frac{\\Delta Y}{\\Delta U} = \\frac{${fopdtCalc.deltaY.toFixed(3)}}{5.0} = ${fopdtCalc.Kp.toFixed(4)}`} />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">Passo 2: Calcular Amplitudes de Smith</h5>
                  <p className="text-slate-600 text-xs">Os tempos correspondentes às frações de 28,3% e 63,2% de subida:</p>
                  <div className="space-y-2 pt-1">
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`y_1 = 0.283 \\cdot \\Delta Y + V_i = 0.283 \\cdot ${fopdtCalc.deltaY.toFixed(3)} + ${fopdtVi.toFixed(3)} = ${fopdtCalc.y1.toFixed(4)}`} />
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`y_2 = 0.632 \\cdot \\Delta Y + V_i = 0.632 \\cdot ${fopdtCalc.deltaY.toFixed(3)} + ${fopdtVi.toFixed(3)} = ${fopdtCalc.y2.toFixed(4)}`} />
                    </div>
                    <div className="text-slate-500 italic text-[10px] mt-1 text-center">
                      Identificados na resposta: <MathText math={`t_1 = ${fopdtCalc.t1.toFixed(1)}\\text{s}`} /> e <MathText math={`t_2 = ${fopdtCalc.t2.toFixed(1)}\\text{s}`} />
                    </div>
                  </div>
                </div>

                {/* Steps 3 & FT */}
                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">Passo 3: Encontrar as Constantes</h5>
                  <p className="text-slate-600 text-xs">Aplicação analítica do Método de Smith com degrau em <MathText math={`t_0 = ${fopdtT0.toFixed(1)}\\text{s}`} />:</p>
                  <div className="space-y-2 pt-1">
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`\\tau_p = 1.5 \\cdot (t_2 - t_1) = 1.5 \\cdot (${fopdtCalc.t2.toFixed(1)} - ${fopdtCalc.t1.toFixed(1)}) = ${fopdtCalc.tau.toFixed(2)}\\text{s}`} />
                    </div>
                    <div className="bg-slate-50 p-2 rounded border border-slate-100 text-xs text-center">
                      <MathText math={`t_d = (t_2 - t_0) - \\tau_p = (${fopdtCalc.t2.toFixed(1)} - ${fopdtT0.toFixed(1)}) - ${fopdtCalc.tau.toFixed(2)} = ${fopdtCalc.td.toFixed(2)}\\text{s}`} />
                    </div>
                  </div>
                </div>

                <div className="bg-indigo-950 text-white rounded-xl p-4 space-y-2 flex flex-col justify-center">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-indigo-300 text-center">Função de Transferência Final G(s)</h5>
                  <div className="p-3 bg-indigo-900 rounded-lg text-center flex items-center justify-center font-bold">
                    <MathText math={`G(s) = \\frac{${fopdtCalc.Kp.toFixed(4)} \\cdot e^{-${fopdtCalc.td.toFixed(2)}s}}{${fopdtCalc.tau.toFixed(2)}s + 1}`} />
                  </div>
                  <span className="text-[10px] text-indigo-300 italic text-center">Modelo de Primeira Ordem com Tempo Morto (FOPDT)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sliders panel for 2nd order */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
              <div className="flex justify-between items-center pb-2 border-b border-slate-100">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-indigo-600" /> Parâmetros de Oscilação
                </h3>
                <button
                  onClick={loadPresetSec1}
                  className="text-xs bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg font-medium hover:bg-indigo-100 transition-colors"
                >
                  Exemplo de Referência
                </button>
              </div>

              {/* Slider secMaxY */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Pico da Resposta (y_max):</span>
                  <span className="font-mono text-indigo-700">{secMaxY.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={secVf + 0.05}
                  max="15"
                  step="0.05"
                  value={secMaxY}
                  onChange={(e) => handleSecMaxYChange(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Slider secVf */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Valor Estacionário (y_inf):</span>
                  <span className="font-mono text-indigo-700">{secVf.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max={Math.max(1.0, secMaxY - 0.05)}
                  step="0.05"
                  value={secVf}
                  onChange={(e) => handleSecVfChange(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Slider secTp */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Tempo de Pico (tp):</span>
                  <span className="font-mono text-indigo-700">{secTp.toFixed(2)}s</span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="5"
                  step="0.05"
                  value={secTp}
                  onChange={(e) => setSecTp(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              {/* Slider secDu */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-semibold text-slate-600">
                  <span>Tamanho do Degrau (ΔU):</span>
                  <span className="font-mono text-indigo-700">{secDu.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="10"
                  step="0.5"
                  value={secDu}
                  onChange={(e) => handleSecDuChange(parseFloat(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 leading-relaxed">
                <strong>Controles Interdependentes:</strong> O sobressinal <span className="font-mono">OS = {(secCalc.OS * 100).toFixed(1)}%</span> e o ganho <span className="font-mono">Kp = {secCalc.Kp.toFixed(3)}</span> mantêm-se equilibrados dinamicamente ao variar o degrau.
              </div>
            </div>
          </div>

          {/* Graph and calculations panel */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
              <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-600" /> Resposta Subamortecida de 2ª Ordem (Gráficos Separados)
              </h3>
              
              <div className="space-y-4">
                {/* Top Chart: System Response Y(t) */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Gráfico da Resposta (Variável Controlada - Y)</span>
                  <div className="h-56 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                      <LineChart data={secData} margin={{ top: 15, right: 35, left: 20, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis dataKey="tempo" type="number" domain={[0, secMaxT]} hide={true} />
                        <YAxis
                          type="number"
                          width={60}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Saída (Y)",
                            angle: -90,
                            position: "insideLeft",
                            offset: 12,
                            style: { textAnchor: "middle", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <Tooltip
                          formatter={(value: any) => [value, "Saída Y(t)"]}
                          labelFormatter={(label: any) => `Tempo: ${label}s`}
                        />
                        {/* CAMADA 1: Linhas tracejadas de referência */}
                        <ReferenceLine key="sec-line-t0" x={1} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} zIndex={100} />
                        <ReferenceLine key="sec-line-tp" x={parseFloat((1 + secTp).toFixed(2))} stroke="#e11d48" strokeDasharray="3 3" strokeWidth={1.5} zIndex={100} />
                        <ReferenceLine key="sec-line-ymax" y={secMaxY} stroke="#e11d48" strokeDasharray="3 3" strokeWidth={1.5} zIndex={100} />
                        <ReferenceLine key="sec-line-yinf" y={secVf} stroke="#475569" strokeDasharray="5 5" strokeWidth={1.5} zIndex={100} />

                        {/* CAMADA 2: Curva Dinâmica */}
                        <Line type="monotone" dataKey="Saída" name="Y(t) Saída" stroke="#4f46e5" strokeWidth={3} dot={false} activeDot={{ r: 6 }} zIndex={400} />

                        {/* CAMADA 3: Rótulos em Primeiro Plano ABSOLUTO */}
                        <ReferenceLine
                          key="sec-lbl-yinf"
                          y={secVf}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `y_∞ = ${secVf.toFixed(2)}`, "#475569", 6)
                          }
                        />
                        <ReferenceLine
                          key="sec-lbl-ymax"
                          y={secMaxY}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `y_max = ${secMaxY.toFixed(2)}`, "#e11d48", 105)
                          }
                        />
                        <ReferenceLine
                          key="sec-lbl-t0"
                          x={1}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `t0 (1.0s)`, "#64748b", 4)
                          }
                        />
                        <ReferenceLine
                          key="sec-lbl-tp"
                          x={parseFloat((1 + secTp).toFixed(2))}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `tp (${(1 + secTp).toFixed(2)}s)`, "#e11d48", 30)
                          }
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Bottom Chart: Step Input U(t) */}
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-1">Gráfico de Entrada (Sinal de Entrada - U)</span>
                  <div className="h-36 sm:h-40 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0}>
                      <LineChart data={secData} margin={{ top: 10, right: 35, left: 20, bottom: 28 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                          dataKey="tempo"
                          type="number"
                          domain={[0, secMaxT]}
                          height={35}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Tempo (s)",
                            position: "insideBottomRight",
                            offset: -4,
                            style: { textAnchor: "end", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <YAxis
                          type="number"
                          width={60}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          label={{
                            value: "Entrada (U)",
                            angle: -90,
                            position: "insideLeft",
                            offset: 12,
                            style: { textAnchor: "middle", fontSize: "11px", fill: "#334155", fontWeight: 600 }
                          }}
                        />
                        <Tooltip
                          formatter={(value: any) => [value, "Degrau U(t)"]}
                          labelFormatter={(label: any) => `Tempo: ${label}s`}
                        />

                        {/* CAMADA 1: Linhas */}
                        <ReferenceLine key="sec-u-line-t0" x={1} stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} zIndex={100} />
                        <ReferenceLine key="sec-u-line-du" y={secDu} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} strokeWidth={1.5} zIndex={100} />

                        {/* CAMADA 2: Sinal de Degrau U(t) */}
                        <Line type="stepAfter" dataKey="Degrau" name="U(t) Degrau" stroke="#ef4444" strokeWidth={2.5} dot={false} zIndex={400} />

                        {/* CAMADA 3: Rótulos em Primeiro Plano ABSOLUTO */}
                        <ReferenceLine
                          key="sec-u-lbl-t0"
                          x={1}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderVerticalRefBadge(props, `t0 (1.0s)`, "#64748b", 4)
                          }
                        />
                        <ReferenceLine
                          key="sec-u-lbl-du"
                          y={secDu}
                          stroke="none"
                          strokeWidth={0}
                          zIndex={9999}
                          label={(props: any) =>
                            renderHorizontalRefBadge(props, `ΔU = ${secDu.toFixed(1)}`, "#b91c1c", 6)
                          }
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* Calculations step-by-step panel */}
            <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 space-y-6">
              <h4 className="font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" /> Modelagem de Segunda Ordem
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Steps 1 & 2 */}
                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">1º Passo: Ganho do Processo</h5>
                  <p className="text-slate-600 text-xs">O ganho estático relaciona a subida estacionária com a do degrau:</p>
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-100 text-xs text-center font-mono text-indigo-800 mt-2">
                    <MathText math={`K_p = \\frac{\\Delta Y}{\\Delta U} = \\frac{${secVf.toFixed(3)}}{${secDu}} = ${secCalc.Kp.toFixed(4)}`} />
                  </div>
                </div>

                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">2º Passo: Overshoot (OS)</h5>
                  <p className="text-slate-600 text-xs">Razão de sobressinal em relação à amplitude final de estabilização:</p>
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-100 text-xs text-center font-mono text-indigo-800 mt-2">
                    <MathText math={`OS = \\frac{y_{\\max} - y_{\\infty}}{y_{\\infty}} = \\frac{${secMaxY} - ${secVf}}{${secVf}} = ${secCalc.OS.toFixed(4)}`} />
                    <span className="block text-[10px] text-indigo-600 mt-1 font-semibold">({ (secCalc.OS * 100).toFixed(1) }%)</span>
                  </div>
                </div>

                {/* Steps 3 & 4 */}
                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">3º Passo: Coeficiente de Amortecimento (ξ)</h5>
                  <p className="text-slate-600 text-xs">Calculado através do sobressinal (OS) usando a relação de Euler:</p>
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-100 text-xs font-mono text-indigo-800 mt-2 space-y-2 text-center">
                    <div>
                      <MathText math={`\\ln(OS) = ${Math.log(Math.max(0.0001, secCalc.OS)).toFixed(4)}`} />
                    </div>
                    <hr className="border-slate-200" />
                    <div>
                      <MathText math={`\\xi = \\sqrt{\\frac{\\ln^2(OS)}{\\pi^2 + \\ln^2(OS)}} = ${secCalc.xi.toFixed(4)}`} />
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-4 border border-slate-100 space-y-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-slate-500">4º Passo: Constante de Tempo (τ)</h5>
                  <p className="text-slate-600 text-xs">
                    Calculado com o tempo de pico (<MathText math={`t_p = ${secTp.toFixed(2)}\\text{s}`} />, medido após o degrau em <MathText math={`t_0 = 1\\text{s}`} />, pico em <MathText math={`t = ${(1 + secTp).toFixed(2)}\\text{s}`} />):
                  </p>
                  <div className="bg-slate-50 p-2.5 rounded border border-slate-100 text-xs font-mono text-indigo-800 mt-2 space-y-2 text-center">
                    <div>
                      <MathText math={`\\tau = \\frac{t_p \\cdot \\sqrt{1 - \\xi^2}}{\\pi}`} />
                    </div>
                    <hr className="border-slate-200" />
                    <div>
                      <MathText math={`\\tau = \\frac{${secTp} \\cdot \\sqrt{1 - ${secCalc.xi.toFixed(4)}^2}}{\\pi} = ${secCalc.tau.toFixed(4)}\\text{s}`} />
                    </div>
                  </div>
                </div>

                <div className="bg-indigo-950 text-white rounded-xl p-4 space-y-2 md:col-span-2">
                  <h5 className="font-semibold text-xs uppercase tracking-wider text-indigo-300 text-center">Função de Transferência Final de Segunda Ordem G(s)</h5>
                  <div className="p-3 bg-indigo-900 rounded-lg text-center flex items-center justify-center font-bold">
                    <MathText math={`G(s) = \\frac{${secCalc.Kp.toFixed(4)}}{${secCalc.tau2.toFixed(4)}s^2 + ${secCalc.twoXiTau.toFixed(4)}s + 1}`} />
                  </div>
                  <div className="text-[10px] text-indigo-300 italic text-center">
                    <MathText math={`G(s) = \\frac{K_p}{\\tau^2 s^2 + 2\\xi\\tau s + 1}`} />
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
