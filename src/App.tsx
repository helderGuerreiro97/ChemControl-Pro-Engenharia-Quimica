import React, { useState, useCallback } from "react";
import { KeyRound } from "lucide-react";
import LaplaceModule from "./components/LaplaceModule";
import SmithModule from "./components/SmithModule";
import DiagramsModule from "./components/DiagramsModule";
import ModelingModule from "./components/ModelingModule";
import WelcomeSplash from "./components/WelcomeSplash";
import AIConfigModal from "./components/AIConfigModal";
import { AIConfigProvider, useAIConfig } from "./contexts/AIConfigContext";
import { TabType } from "./types";

function AppContent() {
  const [activeTab, setActiveTab] = useState<TabType>("laplace");
  const [showWelcome, setShowWelcome] = useState<boolean>(true);
  const { isConfigured, openModal, providerInfo } = useAIConfig();

  const handleDismissWelcome = useCallback(() => {
    setShowWelcome(false);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {showWelcome && <WelcomeSplash onDismiss={handleDismissWelcome} />}
      <AIConfigModal />

      {/* Sleek Top Navigation Bar */}
      <nav className="h-16 bg-indigo-900 text-white flex items-center justify-between gap-2 px-3 sm:px-6 shadow-md shrink-0 sticky top-0 z-50">
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 bg-indigo-500 rounded flex items-center justify-center font-bold text-lg text-white">C</div>
          <h1 className="text-base sm:text-xl font-semibold tracking-tight whitespace-nowrap">
            ChemControl <span className="font-light opacity-80 italic">Pro</span>
          </h1>
        </div>
        
        <div className="flex gap-1 h-full overflow-x-auto scrollbar-none min-w-0">
          <button
            onClick={() => setActiveTab("laplace")}
            className={`px-3 sm:px-4 h-full flex items-center transition-colors border-b-4 text-xs sm:text-sm font-medium shrink-0 ${
              activeTab === "laplace"
                ? "bg-indigo-800/50 border-indigo-400 text-white"
                : "border-transparent text-indigo-200 hover:text-white hover:bg-indigo-800"
            }`}
          >
            1. Laplace
          </button>
          <button
            onClick={() => setActiveTab("smith")}
            className={`px-3 sm:px-4 h-full flex items-center transition-colors border-b-4 text-xs sm:text-sm font-medium shrink-0 ${
              activeTab === "smith"
                ? "bg-indigo-800/50 border-indigo-400 text-white"
                : "border-transparent text-indigo-200 hover:text-white hover:bg-indigo-800"
            }`}
          >
            2. Identificação
          </button>
          <button
            onClick={() => setActiveTab("diagrams")}
            className={`px-3 sm:px-4 h-full flex items-center transition-colors border-b-4 text-xs sm:text-sm font-medium shrink-0 ${
              activeTab === "diagrams"
                ? "bg-indigo-800/50 border-indigo-400 text-white"
                : "border-transparent text-indigo-200 hover:text-white hover:bg-indigo-800"
            }`}
          >
            3. Diagramas & Estabilidade
          </button>
          <button
            onClick={() => setActiveTab("modeling")}
            className={`px-3 sm:px-4 h-full flex items-center transition-colors border-b-4 text-xs sm:text-sm font-medium shrink-0 ${
              activeTab === "modeling"
                ? "bg-indigo-800/50 border-indigo-400 text-white"
                : "border-transparent text-indigo-200 hover:text-white hover:bg-indigo-800"
            }`}
          >
            4. Modelagem Matemática
          </button>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3 text-xs shrink-0">
          <button
            type="button"
            onClick={openModal}
            title={
              isConfigured
                ? `IA configurada (${providerInfo.name}). Clique para alterar ou remover sua chave.`
                : "Configure sua própria chave API de IA para usar os Módulos 1 e 4."
            }
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              isConfigured
                ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-100 hover:bg-emerald-500/30"
                : "bg-indigo-800/90 border-indigo-400/60 text-white hover:bg-indigo-700"
            }`}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">
              {isConfigured ? `IA: ${providerInfo.name}` : "Configurar IA"}
            </span>
          </button>
          <span className="hidden lg:inline opacity-80 whitespace-nowrap">
            Criador: Helder Guerreiro
          </span>
          <div className="hidden md:flex w-8 h-8 rounded-full bg-indigo-700 border border-indigo-400 shrink-0 items-center justify-center font-bold text-[11px] text-indigo-100" title="Helder Guerreiro">
            HG
          </div>
        </div>
      </nav>

      {/* Main Content Stage */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Tab contents viewport */}
        <div className="transition-all duration-300">
          {activeTab === "laplace" && <LaplaceModule />}
          {activeTab === "smith" && <SmithModule />}
          {activeTab === "diagrams" && <DiagramsModule />}
          {activeTab === "modeling" && <ModelingModule />}
        </div>

      </main>

      {/* Humble educational footer */}
      <footer className="border-t border-slate-200/60 bg-white py-6 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-xs text-slate-500 space-y-1">
          <p>© {new Date().getFullYear()} ChemControl Pro — Controle e Simulação de Processos • Material didático para Engenharia Química.</p>
          <p className="text-slate-400">
            Criador: <strong className="text-slate-600 font-medium">Helder Guerreiro</strong> • Contato:{" "}
            <a
              href="mailto:engenhariaquimicahg@gmail.com"
              className="text-indigo-600 hover:text-indigo-800 hover:underline"
            >
              engenhariaquimicahg@gmail.com
            </a>
          </p>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <AIConfigProvider>
      <AppContent />
    </AIConfigProvider>
  );
}
