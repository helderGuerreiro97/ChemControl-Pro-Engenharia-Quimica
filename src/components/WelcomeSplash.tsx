import React, { useState } from "react";
import {
  Activity,
  BookOpen,
  FileText,
  Mail,
  Network,
  ArrowRight,
  Copy,
  Check,
} from "lucide-react";

interface WelcomeSplashProps {
  onDismiss: () => void;
}

const CREATOR_NAME = "Helder Guerreiro";
const CREATOR_EMAIL = "engenhariaquimicahg@gmail.com";

export default function WelcomeSplash({ onDismiss }: WelcomeSplashProps) {
  const [copied, setCopied] = useState(false);
  const [closing, setClosing] = useState(false);

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onDismiss, 250);
  };

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(CREATOR_EMAIL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silencioso caso clipboard não esteja disponível
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[120] flex items-center justify-center bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 p-4 transition-opacity duration-250 ${
        closing ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-splash-title"
    >
      {/* Subtle geometric background accents */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/15 blur-3xl" />
        <div className="absolute -bottom-32 -right-24 h-96 w-96 rounded-full bg-blue-500/15 blur-3xl" />
      </div>

      <div className="relative w-full max-w-2xl bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl border border-white/20 overflow-hidden text-slate-800">
        <div className="h-1.5 w-full bg-indigo-600" />

        <div className="p-6 sm:p-10 space-y-7">
          {/* App Brand */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-extrabold text-3xl shadow-lg shadow-indigo-600/25 shrink-0">
              C
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">
                Bem-vindo(a) ao
              </p>
              <h1
                id="welcome-splash-title"
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900"
              >
                ChemControl <span className="font-light italic text-indigo-700">Pro</span>
              </h1>
              <p className="text-sm text-slate-600 mt-0.5">
                Controle e Simulação de Processos para Engenharia Química
              </p>
            </div>
          </div>

          {/* Short app presentation */}
          <p className="text-sm text-slate-600 leading-relaxed">
            Plataforma didática e interativa para estudo, cálculo passo a passo e simulação
            dinâmica de sistemas químicos — reunindo quatro módulos integrados:
          </p>

          {/* 4 Modules Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <BookOpen className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">1. Transformada de Laplace</div>
                <div className="text-slate-500">Direta e inversa com resolução detalhada.</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <Activity className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">2. Identificação de Sistemas</div>
                <div className="text-slate-500">Modelos FOPDT e 2ª ordem interativos.</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <Network className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">3. Diagramas & Estabilidade</div>
                <div className="text-slate-500">Álgebra de blocos e critério de Routh-Hurwitz.</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/70">
              <FileText className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-slate-800">4. Modelagem Matemática</div>
                <div className="text-slate-500">Dedução analítica completa (passos a → h).</div>
              </div>
            </div>
          </div>

          {/* Creator & Contact Card */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100">
            <div className="space-y-0.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500">
                Criador & Responsável
              </p>
              <p className="text-base font-bold text-indigo-950">{CREATOR_NAME}</p>
              <div className="flex items-center gap-2 text-xs text-indigo-800 flex-wrap">
                <a
                  href={`mailto:${CREATOR_EMAIL}`}
                  className="inline-flex items-center gap-1.5 font-medium hover:text-indigo-600 hover:underline"
                >
                  <Mail className="w-3.5 h-3.5" />
                  {CREATOR_EMAIL}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                  title="Copiar e-mail"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold shadow-md shadow-indigo-600/20 transition-colors cursor-pointer shrink-0"
            >
              Entrar no App
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
