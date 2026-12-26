import { BlockNode, BlockEdge } from "./BlockDiagramWorkbench";

export interface PresetExample {
  id: "cascade" | "parallel" | "feedback";
  name: string;
  subtitle: string;
  description: string;
  nodes: BlockNode[];
  edges: BlockEdge[];
}

export const PRESET_EXAMPLES: Record<"cascade" | "parallel" | "feedback", PresetExample> = {
  cascade: {
    id: "cascade",
    name: "Exemplo 1: Sistema de Controle em Cascata Completo",
    subtitle: "Malha Externa de Temperatura (Master) + Malha Interna de Vazão da Camisa (Slave)",
    description:
      "Controle de temperatura em reator encamisado/trocador de calor. O controlador primário (Gc1) envia o setpoint de vazão para o controlador secundário (Gc2), que comanda a válvula de controle (Gv) e a dinâmica da camisa (Gp2). O calor transmitido afeta o reator principal (Gp1). Cada etapa é rigorosamente redutível analiticamente.",
    nodes: [
      { id: "r1", type: "input", label: "R1(s)", latex: "R_1(s)", x: 35, y: 120, description: "Setpoint Primário de Temperatura" },
      { id: "sum1", type: "sum", label: "Σ1", latex: "\\Sigma_1", x: 125, y: 120, description: "Comparador Primário (Erro de Temp.)" },
      { id: "gc1", type: "block", label: "Gc1(s)", latex: "G_{c1}(s)", x: 200, y: 104, description: "Controlador Primário (Mestre - Temp.)" },
      { id: "sum2", type: "sum", label: "Σ2", latex: "\\Sigma_2", x: 335, y: 120, description: "Comparador Secundário (Erro de Vazão)" },
      { id: "gc2", type: "block", label: "Gc2(s)", latex: "G_{c2}(s)", x: 410, y: 104, description: "Controlador Secundário (Escravo - Vazão)" },
      { id: "gv", type: "block", label: "Gv(s)", latex: "G_v(s)", x: 535, y: 104, description: "Válvula de Controle de Fluido Térmico" },
      { id: "gp2", type: "block", label: "Gp2(s)", latex: "G_{p2}(s)", x: 660, y: 104, description: "Dinâmica da Camisa Térmica (Vazão)" },
      { id: "takeoff2", type: "takeoff", label: "•", latex: "\\bullet", x: 780, y: 120, description: "Derivação da Medição de Vazão" },
      { id: "h2", type: "block", label: "H2(s)", latex: "H_2(s)", x: 535, y: 220, direction: "rtl", description: "Transmissor Secundário de Vazão (Feedback)" },
      { id: "gp1", type: "block", label: "Gp1(s)", latex: "G_{p1}(s)", x: 835, y: 104, description: "Processo Primário (Reator Térmico)" },
      { id: "takeoff1", type: "takeoff", label: "•", latex: "\\bullet", x: 955, y: 120, description: "Derivação da Temperatura Controlada" },
      { id: "h1", type: "block", label: "H1(s)", latex: "H_1(s)", x: 535, y: 330, direction: "rtl", description: "Sensor/Transmissor Primário de Temperatura (Feedback)" },
      { id: "y1", type: "output", label: "T(s)", latex: "T(s)", x: 1015, y: 120, description: "Temperatura Controlada de Saída" },
    ],
    edges: [
      { id: "e1", from: "r1", to: "sum1", sign: "+", fromPort: "right", toPort: "left" },
      { id: "e2", from: "sum1", to: "gc1", fromPort: "right", toPort: "left" },
      { id: "e3", from: "gc1", to: "sum2", sign: "+", fromPort: "right", toPort: "left" },
      { id: "e4", from: "sum2", to: "gc2", fromPort: "right", toPort: "left" },
      { id: "e5", from: "gc2", to: "gv", fromPort: "right", toPort: "left" },
      { id: "e6", from: "gv", to: "gp2", fromPort: "right", toPort: "left" },
      { id: "e7", from: "gp2", to: "takeoff2", fromPort: "right", toPort: "left" },
      { id: "e8", from: "takeoff2", to: "gp1", fromPort: "right", toPort: "left" },
      { id: "e9", from: "takeoff2", to: "h2", fromPort: "bottom", toPort: "right" },
      { id: "e10", from: "h2", to: "sum2", sign: "-", fromPort: "left", toPort: "bottom" },
      { id: "e11", from: "gp1", to: "takeoff1", fromPort: "right", toPort: "left" },
      { id: "e12", from: "takeoff1", to: "y1", fromPort: "right", toPort: "left" },
      { id: "e13", from: "takeoff1", to: "h1", fromPort: "bottom", toPort: "right" },
      { id: "e14", from: "h1", to: "sum1", sign: "-", fromPort: "left", toPort: "bottom" },
    ],
  },
  parallel: {
    id: "parallel",
    name: "Exemplo 2: Processo Multicaminho com By-Pass e Realimentação",
    subtitle: "Ramos Paralelos (G1 e G2), Processo em Série (G3), Controlador (Gc) e Sensor (H)",
    description:
      "Sistema de engenharia química com reciclo/by-pass térmico sob malha fechada. Requer a combinação sequencial das 3 regras fundamentais: redução em paralelo dos ramos G1(s) e G2(s), cascata com o controlador Gc e o processo G3, e fechamento de malha com o sensor H(s).",
    nodes: [
      { id: "r", type: "input", label: "R(s)", latex: "R(s)", x: 40, y: 130, description: "Referência / Setpoint Global" },
      { id: "sum_fb", type: "sum", label: "Σ1", latex: "\\Sigma_1", x: 130, y: 130, description: "Comparador da Malha Principal" },
      { id: "gc", type: "block", label: "Gc(s)", latex: "G_c(s)", x: 210, y: 114, description: "Controlador Principal do Sistema" },
      { id: "takeoff_split", type: "takeoff", label: "•", latex: "\\bullet", x: 340, y: 130, description: "Bifurcação de Fluxo (By-pass / Reciclo)" },
      { id: "g1", type: "block", label: "G1(s)", latex: "G_1(s)", x: 420, y: 54, description: "Ramo Superior (Linha Principal de Reação)" },
      { id: "g2", type: "block", label: "G2(s)", latex: "G_2(s)", x: 420, y: 204, description: "Ramo Inferior (Linha de By-Pass / Reciclo)" },
      { id: "sum_par", type: "sum", label: "Σ2", latex: "\\Sigma_2", x: 560, y: 130, description: "Convergência dos Ramos Paralelos" },
      { id: "g3", type: "block", label: "G3(s)", latex: "G_3(s)", x: 640, y: 114, description: "Processo em Série (Misturador / Separador)" },
      { id: "takeoff_y", type: "takeoff", label: "•", latex: "\\bullet", x: 775, y: 130, description: "Tomada de Sinal da Saída" },
      { id: "h", type: "block", label: "H(s)", latex: "H(s)", x: 480, y: 310, direction: "rtl", description: "Sensor / Transmissor da Malha de Retorno" },
      { id: "y", type: "output", label: "Y(s)", latex: "Y(s)", x: 840, y: 130, description: "Variável Controlada de Saída" },
    ],
    edges: [
      { id: "ep1", from: "r", to: "sum_fb", sign: "+", fromPort: "right", toPort: "left" },
      { id: "ep2", from: "sum_fb", to: "gc", fromPort: "right", toPort: "left" },
      { id: "ep3", from: "gc", to: "takeoff_split", fromPort: "right", toPort: "left" },
      { id: "ep4", from: "takeoff_split", to: "g1", fromPort: "top", toPort: "left" },
      { id: "ep5", from: "takeoff_split", to: "g2", fromPort: "bottom", toPort: "left" },
      { id: "ep6", from: "g1", to: "sum_par", sign: "+", fromPort: "right", toPort: "top" },
      { id: "ep7", from: "g2", to: "sum_par", sign: "+", fromPort: "right", toPort: "bottom" },
      { id: "ep8", from: "sum_par", to: "g3", fromPort: "right", toPort: "left" },
      { id: "ep9", from: "g3", to: "takeoff_y", fromPort: "right", toPort: "left" },
      { id: "ep10", from: "takeoff_y", to: "y", fromPort: "right", toPort: "left" },
      { id: "ep11", from: "takeoff_y", to: "h", fromPort: "bottom", toPort: "right" },
      { id: "ep12", from: "h", to: "sum_fb", sign: "-", fromPort: "left", toPort: "bottom" },
    ],
  },
  feedback: {
    id: "feedback",
    name: "Exemplo 3: Pré-Filtro, Malha Interna Rápida e Malha Principal",
    subtitle: "Filtro de Referência (Gf), Controlador (Gc), Estabilização Interna (H2) e Sensor Primário (H1)",
    description:
      "Arquitetura industrial de controle de alto desempenho para rejeição de perturbações e atenuação de sobre-sinal. Combina pré-filtro no setpoint Gf(s), atuador Ga(s), malha secundária interna rápida com H2(s) e malha externa primária com H1(s).",
    nodes: [
      { id: "rf", type: "input", label: "R(s)", latex: "R(s)", x: 30, y: 120, description: "Comando de Referência" },
      { id: "gf", type: "block", label: "Gf(s)", latex: "G_f(s)", x: 110, y: 104, description: "Pré-Filtro de Setpoint" },
      { id: "sum1", type: "sum", label: "Σ1", latex: "\\Sigma_1", x: 235, y: 120, description: "Comparador Principal" },
      { id: "gc", type: "block", label: "Gc(s)", latex: "G_c(s)", x: 305, y: 104, description: "Controlador Principal" },
      { id: "sum2", type: "sum", label: "Σ2", latex: "\\Sigma_2", x: 430, y: 120, description: "Comparador Interno" },
      { id: "ga", type: "block", label: "Ga(s)", latex: "G_a(s)", x: 500, y: 104, description: "Atuador Dinâmico" },
      { id: "gp1", type: "block", label: "Gp1(s)", latex: "G_{p1}(s)", x: 625, y: 104, description: "Dinâmica Secundária Rápida" },
      { id: "takeoff2", type: "takeoff", label: "•", latex: "\\bullet", x: 745, y: 120, description: "Derivação da Malha Interna" },
      { id: "h2", type: "block", label: "H2(s)", latex: "H_2(s)", x: 580, y: 220, direction: "rtl", description: "Sensor / Tacômetro da Malha Interna" },
      { id: "gp2", type: "block", label: "Gp2(s)", latex: "G_{p2}(s)", x: 805, y: 104, description: "Dinâmica Primária do Processo" },
      { id: "takeoff1", type: "takeoff", label: "•", latex: "\\bullet", x: 930, y: 120, description: "Derivação da Saída Principal" },
      { id: "h1", type: "block", label: "H1(s)", latex: "H_1(s)", x: 580, y: 330, direction: "rtl", description: "Sensor Primário da Malha Externa" },
      { id: "yf", type: "output", label: "Y(s)", latex: "Y(s)", x: 990, y: 120, description: "Variável Controlada Final" },
    ],
    edges: [
      { id: "ef1", from: "rf", to: "gf", fromPort: "right", toPort: "left" },
      { id: "ef2", from: "gf", to: "sum1", sign: "+", fromPort: "right", toPort: "left" },
      { id: "ef3", from: "sum1", to: "gc", fromPort: "right", toPort: "left" },
      { id: "ef4", from: "gc", to: "sum2", sign: "+", fromPort: "right", toPort: "left" },
      { id: "ef5", from: "sum2", to: "ga", fromPort: "right", toPort: "left" },
      { id: "ef6", from: "ga", to: "gp1", fromPort: "right", toPort: "left" },
      { id: "ef7", from: "gp1", to: "takeoff2", fromPort: "right", toPort: "left" },
      { id: "ef8", from: "takeoff2", to: "gp2", fromPort: "right", toPort: "left" },
      { id: "ef9", from: "takeoff2", to: "h2", fromPort: "bottom", toPort: "right" },
      { id: "ef10", from: "h2", to: "sum2", sign: "-", fromPort: "left", toPort: "bottom" },
      { id: "ef11", from: "gp2", to: "takeoff1", fromPort: "right", toPort: "left" },
      { id: "ef12", from: "takeoff1", to: "yf", fromPort: "right", toPort: "left" },
      { id: "ef13", from: "takeoff1", to: "h1", fromPort: "bottom", toPort: "right" },
      { id: "ef14", from: "h1", to: "sum1", sign: "-", fromPort: "left", toPort: "bottom" },
    ],
  },
};
