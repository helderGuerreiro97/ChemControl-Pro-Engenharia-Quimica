import React, { useState, useMemo } from "react";
import { Sliders, Shuffle, ShieldAlert, CheckCircle2, AlertTriangle, XCircle, Info } from "lucide-react";
import MathText from "./MathText";

// Analytical cubic root solver for s^3 + 3s^2 + 2s + d = 0, where d = 1 + Kc
function solveCubicP(Kc: number): { re: number; im: number }[] {
  const d = 1 + Kc;
  // Substitute s = x - 1:
  // (x-1)^3 + 3(x-1)^2 + 2(x-1) + d = x^3 - x + d = 0
  const p = -1;
  const q = d;
  const delta = (q * q) / 4 + (p * p * p) / 27; // q^2/4 - 1/27

  if (delta > 0) {
    const sqrtDelta = Math.sqrt(delta);
    const u = Math.cbrt(-q / 2 + sqrtDelta);
    const v = Math.cbrt(-q / 2 - sqrtDelta);
    const r1_re = u + v - 1;
    const r1_im = 0;

    const r23_re = -(u + v) / 2 - 1;
    const r23_im = (Math.sqrt(3) * (u - v)) / 2;

    return [
      { re: r1_re, im: r1_im },
      { re: r23_re, im: Math.abs(r23_im) },
      { re: r23_re, im: -Math.abs(r23_im) },
    ];
  } else if (delta === 0) {
    const u = Math.cbrt(-q / 2);
    return [
      { re: 2 * u - 1, im: 0 },
      { re: -u - 1, im: 0 },
      { re: -u - 1, im: 0 },
    ];
  } else {
    // 3 distinct real roots
    const r = Math.sqrt(-Math.pow(p, 3) / 27);
    const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
    const factor = 2 * Math.sqrt(-p / 3);

    const x1 = factor * Math.cos(phi / 3);
    const x2 = factor * Math.cos((phi + 2 * Math.PI) / 3);
    const x3 = factor * Math.cos((phi + 4 * Math.PI) / 3);

    return [
      { re: x1 - 1, im: 0 },
      { re: x2 - 1, im: 0 },
      { re: x3 - 1, im: 0 },
    ];
  }
}

// Numerical 4th order Durand-Kerner polynomial solver for s^4 + a3*s^3 + a2*s^2 + a1*s + a0 = 0
function solveQuarticPoly(a3: number, a2: number, a1: number, a0: number): { re: number; im: number }[] {
  // Initial complex guesses
  let roots = [
    { re: 0.4, im: 0.9 },
    { re: -0.4, im: 0.9 },
    { re: 0.4, im: -0.9 },
    { re: -0.4, im: -0.9 },
  ];

  // Helper complex arithmetic
  const cMul = (a: { re: number; im: number }, b: { re: number; im: number }) => ({
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re,
  });
  const cSub = (a: { re: number; im: number }, b: { re: number; im: number }) => ({
    re: a.re - b.re,
    im: a.im - b.im,
  });
  const cDiv = (a: { re: number; im: number }, b: { re: number; im: number }) => {
    const denom = b.re * b.re + b.im * b.im || 1e-12;
    return {
      re: (a.re * b.re + a.im * b.im) / denom,
      im: (a.im * b.re - a.re * b.im) / denom,
    };
  };

  const evalPoly = (s: { re: number; im: number }) => {
    // s^4 + a3*s^3 + a2*s^2 + a1*s + a0
    const s2 = cMul(s, s);
    const s3 = cMul(s2, s);
    const s4 = cMul(s3, s);

    return {
      re: s4.re + a3 * s3.re + a2 * s2.re + a1 * s.re + a0,
      im: s4.im + a3 * s3.im + a2 * s2.im + a1 * s.im,
    };
  };

  // 45 iterations of Durand-Kerner
  for (let iter = 0; iter < 45; iter++) {
    for (let i = 0; i < 4; i++) {
      const pVal = evalPoly(roots[i]);
      let denom = { re: 1, im: 0 };
      for (let j = 0; j < 4; j++) {
        if (i !== j) {
          denom = cMul(denom, cSub(roots[i], roots[j]));
        }
      }
      const correction = cDiv(pVal, denom);
      roots[i] = cSub(roots[i], correction);
    }
  }

  return roots;
}

export default function StabilityWorkbench() {
  const [controllerType, setControllerType] = useState<"P" | "PI" | "PID">("P");
  const [kcSlider, setKcSlider] = useState<number>(2.0); // -3.0 to 10.0 (P) or 0.5 to 5.0 (PID)
  const [kiSlider, setKiSlider] = useState<number>(0.4); // -0.2 to 2.0 (PI) or -0.2 to 3.0 (PID)
  const [kdSlider, setKdSlider] = useState<number>(1.0); // 0.0 to 4.0 (PID)

  // Calculate exact stability properties
  const stabilityInfo = useMemo(() => {
    if (controllerType === "P") {
      const poles = solveCubicP(kcSlider);
      const isCritical = Math.abs(kcSlider - 5.0) < 0.05 || Math.abs(kcSlider - (-1.0)) < 0.05;
      const isStable = kcSlider > -1.0 && kcSlider < 5.0;

      let statusType: "stable" | "critical" | "unstable-oscillatory" | "unstable-monotonic" = "stable";
      let statusTitle = "Sistema Estável";
      let explanation = "";

      if (isCritical) {
        statusType = "critical";
        if (Math.abs(kcSlider - 5.0) < 0.05) {
          statusTitle = "Limite Crítico de Estabilidade (K_c = 5.0)";
          explanation = "O sistema atinge oscilação autossustentada não amortecida com frequência crítica ω_cr = √2 ≈ 1,414 rad/s. Dois polos estão exatamente sobre o eixo imaginário (s = ± j√2).";
        } else {
          statusTitle = "Limite Estático de Estabilidade (K_c = -1.0)";
          explanation = "O termo independente da equação característica anula-se (1 + Kc = 0), posicionando um polo exatamente na origem s = 0.";
        }
      } else if (isStable) {
        statusType = "stable";
        statusTitle = "Sistema Estável (-1 < K_c < 5)";
        explanation = "Todos os polos possuem partes reais estritamente negativas (Re(s) < 0), garantindo convergência e amortecimento das respostas dinâmicas no tempo.";
      } else if (kcSlider >= 5.0) {
        statusType = "unstable-oscillatory";
        statusTitle = "Instabilidade Oscilatória (K_c > 5)";
        explanation = `O ganho proporcional excessivo (K_c = ${kcSlider.toFixed(2)}) deslocou o par de polos complexos conjugados para o Semiplano Direito (Re(s) > 0). O sistema apresentará oscilações de amplitude crescente e divergente.`;
      } else {
        statusType = "unstable-monotonic";
        statusTitle = "Instabilidade Monotônica (K_c < -1)";
        explanation = `Para K_c = ${kcSlider.toFixed(2)} (< -1), o termo independente (1 + K_c) torna-se negativo. Pelo critério de Routh-Hurwitz, surge um polo real estritamente positivo (s > 0), provocando divergência exponencial sem oscilação.`;
      }

      return {
        poles,
        statusType,
        statusTitle,
        explanation,
        isStable,
        isCritical,
        rangeText: "-1 < K_c < 5",
        charEquation: `s^3 + 3s^2 + 2s + ${(1 + kcSlider).toFixed(2)} = 0`,
        gainLabel: "K_c",
        gainValue: kcSlider,
        criticalValues: [-1, 5],
        kiCr: 5,
        omegaCr: Math.SQRT2,
      };
    } else if (controllerType === "PI") {
      const a3 = 3;
      const a2 = 2;
      const a1 = kcSlider;
      const a0 = kiSlider;

      const poles = solveQuarticPoly(a3, a2, a1, a0);

      // Critical integral limit from Routh-Hurwitz / Direct substitution:
      // Ki_cr = (Kc * (6 - Kc)) / 9
      const kiCr = kcSlider > 0 && kcSlider < 6 ? (kcSlider * (6 - kcSlider)) / 9 : 0;
      const omegaCr = Math.sqrt(Math.max(0.001, Math.max(0, kcSlider) / 3));

      const isCritical = (Math.abs(kiSlider - kiCr) < 0.03 && kiCr > 0) || (Math.abs(kiSlider - 0) < 0.01 && kcSlider > 0 && kcSlider < 6);
      const isStable = kiSlider > 0 && kiSlider < kiCr && kcSlider < 6 && kcSlider > 0;

      let statusType: "stable" | "critical" | "unstable-oscillatory" | "unstable-monotonic" = "stable";
      let statusTitle = "Sistema Estável";
      let explanation = "";

      if (kcSlider <= 0) {
        statusType = "unstable-monotonic";
        statusTitle = `Instabilidade Monotônica (K_c = ${kcSlider.toFixed(2)} ≤ 0)`;
        explanation = `Para K_c ≤ 0, a ação proporcional não fornece o efeito restaurador necessário na malha, introduzindo polo instável no semiplano direito.`;
      } else if (kcSlider >= 6) {
        statusType = "unstable-oscillatory";
        statusTitle = `Instabilidade Incondicional (K_c = ${kcSlider.toFixed(2)} ≥ 6)`;
        explanation = `Para K_c ≥ 6, o critério de Routh-Hurwitz b_1 = (6 - K_c)/3 torna-se nulo ou negativo. O sistema em malha fechada não pode ser estabilizado por nenhum valor positivo de K_I. Reduza K_c para a faixa 0 < K_c < 6.`;
      } else if (isCritical) {
        statusType = "critical";
        if (Math.abs(kiSlider - kiCr) < 0.03 && kiCr > 0) {
          statusTitle = `Limite Crítico de Estabilidade (K_I ≈ ${kiCr.toFixed(3)})`;
          explanation = `Com K_c = ${kcSlider.toFixed(2)}, o sistema alcança oscilação harmônica mantida na frequência ω_cr = √(K_c/3) ≈ ${omegaCr.toFixed(3)} rad/s. Dois polos estão sobre o eixo imaginário s = ± j${omegaCr.toFixed(3)}.`;
        } else {
          statusTitle = "Limite Estático (K_I = 0)";
          explanation = "Com K_I = 0, a ação integrativa desliga-se e um polo posiciona-se na origem s = 0.";
        }
      } else if (isStable) {
        statusType = "stable";
        statusTitle = `Sistema Estável (0 < K_I < ${kiCr.toFixed(3)})`;
        explanation = `Com K_c = ${kcSlider.toFixed(2)} e K_I dentro da faixa analítica permitida (0 < K_I < ${kiCr.toFixed(3)}), o termo integrativo elimina o erro em regime permanente com estabilidade assintótica garantida.`;
      } else if (kiSlider >= kiCr) {
        statusType = "unstable-oscillatory";
        statusTitle = `Instabilidade Oscilatória (K_I > ${kiCr.toFixed(3)})`;
        explanation = `A ação integrativa excessiva (K_I = ${kiSlider.toFixed(3)}) para K_c = ${kcSlider.toFixed(2)} desestabiliza a malha, empurrando os polos dominantes para o Semiplano Direito (Re(s) > 0).`;
      } else {
        statusType = "unstable-monotonic";
        statusTitle = "Instabilidade por Ação Inversa (K_I < 0)";
        explanation = `Um ganho integrativo negativo (K_I = ${kiSlider.toFixed(3)}) introduz um polo instável no semiplano direito.`;
      }

      return {
        poles,
        statusType,
        statusTitle,
        explanation,
        isStable,
        isCritical,
        rangeText: kcSlider > 0 && kcSlider < 6 ? `0 < K_I < ${kiCr.toFixed(3)}` : "Instável (Kc fora de 0 < Kc < 6)",
        charEquation: `s^4 + 3s^3 + 2s^2 + ${kcSlider.toFixed(2)}s + ${kiSlider.toFixed(3)} = 0`,
        gainLabel: "K_I",
        gainValue: kiSlider,
        criticalValues: [0, kiCr],
        kiCr,
        omegaCr,
      };
    } else {
      // PID Controller: s^4 + 3s^3 + (2 + Kd)*s^2 + Kc*s + Ki = 0
      const a3 = 3;
      const a2 = 2 + kdSlider;
      const a1 = kcSlider;
      const a0 = kiSlider;

      const poles = solveQuarticPoly(a3, a2, a1, a0);

      // Critical integral limit from Routh-Hurwitz / Direct substitution:
      // Ki_cr = (Kc / 9) * [ 3 * (2 + Kd) - Kc ]
      const kiCr = Math.max(0, (kcSlider / 9) * (3 * (2 + kdSlider) - kcSlider));
      const omegaCr = Math.sqrt(Math.max(0.001, kcSlider / 3));

      const isCritical = (Math.abs(kiSlider - kiCr) < 0.03 && kiCr > 0) || Math.abs(kiSlider - 0) < 0.01;
      const isStable = kiSlider > 0 && kiSlider < kiCr && kcSlider < 3 * (2 + kdSlider);

      let statusType: "stable" | "critical" | "unstable-oscillatory" | "unstable-monotonic" = "stable";
      let statusTitle = "Sistema Estável";
      let explanation = "";

      if (isCritical) {
        statusType = "critical";
        if (Math.abs(kiSlider - kiCr) < 0.03) {
          statusTitle = `Limite Crítico de Estabilidade (K_I ≈ ${kiCr.toFixed(3)})`;
          explanation = `Com K_D = ${kdSlider.toFixed(2)} e K_c = ${kcSlider.toFixed(2)}, o sistema atinge a oscilação crítica na frequência ω_cr = √(K_c/3) ≈ ${omegaCr.toFixed(3)} rad/s. Dois polos cruzam o eixo imaginário em s = ± j${omegaCr.toFixed(3)}.`;
        } else {
          statusTitle = "Limite Estático (K_I = 0)";
          explanation = "Com Ki = 0, a ação integrativa desliga-se e um polo posiciona-se na origem s = 0.";
        }
      } else if (isStable) {
        statusType = "stable";
        statusTitle = `Sistema Estável (0 < K_I < ${kiCr.toFixed(3)})`;
        explanation = `A ação derivativa (K_D = ${kdSlider.toFixed(2)}) introduz avanço de fase, expandindo o limite crítico do integrador de 0,889 (caso PI puro) para ${kiCr.toFixed(3)}. Isso estabiliza os polos complexos e anula o erro de regime permanente.`;
      } else if (kiSlider >= kiCr) {
        statusType = "unstable-oscillatory";
        statusTitle = `Instabilidade Oscilatória (K_I > ${kiCr.toFixed(3)})`;
        explanation = `A ação integrativa excessiva (K_I = ${kiSlider.toFixed(3)}) ultrapassou a capacidade estabilizadora do amortecimento derivativo (K_D = ${kdSlider.toFixed(2)}), deslocando polos para o Semiplano Direito (Re(s) > 0).`;
      } else {
        statusType = "unstable-monotonic";
        statusTitle = "Instabilidade por Ação Inversa (K_I < 0)";
        explanation = `Um ganho integrativo negativo (K_I = ${kiSlider.toFixed(3)}) introduz um polo instável no semiplano direito.`;
      }

      return {
        poles,
        statusType,
        statusTitle,
        explanation,
        isStable,
        isCritical,
        rangeText: `0 < K_I < ${kiCr.toFixed(3)}`,
        charEquation: `s^4 + 3s^3 + ${(2 + kdSlider).toFixed(2)}s^2 + ${kcSlider.toFixed(2)}s + ${kiSlider.toFixed(3)} = 0`,
        gainLabel: "K_I",
        gainValue: kiSlider,
        criticalValues: [0, kiCr],
        kiCr,
        omegaCr,
      };
    }
  }, [controllerType, kcSlider, kiSlider, kdSlider]);

  return (
    <div className="space-y-8" id="stability-workbench">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Interactive Sliders & Tuning */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-base">
                <Sliders className="w-5 h-5 text-emerald-600" /> Sintonia e Análise de Estabilidade
              </h3>
            </div>

            {/* Controller Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Topologia do Controlador
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setControllerType("P");
                    if (kcSlider > 10 || kcSlider < -3) setKcSlider(2.0);
                  }}
                  className={`py-2 px-3 rounded-xl text-sm font-bold transition-all text-center ${
                    controllerType === "P"
                      ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/30"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  P
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControllerType("PI");
                    if (kcSlider <= 0 || kcSlider > 7) setKcSlider(2.0);
                  }}
                  className={`py-2 px-3 rounded-xl text-sm font-bold transition-all text-center ${
                    controllerType === "PI"
                      ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/30"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  PI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setControllerType("PID");
                    if (kcSlider < 0.5 || kcSlider > 5) setKcSlider(2.0);
                  }}
                  className={`py-2 px-3 rounded-xl text-sm font-bold transition-all text-center ${
                    controllerType === "PID"
                      ? "bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600/30"
                      : "bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200"
                  }`}
                >
                  PID
                </button>
              </div>
            </div>

            {/* Controller Parameter Sliders */}
            {controllerType === "P" ? (
              <div className="space-y-5 bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Ganho Proporcional (<MathText math="K_c" />):</span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kcSlider.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-3.0"
                    max="10.0"
                    step="0.1"
                    value={kcSlider}
                    onChange={(e) => setKcSlider(parseFloat(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>-3.0 (Instável)</span>
                    <span className="text-emerald-700 font-bold">-1.0 (Lim. Estático)</span>
                    <span className="text-emerald-700 font-bold">5.0 (Lim. Crítico)</span>
                    <span>10.0 (Instável)</span>
                  </div>
                </div>

                {/* Preset shortcuts */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500 font-medium self-center mr-1">Testar Valores:</span>
                  <button
                    onClick={() => setKcSlider(-2.0)}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                  >
                    Kc = -2.0
                  </button>
                  <button
                    onClick={() => setKcSlider(-1.0)}
                    className="text-[10px] bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-mono border border-amber-200"
                  >
                    Kc = -1.0
                  </button>
                  <button
                    onClick={() => setKcSlider(2.0)}
                    className="text-[10px] bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-2 py-1 rounded font-mono border border-emerald-200"
                  >
                    Kc = 2.0 (Estável)
                  </button>
                  <button
                    onClick={() => setKcSlider(5.0)}
                    className="text-[10px] bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-mono border border-amber-200"
                  >
                    Kc = 5.0 (Crítico)
                  </button>
                  <button
                    onClick={() => setKcSlider(7.0)}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                  >
                    Kc = 7.0
                  </button>
                </div>

                {/* Stability Range Visual Bar */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                    <span>Faixa Analítica de Estabilidade:</span>
                    <span className="font-mono text-emerald-700 font-bold">-1 &lt; K_c &lt; 5</span>
                  </div>
                  <div className="h-4 w-full bg-slate-200 rounded-full flex overflow-hidden p-0.5 border border-slate-300 relative">
                    {/* -3 to -1: 2 units out of 13 = 15.38% (Red) */}
                    <div style={{ width: "15.38%" }} className="bg-rose-400 h-full rounded-l-full" title="Instável (Kc < -1)" />
                    {/* -1 to 5: 6 units out of 13 = 46.15% (Green) */}
                    <div style={{ width: "46.15%" }} className="bg-emerald-500 h-full flex items-center justify-center text-[9px] text-white font-bold" title="Zona Estável (-1 < Kc < 5)">
                      ZONA ESTÁVEL
                    </div>
                    {/* 5 to 10: 5 units out of 13 = 38.46% (Red) */}
                    <div style={{ width: "38.46%" }} className="bg-rose-400 h-full rounded-r-full" title="Instável (Kc > 5)" />
                    {/* Pointer */}
                    <div
                      style={{
                        left: `${Math.max(2, Math.min(98, ((kcSlider - (-3.0)) / 13.0) * 100))}%`,
                      }}
                      className="absolute top-0 bottom-0 w-2.5 bg-slate-900 rounded-full -ml-1.25 border-2 border-white shadow"
                    />
                  </div>
                </div>
              </div>
            ) : controllerType === "PI" ? (
              <div className="space-y-5 bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                {/* Kc Slider (Proporcional no PI) */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      Ganho Proporcional (<MathText math="K_c" />):
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-normal border ${
                        kcSlider > 0 && kcSlider < 6
                          ? "text-emerald-700 bg-emerald-50 border-emerald-100"
                          : "text-rose-700 bg-rose-50 border-rose-100 font-bold"
                      }`}>
                        {kcSlider > 0 && kcSlider < 6 ? "0 < Kc < 6 (Faixa Permitida)" : "Instável (Kc ≥ 6 ou ≤ 0)"}
                      </span>
                    </span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kcSlider.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="7.0"
                    step="0.1"
                    value={kcSlider}
                    onChange={(e) => setKcSlider(parseFloat(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>0.2</span>
                    <span className="text-emerald-700 font-bold">2.0 (Nominal)</span>
                    <span className="text-emerald-700 font-bold">3.0 (K_I máx)</span>
                    <span className="text-rose-600 font-bold">6.0 (Lim. Máx)</span>
                    <span>7.0 (Instável)</span>
                  </div>
                </div>

                {/* Ki Slider (Integrativo no PI) */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Constante Integrativa (<MathText math="K_I" />):</span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kiSlider.toFixed(3)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-0.2"
                    max="2.0"
                    step="0.02"
                    value={kiSlider}
                    onChange={(e) => setKiSlider(parseFloat(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>-0.2</span>
                    <span className="text-emerald-700 font-bold">0.0 (Lim. Estático)</span>
                    <span className="text-emerald-700 font-bold">
                      {stabilityInfo.kiCr > 0 ? `${stabilityInfo.kiCr.toFixed(3)} (Lim. Crítico)` : "Sem Estabilidade"}
                    </span>
                    <span>2.0</span>
                  </div>
                </div>

                {/* Preset shortcuts for PI */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500 font-medium self-center mr-1">Cenários Didáticos:</span>
                  <button
                    onClick={() => { setKcSlider(2.0); setKiSlider(0.4); }}
                    className="text-[10px] bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-2 py-1 rounded font-mono border border-emerald-200"
                  >
                    Kc=2.0, Ki=0.40 (Estável)
                  </button>
                  <button
                    onClick={() => { setKcSlider(3.0); setKiSlider(0.85); }}
                    className="text-[10px] bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-2 py-1 rounded font-mono border border-emerald-200"
                    title="Com Kc = 3.0, a faixa de estabilidade para Ki alcança o ápice máximo de Ki_cr = 1.000"
                  >
                    Kc=3.0, Ki=0.85 (Kc Ótimo)
                  </button>
                  <button
                    onClick={() => { setKcSlider(2.0); setKiSlider(0.889); }}
                    className="text-[10px] bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-mono border border-amber-200"
                  >
                    Kc=2.0, Ki=0.889 (Crítico)
                  </button>
                  <button
                    onClick={() => { setKcSlider(4.0); setKiSlider(0.889); }}
                    className="text-[10px] bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-mono border border-amber-200"
                    title="Com Kc = 4.0, Ki_cr = 4*(6-4)/9 = 0.889"
                  >
                    Kc=4.0, Ki=0.889 (Crítico p/ Kc=4)
                  </button>
                  <button
                    onClick={() => { setKcSlider(2.0); setKiSlider(1.4); }}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                  >
                    Ki = 1.40 (Instável por Ki)
                  </button>
                  <button
                    onClick={() => { setKcSlider(6.2); setKiSlider(0.3); }}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                    title="Para Kc ≥ 6, o sistema é incondicionalmente instável em malha fechada"
                  >
                    Kc = 6.2 (Instável por Kc ≥ 6)
                  </button>
                </div>

                {/* Stability Range Visual Bar for PI */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                    <span>Faixa Analítica de Estabilidade (<MathText math="K_I" />):</span>
                    <span className="font-mono text-emerald-700 font-bold">
                      {stabilityInfo.kiCr > 0
                        ? `0 < K_I < ${stabilityInfo.kiCr.toFixed(3)} (para K_c = ${kcSlider.toFixed(2)})`
                        : `Incondicionalmente Instável (K_c = ${kcSlider.toFixed(2)} ≥ 6)`}
                    </span>
                  </div>
                  <div className="h-4 w-full bg-slate-200 rounded-full flex overflow-hidden p-0.5 border border-slate-300 relative">
                    {stabilityInfo.kiCr > 0 ? (
                      <>
                        {/* -0.2 to 0: 0.2 units out of 2.2 = 9.09% (Red) */}
                        <div style={{ width: "9.09%" }} className="bg-rose-400 h-full rounded-l-full" title="Instável (Ki < 0)" />
                        {/* 0 to kiCr: units out of 2.2 (Green) */}
                        <div
                          style={{
                            width: `${Math.max(5, Math.min(85, ((stabilityInfo.kiCr || 0) / 2.2) * 100))}%`,
                          }}
                          className="bg-emerald-500 h-full flex items-center justify-center text-[9px] text-white font-bold"
                          title={`Zona Estável (0 < Ki < ${(stabilityInfo.kiCr || 0).toFixed(3)})`}
                        >
                          ZONA ESTÁVEL
                        </div>
                        {/* kiCr to 2.0: remaining (Red) */}
                        <div style={{ flex: 1 }} className="bg-rose-400 h-full rounded-r-full" title="Instável (Ki > Ki_cr)" />
                      </>
                    ) : (
                      <div className="w-full bg-rose-500 h-full flex items-center justify-center text-[9px] text-white font-bold rounded-full">
                        ZONA TOTALMENTE INSTÁVEL (K_c ≥ 6)
                      </div>
                    )}
                    {/* Pointer */}
                    <div
                      style={{
                        left: `${Math.max(2, Math.min(98, ((kiSlider - (-0.2)) / 2.2) * 100))}%`,
                      }}
                      className="absolute top-0 bottom-0 w-2.5 bg-slate-900 rounded-full -ml-1.25 border-2 border-white shadow"
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* PID Controller Sliders */
              <div className="space-y-5 bg-slate-50/70 p-4 rounded-xl border border-slate-100">
                {/* Kd Slider (Derivativo) */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      Ganho Derivativo (<MathText math="K_D" />):
                      <span className="text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded font-normal border border-indigo-100">
                        Avanço de fase amortecedor
                      </span>
                    </span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kdSlider.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.0"
                    max="4.0"
                    step="0.1"
                    value={kdSlider}
                    onChange={(e) => setKdSlider(parseFloat(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>0.0 (Sem derivada = PI puro)</span>
                    <span className="text-indigo-700 font-bold">1.0 (Padrão)</span>
                    <span>4.0 (Amortecimento elevado)</span>
                  </div>
                </div>

                {/* Ki Slider (Integrativo) */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Constante Integrativa (<MathText math="K_I" />):</span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kiSlider.toFixed(3)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="-0.2"
                    max="3.0"
                    step="0.05"
                    value={kiSlider}
                    onChange={(e) => setKiSlider(parseFloat(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>-0.2</span>
                    <span className="text-emerald-700 font-bold">0.0 (Lim. Estático)</span>
                    <span className="text-emerald-700 font-bold">
                      {(stabilityInfo.kiCr || 0).toFixed(3)} (Lim. Crítico)
                    </span>
                    <span>3.0</span>
                  </div>
                </div>

                {/* Kc Slider (Proporcional) */}
                <div className="space-y-2">
                  <div className="flex justify-between items-center text-xs font-semibold text-slate-700">
                    <span>Ganho Proporcional (<MathText math="K_c" />):</span>
                    <span className="font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs font-bold text-sm">
                      {kcSlider.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="5.0"
                    step="0.1"
                    value={kcSlider}
                    onChange={(e) => setKcSlider(parseFloat(e.target.value))}
                    className="w-full accent-emerald-600 cursor-pointer h-2 bg-slate-200 rounded-lg"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-mono">
                    <span>0.5</span>
                    <span className="text-emerald-700 font-bold">2.0 (Nominal)</span>
                    <span>5.0</span>
                  </div>
                </div>

                {/* Preset shortcuts for PID */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <span className="text-[11px] text-slate-500 font-medium self-center mr-1">Cenários Didáticos:</span>
                  <button
                    onClick={() => { setKdSlider(1.0); setKiSlider(0.8); setKcSlider(2.0); }}
                    className="text-[10px] bg-emerald-50 text-emerald-800 hover:bg-emerald-100 px-2 py-1 rounded font-mono border border-emerald-200"
                  >
                    Estável (KD=1, KI=0.8)
                  </button>
                  <button
                    onClick={() => {
                      setKdSlider(1.0);
                      setKcSlider(2.0);
                      const cr = (2.0 / 9) * (3 * (2 + 1.0) - 2.0);
                      setKiSlider(parseFloat(cr.toFixed(3)));
                    }}
                    className="text-[10px] bg-amber-50 text-amber-800 hover:bg-amber-100 px-2 py-1 rounded font-mono border border-amber-200"
                  >
                    Crítico (KI ≈ 1.556)
                  </button>
                  <button
                    onClick={() => { setKdSlider(0.0); setKiSlider(1.2); setKcSlider(2.0); }}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                    title="Sem derivada, Ki = 1.2 é instável (Ki_cr = 0.889)"
                  >
                    KD=0, KI=1.2 (Instável s/ Derivada)
                  </button>
                  <button
                    onClick={() => { setKdSlider(1.5); setKiSlider(1.2); setKcSlider(2.0); }}
                    className="text-[10px] bg-indigo-50 text-indigo-700 hover:bg-indigo-100 px-2 py-1 rounded font-mono border border-indigo-200 font-bold"
                    title="Com derivada KD = 1.5, o mesmo Ki = 1.2 torna-se 100% estável!"
                  >
                    KD=1.5, KI=1.2 (Estabilizado c/ Derivada!)
                  </button>
                  <button
                    onClick={() => { setKdSlider(1.0); setKiSlider(2.4); setKcSlider(2.0); }}
                    className="text-[10px] bg-rose-50 text-rose-700 hover:bg-rose-100 px-2 py-1 rounded font-mono border border-rose-200"
                  >
                    KI = 2.40 (Instável por excesso de KI)
                  </button>
                </div>

                {/* Stability Range Visual Bar for PID */}
                <div className="space-y-1.5 pt-2 border-t border-slate-200">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-600">
                    <span>Faixa Analítica de Estabilidade (<MathText math="K_I" />):</span>
                    <span className="font-mono text-emerald-700 font-bold">0 &lt; K_I &lt; {(stabilityInfo.kiCr || 0).toFixed(3)}</span>
                  </div>
                  <div className="h-4 w-full bg-slate-200 rounded-full flex overflow-hidden p-0.5 border border-slate-300 relative">
                    {/* -0.2 to 0: 0.2 units out of 3.2 = 6.25% (Red) */}
                    <div style={{ width: "6.25%" }} className="bg-rose-400 h-full rounded-l-full" title="Instável (Ki < 0)" />
                    {/* 0 to kiCr: units out of 3.2 (Green) */}
                    <div
                      style={{ width: `${Math.max(5, Math.min(85, (((stabilityInfo.kiCr || 0) - 0) / 3.2) * 100))}%` }}
                      className="bg-emerald-500 h-full flex items-center justify-center text-[9px] text-white font-bold"
                      title={`Zona Estável (0 < Ki < ${(stabilityInfo.kiCr || 0).toFixed(3)})`}
                    >
                      ZONA ESTÁVEL
                    </div>
                    {/* kiCr to 3.0: remaining (Red) */}
                    <div style={{ flex: 1 }} className="bg-rose-400 h-full rounded-r-full" title="Instável (Ki > Ki_cr)" />
                    {/* Pointer */}
                    <div
                      style={{
                        left: `${Math.max(2, Math.min(98, ((kiSlider - (-0.2)) / 3.2) * 100))}%`,
                      }}
                      className="absolute top-0 bottom-0 w-2.5 bg-slate-900 rounded-full -ml-1.25 border-2 border-white shadow"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Clarification Box */}
            <div className="p-3.5 bg-blue-50/70 border border-blue-200/80 rounded-xl text-xs text-blue-900 space-y-1.5">
              <div className="font-bold flex items-center gap-1.5 text-blue-950">
                <Info className="w-4 h-4 text-blue-600 shrink-0" />
                {controllerType === "P"
                  ? "Diferença entre o Ganho Kc e o Termo Constante 1 + Kc:"
                  : controllerType === "PI"
                  ? "Efeito Desestabilizador da Ação Integrativa (PI):"
                  : "Efeito Estabilizador e Amortecedor da Ação Derivativa (PID):"}
              </div>
              <p className="text-[11px] text-blue-800 leading-relaxed">
                {controllerType === "P" && (
                  <>
                    Na equação característica <MathText math="s^3 + 3s^2 + 2s + (1 + K_c) = 0" />, o termo independente é <MathText math="a_0 = 1 + K_c" />.
                    Quando <MathText math="K_c = 5.0" />, o termo constante é <MathText math="6.0" />.
                    A condição para estabilidade exige <MathText math="a_0 > 0 \implies K_c > -1" /> e <MathText math="a_2 a_1 > a_3 a_0 \implies 3(2) > 1(1 + K_c) \implies K_c < 5" />.
                    Logo, a faixa de sintonia é estritamente <strong>-1 &lt; K_c &lt; 5</strong>.
                  </>
                )}
                {controllerType === "PI" && (
                  <>
                    A inclusão da ação integrativa (<MathText math="K_I/s" />) elimina o erro de regime permanente, mas adiciona um polo e atraso de fase na malha, resultando na equação <MathText math={`s^4 + 3s^3 + 2s^2 + ${kcSlider.toFixed(2)}s + K_I = 0`} />.
                    Pela substituição direta, a estabilidade exige <MathText math="0 < K_c < 6" /> e <MathText math="0 < K_I < \frac{K_c(6 - K_c)}{9}" />.
                    Com o ganho configurado <MathText math={`K_c = ${kcSlider.toFixed(2)}`} />, o limite crítico é <MathText math={`K_{I,cr} = ${(stabilityInfo.kiCr || 0).toFixed(3)}`} />. Ajuste o controle deslizante de <MathText math="K_c" /> para explorar como o ganho proporcional amplia ou restringe a faixa estável do integrador!
                  </>
                )}
                {controllerType === "PID" && (
                  <>
                    A ação derivativa (<MathText math="K_D s" />) antecipa a taxa de variação do erro e introduz avanço de fase. Na equação característica <MathText math="s^4 + 3s^3 + (2 + K_D)s^2 + K_c s + K_I = 0" />, o coeficiente <MathText math="a_2 = 2 + K_D" /> aumenta diretamente, expandindo o limite crítico para <MathText math="K_{I,cr} = \frac{K_c}{9}[3(2 + K_D) - K_c]" />. Isso permite ganhos integrativos significativamente maiores sem perder a estabilidade!
                  </>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Stability Status, Complex Plane & Mathematical Steps */}
        <div className="lg:col-span-7 space-y-6">
          {/* Main Status Banner */}
          <div
            className={`p-6 rounded-2xl border transition-all duration-300 shadow-xs ${
              stabilityInfo.isCritical
                ? "bg-amber-50/90 border-amber-300 text-amber-950"
                : stabilityInfo.isStable
                ? "bg-emerald-50/90 border-emerald-300 text-emerald-950"
                : "bg-rose-50/90 border-rose-300 text-rose-950"
            }`}
          >
            <div className="flex items-start gap-3.5">
              {stabilityInfo.isCritical ? (
                <AlertTriangle className="w-7 h-7 text-amber-600 shrink-0 mt-0.5" />
              ) : stabilityInfo.isStable ? (
                <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-7 h-7 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-lg">{stabilityInfo.statusTitle}</h4>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                      stabilityInfo.isCritical
                        ? "bg-amber-200/70 text-amber-900"
                        : stabilityInfo.isStable
                        ? "bg-emerald-200/70 text-emerald-900"
                        : "bg-rose-200/70 text-rose-900"
                    }`}
                  >
                    {stabilityInfo.isCritical ? "Crítico" : stabilityInfo.isStable ? "Estável" : "Instável"}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-700">{stabilityInfo.explanation}</p>
              </div>
            </div>

            {/* Quick Metrics Grid */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white/80 p-3 rounded-xl border border-black/5">
              <div>
                <span className="text-slate-500 uppercase block text-[10px] font-semibold">Equação Característica</span>
                <span className="font-bold text-slate-900 font-mono text-[11px] block mt-0.5">
                  <MathText math={stabilityInfo.charEquation} />
                </span>
              </div>
              <div>
                <span className="text-slate-500 uppercase block text-[10px] font-semibold">Faixa Válida</span>
                <span className="font-bold text-slate-900 block mt-0.5">{stabilityInfo.rangeText}</span>
              </div>
              <div>
                <span className="text-slate-500 uppercase block text-[10px] font-semibold">Polos em Malha Fechada</span>
                <span className="font-bold text-slate-900 block mt-0.5 font-mono text-[11px]">
                  {stabilityInfo.poles.map((p, idx) => (
                    <span key={idx} className="inline-block mr-2">
                      s_{idx + 1} = {p.re.toFixed(2)}
                      {p.im !== 0 ? ` ${p.im > 0 ? "+" : "-"} ${Math.abs(p.im).toFixed(2)}j` : ""}
                    </span>
                  ))}
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Complex s-Plane (Plano Complexo de Polos) */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-indigo-600" /> Plano Complexo <MathText math="s = \sigma + j\omega" /> (Localização dos Polos)
              </h4>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200">
                  Semiplano Esquerdo: Estável (<MathText math="\sigma < 0" />)
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold border border-rose-200">
                  Semiplano Direito: Instável (<MathText math="\sigma > 0" />)
                </span>
              </div>
            </div>

            {/* SVG Complex Plane Canvas */}
            <div className="w-full bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col items-center">
              <svg viewBox="-200 -120 400 240" className="w-full max-w-lg h-56 select-none overflow-visible">
                {/* Left Half-Plane Stable Background */}
                <rect x="-200" y="-120" width="200" height="240" fill="#ecfdf5" opacity="0.8" />
                {/* Right Half-Plane Unstable Background */}
                <rect x="0" y="-120" width="200" height="240" fill="#fff1f2" opacity="0.8" />

                {/* Half-plane badge indicators at bottom of plane - well clear of central imaginary axis */}
                <g opacity="0.9">
                  <rect x="-175" y="96" width="135" height="18" rx="4" fill="#d1fae5" stroke="#a7f3d0" />
                  <text x="-107" y="108" textAnchor="middle" fill="#047857" fontSize="9" fontWeight="bold">
                    Semiplano Esquerdo (Estável)
                  </text>
                </g>
                <g opacity="0.9">
                  <rect x="40" y="96" width="135" height="18" rx="4" fill="#ffe4e6" stroke="#fecdd3" />
                  <text x="107" y="108" textAnchor="middle" fill="#be123c" fontSize="9" fontWeight="bold">
                    Semiplano Direito (Instável)
                  </text>
                </g>

                {/* Grid Lines */}
                {[-150, -100, -50, 50, 100, 150].map((gx) => (
                  <line key={gx} x1={gx} y1="-120" x2={gx} y2="120" stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="3 3" />
                ))}
                {[-90, -60, -30, 30, 60, 90].map((gy) => (
                  <line key={gy} x1="-200" y1={gy} x2="200" y2={gy} stroke="#cbd5e1" strokeWidth="0.5" strokeDasharray="3 3" />
                ))}

                {/* Axis lines */}
                {/* Real Axis (Sigma) */}
                <line x1="-200" y1="0" x2="200" y2="0" stroke="#475569" strokeWidth="1.5" />
                {/* Imaginary Axis (jOmega) */}
                <line x1="0" y1="-120" x2="0" y2="120" stroke="#0284c7" strokeWidth="2" />

                {/* Axis Labels - completely clear with no overlapping subtitles */}
                <text x="190" y="-8" textAnchor="end" fill="#334155" fontSize="11" fontWeight="bold">
                  Real (σ)
                </text>
                <text x="8" y="-105" textAnchor="start" fill="#0284c7" fontSize="11" fontWeight="bold">
                  Imaginário (jω)
                </text>

                {/* Origin Marker */}
                <text x="-8" y="14" textAnchor="end" fill="#64748b" fontSize="10" fontFamily="monospace">
                  0
                </text>

                {/* Ticks */}
                <text x="-100" y="14" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
                  -2.0
                </text>
                <text x="-50" y="14" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
                  -1.0
                </text>
                <text x="50" y="14" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
                  +1.0
                </text>
                <text x="100" y="14" textAnchor="middle" fill="#64748b" fontSize="9" fontFamily="monospace">
                  +2.0
                </text>

                <text x="6" y="-50" textAnchor="start" fill="#0284c7" fontSize="9" fontFamily="monospace">
                  +1.5j
                </text>
                <text x="6" y="50" textAnchor="start" fill="#0284c7" fontSize="9" fontFamily="monospace">
                  -1.5j
                </text>

                {/* Plot the Poles: Scale: 50 px = 1.0 unit */}
                {stabilityInfo.poles.map((pole, idx) => {
                  const px = Math.max(-190, Math.min(190, pole.re * 50));
                  const py = Math.max(-110, Math.min(110, -pole.im * 33.33));
                  const isRHP = pole.re > 0.02;
                  const isAxis = Math.abs(pole.re) <= 0.02;

                  const color = isAxis ? "#d97706" : isRHP ? "#e11d48" : "#059669";
                  const labelX = px > 90 ? px - 86 : px + 8;
                  const textX = px > 90 ? px - 82 : px + 12;

                  return (
                    <g key={idx} className="transition-all duration-300">
                      {/* Cross marker */}
                      <line x1={px - 6} y1={py - 6} x2={px + 6} y2={py + 6} stroke={color} strokeWidth="3" strokeLinecap="round" />
                      <line x1={px - 6} y1={py + 6} x2={px + 6} y2={py - 6} stroke={color} strokeWidth="3" strokeLinecap="round" />
                      {/* Pole label */}
                      <rect
                        x={labelX}
                        y={py - 16}
                        width="78"
                        height="18"
                        rx="4"
                        fill="white"
                        stroke={color}
                        strokeWidth="1"
                        opacity="0.95"
                      />
                      <text x={textX} y={py - 4} fill={color} fontSize="9" fontWeight="bold" fontFamily="monospace">
                        s_{idx + 1}: {pole.re.toFixed(2)}{pole.im !== 0 ? (pole.im > 0 ? `+${pole.im.toFixed(1)}j` : `${pole.im.toFixed(1)}j`) : ""}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Direct Substitution Mathematical Proof Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Shuffle className="w-5 h-5 text-emerald-600" /> Demonstração Analítica por Substituição Direta (<MathText math="s = j\omega" />)
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              O método da substituição direta determina os limites exatos de estabilidade substituindo a raiz <MathText math="s" /> por uma frequência puramente imaginária <MathText math="j\omega" /> na equação característica do sistema:
            </p>

            <div className="space-y-4 font-sans text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div>
                <div className="font-bold text-slate-900 mb-1">
                  Passo 1: Substituir <MathText math="s = j\omega" /> na Equação Característica
                </div>
                {controllerType === "P" ? (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math="(j\omega)^3 + 3(j\omega)^2 + 2(j\omega) + (1 + K_c) = 0" />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math="-j\omega^3 - 3\omega^2 + 2j\omega + (1 + K_c) = 0" />
                    </div>
                  </div>
                ) : controllerType === "PI" ? (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math="(j\omega)^4 + 3(j\omega)^3 + 2(j\omega)^2 + K_c(j\omega) + K_I = 0" />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math="\omega^4 - 3j\omega^3 - 2\omega^2 + j K_c \omega + K_I = 0" />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math={`(j\\omega)^4 + 3(j\\omega)^3 + (2 + K_D)(j\\omega)^2 + K_c(j\\omega) + K_I = 0`} />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit">
                      <MathText math={`\\omega^4 - 3j\\omega^3 - (2 + K_D)\\omega^2 + j K_c \\omega + K_I = 0`} />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="font-bold text-slate-900 mb-1">Passo 2: Separar as Partes Real e Imaginária</div>
                {controllerType === "P" ? (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-emerald-900 font-medium">
                      <strong>Parte Real:</strong> <MathText math="-3\omega^2 + (1 + K_c) = 0" />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-indigo-900 font-medium">
                      <strong>Parte Imaginária:</strong> <MathText math="2\omega - \omega^3 = 0 \implies \omega(\sqrt{2} - \omega)(\sqrt{2} + \omega) = 0" />
                    </div>
                  </div>
                ) : controllerType === "PI" ? (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-emerald-900 font-medium">
                      <strong>Parte Real:</strong> <MathText math="\omega^4 - 2\omega^2 + K_I = 0" />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-indigo-900 font-medium">
                      <strong>Parte Imaginária:</strong> <MathText math="K_c \omega - 3\omega^3 = 0 \implies \omega(K_c - 3\omega^2) = 0 \implies \omega_{cr}^2 = \frac{K_c}{3}" /> (para <MathText math="\omega \neq 0" />)
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5 pl-3">
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-emerald-900 font-medium">
                      <strong>Parte Real:</strong> <MathText math="\omega^4 - (2 + K_D)\omega^2 + K_I = 0" />
                    </div>
                    <div className="bg-white p-2 rounded border border-slate-200 w-fit text-indigo-900 font-medium">
                      <strong>Parte Imaginária:</strong> <MathText math="K_c \omega - 3\omega^3 = 0 \implies \omega(K_c - 3\omega^2) = 0 \implies \omega_{cr}^2 = \frac{K_c}{3}" /> (para <MathText math="\omega \neq 0" />)
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="font-bold text-slate-900 mb-1">Passo 3: Determinar as Raízes Críticas e a Faixa de Estabilidade</div>
                {controllerType === "P" ? (
                  <div className="space-y-2 pl-3">
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      1. Para <MathText math="\omega^2 = 2" /> (cruzamento do eixo imaginário):
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math="-3(2) + 1 + K_c = 0 \implies -6 + 1 + K_c = 0 \implies K_{c,cr} = 5" />
                      </div>
                    </div>
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      2. Para <MathText math="\omega = 0" /> (polo passando pela origem):
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math="-3(0)^2 + 1 + K_c = 0 \implies 1 + K_c = 0 \implies K_{c,min} = -1" />
                      </div>
                    </div>
                    <div className="p-2.5 bg-emerald-50 rounded border border-emerald-200 text-emerald-900 font-bold">
                      Conclusão: O sistema em malha fechada é assintoticamente estável para <MathText math="-1 < K_c < 5" />.
                    </div>
                  </div>
                ) : controllerType === "PI" ? (
                  <div className="space-y-2 pl-3">
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      Substituindo <MathText math="\omega_{cr}^2 = \frac{K_c}{3}" /> na equação da parte real:
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math="\left(\frac{K_c}{3}\right)^2 - 2\left(\frac{K_c}{3}\right) + K_I = 0 \implies \frac{K_c^2}{9} - \frac{6K_c}{9} + K_I = 0 \implies K_{I,cr} = \frac{K_c(6 - K_c)}{9}" />
                      </div>
                    </div>
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      Com o ganho proporcional configurado (<MathText math={`K_c = ${kcSlider.toFixed(2)}`} />):
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math={`K_{I,cr} = \\frac{${kcSlider.toFixed(2)}(6 - ${kcSlider.toFixed(2)})}{9} = ${(stabilityInfo.kiCr || 0).toFixed(3)}`} />
                      </div>
                      {kcSlider > 0 && kcSlider < 6 && (
                        <div className="text-[11px] text-slate-600 mt-1">
                          Frequência crítica de oscilação: <MathText math={`\\omega_{cr} = \\sqrt{\\frac{${kcSlider.toFixed(2)}}{3}} = ${(stabilityInfo.omegaCr || 0).toFixed(3)}\\text{ rad/s}`} />
                        </div>
                      )}
                    </div>
                    <div className={`p-2.5 rounded border font-bold ${
                      kcSlider > 0 && kcSlider < 6
                        ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                        : "bg-rose-50 border-rose-200 text-rose-900"
                    }`}>
                      {kcSlider > 0 && kcSlider < 6
                        ? `Conclusão: Para K_c = ${kcSlider.toFixed(2)}, a faixa de sintonia estável do integrador é 0 < K_I < ${(stabilityInfo.kiCr || 0).toFixed(3)}.`
                        : `Conclusão: Para K_c = ${kcSlider.toFixed(2)} (fora de 0 < K_c < 6), o sistema em malha fechada é incondicionalmente instável para qualquer K_I > 0.`}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 pl-3">
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      Substituindo <MathText math="\omega_{cr}^2 = \frac{K_c}{3}" /> na equação da parte real:
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math="\left(\frac{K_c}{3}\right)^2 - (2 + K_D)\left(\frac{K_c}{3}\right) + K_I = 0 \implies K_{I,cr} = \frac{K_c}{9}[3(2 + K_D) - K_c]" />
                      </div>
                    </div>
                    <div className="bg-white p-2.5 rounded border border-slate-200 font-medium text-slate-800 leading-relaxed">
                      Com os valores configurados (<MathText math={`K_c = ${kcSlider.toFixed(2)}`} /> e <MathText math={`K_D = ${kdSlider.toFixed(2)}`} />):
                      <div className="pl-3 mt-1 text-emerald-800 font-bold">
                        <MathText math={`K_{I,cr} = \\frac{${kcSlider.toFixed(2)}}{9}[3(2 + ${kdSlider.toFixed(2)}) - ${kcSlider.toFixed(2)}] = ${(stabilityInfo.kiCr || 0).toFixed(3)}`} />
                      </div>
                      <div className="text-[11px] text-slate-600 mt-1">
                        Frequência crítica de oscilação: <MathText math={`\\omega_{cr} = \\sqrt{\\frac{${kcSlider.toFixed(2)}}{3}} = ${(stabilityInfo.omegaCr || 0).toFixed(3)}\\text{ rad/s}`} />
                      </div>
                    </div>
                    <div className="p-2.5 bg-emerald-50 rounded border border-emerald-200 text-emerald-900 font-bold">
                      Conclusão: Com ação derivativa <MathText math={`K_D = ${kdSlider.toFixed(2)}`} />, a faixa estável do integrador amplia-se para <MathText math={`0 < K_I < ${(stabilityInfo.kiCr || 0).toFixed(3)}`} />.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
