import React, { useState, useRef, useEffect } from "react";
import {
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  Play,
  ArrowRight,
  Layers,
  GitMerge,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  X,
  Compass,
  Move,
  Link as LinkIcon,
  ArrowLeftRight,
  PlusCircle,
  MinusCircle,
  Edit3,
  Undo2,
  Redo2
} from "lucide-react";
import MathText from "./MathText";
import { PRESET_EXAMPLES } from "./diagramPresets";
import {
  PortType,
  getNodePortPos,
  getSmartDefaultPorts,
  getSignCoordinates,
  getEdgePath
} from "../utils/diagramRouter";

export interface BlockNode {
  id: string;
  type: "input" | "output" | "block" | "sum" | "takeoff";
  label: string;
  latex: string;
  x: number;
  y: number;
  sign?: "+" | "-";
  description?: string;
  direction?: "ltr" | "rtl"; // Left-to-right (forward) or Right-to-left (feedback)
}

export interface BlockEdge {
  id: string;
  from: string;
  to: string;
  sign?: "+" | "-";
  label?: string;
  fromPort?: PortType;
  toPort?: PortType;
}

export interface ReductionLog {
  id: string;
  stepNumber: number;
  type: "cascade" | "parallel" | "feedback";
  title: string;
  formula: string;
  explanation: string;
}

/**
 * Simplifies trivial takeoff points:
 * - If a takeoff point has only 1 incoming and 1 outgoing edge, it is a passthrough wire segment,
 *   so it bypasses itself and connects upstream directly to downstream.
 * - If a takeoff point has 0 outgoing edges, it is an orphaned branch point and is safely removed.
 */
function cleanupTrivialTakeoffs(
  currentNodes: BlockNode[],
  currentEdges: BlockEdge[]
): { nodes: BlockNode[]; edges: BlockEdge[] } {
  let updatedNodes = [...currentNodes];
  let updatedEdges = [...currentEdges];
  let changed = true;

  while (changed) {
    changed = false;
    for (const node of updatedNodes) {
      if (node.type === "takeoff") {
        const inEdges = updatedEdges.filter((e) => e.to === node.id);
        const outEdges = updatedEdges.filter((e) => e.from === node.id);

        if (outEdges.length === 0) {
          // Dead-end takeoff point
          updatedNodes = updatedNodes.filter((n) => n.id !== node.id);
          updatedEdges = updatedEdges.filter((e) => e.to !== node.id && e.from !== node.id);
          changed = true;
          break;
        } else if (outEdges.length === 1 && inEdges.length === 1) {
          // Passthrough takeoff: bypass it directly
          const inEdge = inEdges[0];
          const outEdge = outEdges[0];

          updatedNodes = updatedNodes.filter((n) => n.id !== node.id);
          updatedEdges = updatedEdges
            .filter((e) => e.id !== inEdge.id && e.id !== outEdge.id)
            .concat([
              {
                id: `byp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                from: inEdge.from,
                to: outEdge.to,
                fromPort: inEdge.fromPort || "right",
                toPort: outEdge.toPort || "left",
                sign: outEdge.sign || inEdge.sign,
              },
            ]);
          changed = true;
          break;
        }
      }
    }
  }

  return { nodes: updatedNodes, edges: updatedEdges };
}

export interface DiagramHistoryItem {
  nodes: BlockNode[];
  edges: BlockEdge[];
  reductionLogs: ReductionLog[];
}

export default function BlockDiagramWorkbench() {
  // Current active preset example
  const [activeExample, setActiveExample] = useState<"cascade" | "parallel" | "feedback">("cascade");

  // Diagram state (nodes and edges)
  const [nodes, setNodes] = useState<BlockNode[]>(() => JSON.parse(JSON.stringify(PRESET_EXAMPLES.cascade.nodes)));
  const [edges, setEdges] = useState<BlockEdge[]>(() => JSON.parse(JSON.stringify(PRESET_EXAMPLES.cascade.edges)));

  // Selected nodes for manual reductions or inspection
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  // Interaction mode: "select" or "connect"
  const [mode, setMode] = useState<"select" | "connect">("select");
  const [connectSource, setConnectSource] = useState<{ nodeId: string; port?: PortType } | null>(null);

  // Dragging state
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const hasDraggedRef = useRef<boolean>(false);

  // Reduction history log
  const [reductionLogs, setReductionLogs] = useState<ReductionLog[]>([]);

  // Undo / Redo history stack
  const [history, setHistory] = useState<DiagramHistoryItem[]>(() => [
    {
      nodes: JSON.parse(JSON.stringify(PRESET_EXAMPLES.cascade.nodes)),
      edges: JSON.parse(JSON.stringify(PRESET_EXAMPLES.cascade.edges)),
      reductionLogs: [],
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Push new state into the history stack (truncating any forward history)
  const pushHistory = (newNodes: BlockNode[], newEdges: BlockEdge[], newLogs?: ReductionLog[]) => {
    const logs = newLogs !== undefined ? newLogs : reductionLogs;
    const snapshot: DiagramHistoryItem = {
      nodes: JSON.parse(JSON.stringify(newNodes)),
      edges: JSON.parse(JSON.stringify(newEdges)),
      reductionLogs: JSON.parse(JSON.stringify(logs)),
    };
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      const updated = [...sliced, snapshot];
      if (updated.length > 50) updated.shift();
      return updated;
    });
    setHistoryIndex((prev) => Math.min(prev + 1, 49));
  };

  // Undo action
  const handleUndo = () => {
    if (historyIndex > 0) {
      const targetIdx = historyIndex - 1;
      const target = history[targetIdx];
      setHistoryIndex(targetIdx);
      setNodes(JSON.parse(JSON.stringify(target.nodes)));
      setEdges(JSON.parse(JSON.stringify(target.edges)));
      setReductionLogs(JSON.parse(JSON.stringify(target.reductionLogs)));
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
    }
  };

  // Redo action
  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      const targetIdx = historyIndex + 1;
      const target = history[targetIdx];
      setHistoryIndex(targetIdx);
      setNodes(JSON.parse(JSON.stringify(target.nodes)));
      setEdges(JSON.parse(JSON.stringify(target.edges)));
      setReductionLogs(JSON.parse(JSON.stringify(target.reductionLogs)));
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
    }
  };

  // Keyboard shortcut listener for Ctrl+Z (Undo) and Ctrl+Y / Ctrl+Shift+Z (Redo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (e.shiftKey) {
          e.preventDefault();
          handleRedo();
        } else {
          e.preventDefault();
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [history, historyIndex]);

  // Feedback / alert dialog for invalid reduction attempts or reduction milestones
  // Strictly separated: plain text for message/explanation, pure LaTeX for formula
  const [alertModal, setAlertModal] = useState<{
    open: boolean;
    type?: "info" | "warning" | "success";
    title: string;
    message: string;
    ruleTitle?: string;
    ruleExplanation?: string;
    formula?: string;
    suggestion?: string;
  }>({
    open: false,
    title: "",
    message: "",
  });

  const canvasRef = useRef<SVGSVGElement | null>(null);

  // Load a preset example
  const handleLoadExample = (exampleKey: "cascade" | "parallel" | "feedback") => {
    setActiveExample(exampleKey);
    const preset = PRESET_EXAMPLES[exampleKey];
    const initialNodes = JSON.parse(JSON.stringify(preset.nodes));
    const initialEdges = JSON.parse(JSON.stringify(preset.edges));
    setNodes(initialNodes);
    setEdges(initialEdges);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setConnectSource(null);
    setReductionLogs([]);
    setHistory([
      {
        nodes: initialNodes,
        edges: initialEdges,
        reductionLogs: [],
      },
    ]);
    setHistoryIndex(0);
  };

  // Reset current example to its initial state
  const handleResetCurrent = () => {
    handleLoadExample(activeExample);
  };

  // Clear canvas completely
  const handleClearAll = () => {
    setNodes([]);
    setEdges([]);
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setConnectSource(null);
    setReductionLogs([]);
    pushHistory([], []);
  };

  // Add an element to the canvas synchronously and accurately
  const handleAddElement = (
    type: "block" | "sum" | "takeoff" | "input" | "output",
    customLabel?: string,
    customLatex?: string,
    customDirection: "ltr" | "rtl" = "ltr"
  ) => {
    const id = `${type}_${Date.now()}`;
    let label = customLabel;
    let latex = customLatex;
    let desc = "Elemento do Diagrama";

    if (type === "sum") {
      label = label || "Σ";
      latex = latex || "\\Sigma";
      desc = "Ponto de Soma";
    } else if (type === "takeoff") {
      label = label || "•";
      latex = latex || "\\bullet";
      desc = "Ponto de Ramificação";
    } else if (type === "input") {
      label = label || "R(s)";
      latex = latex || "R(s)";
      desc = "Sinal de Entrada";
    } else if (type === "output") {
      label = label || "Y(s)";
      latex = latex || "Y(s)";
      desc = "Sinal de Saída";
    } else {
      // block
      const existingBlocks = nodes.filter((n) => n.type === "block").length + 1;
      label = label || `G${existingBlocks}(s)`;
      latex = latex || `G_{${existingBlocks}}(s)`;
      desc = "Bloco de Transferência";
    }

    const newNode: BlockNode = {
      id,
      type,
      label: label!,
      latex: latex!,
      direction: customDirection,
      x: 140 + Math.floor(Math.random() * 260),
      y: 100 + Math.floor(Math.random() * 140),
      description: desc,
    };

    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);
    setSelectedNodeIds([id]);
    setSelectedEdgeId(null);
    pushHistory(nextNodes, edges);
  };

  // Add a unified signal (Input or Output based on current canvas signals)
  const handleAddSignal = () => {
    const hasInput = nodes.some((n) => n.type === "input");
    const hasOutput = nodes.some((n) => n.type === "output");
    const role: "input" | "output" = !hasInput ? "input" : (!hasOutput ? "output" : "input");
    handleAddElement(role);
  };

  // Toggle signal role between Entrada R(s) and Saída Y(s)
  const handleToggleSignalRole = (nodeId: string, newRole: "input" | "output") => {
    const isInput = newRole === "input";
    const updated = nodes.map((n) => {
      if (n.id === nodeId) {
        let newLabel = n.label;
        let newLatex = n.latex;
        if (isInput && (!newLabel || newLabel === "Y(s)")) {
          newLabel = "R(s)";
          newLatex = "R(s)";
        } else if (!isInput && (!newLabel || newLabel === "R(s)")) {
          newLabel = "Y(s)";
          newLatex = "Y(s)";
        }
        return {
          ...n,
          type: newRole,
          label: newLabel,
          latex: newLatex,
          description: isInput ? "Sinal de Entrada" : "Sinal de Saída",
        };
      }
      return n;
    });
    setNodes(updated);
    pushHistory(updated, edges);
  };

  // Node Selection or Connecting by clicking node body
  const handleNodeClick = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation();

    if (mode === "connect") {
      if (!connectSource) {
        // First click: select source node
        const sourceNode = nodes.find((n) => n.id === nodeId);
        const defaultPort: PortType = sourceNode?.direction === "rtl" ? "left" : "right";
        setConnectSource({ nodeId, port: defaultPort });
      } else if (connectSource.nodeId !== nodeId) {
        // Second click: create connection with smart defaults
        const fromNode = nodes.find((n) => n.id === connectSource.nodeId);
        const toNode = nodes.find((n) => n.id === nodeId);
        if (fromNode && toNode) {
          const existingInToTarget = edges.filter((ed) => ed.to === toNode.id);
          const smart = getSmartDefaultPorts(fromNode, toNode, existingInToTarget);

          const newEdge: BlockEdge = {
            id: `edge_${Date.now()}`,
            from: connectSource.nodeId,
            to: nodeId,
            fromPort: connectSource.port || smart.fromPort,
            toPort: smart.toPort,
            sign: toNode.type === "sum" ? smart.defaultSign : undefined,
          };
          const nextEdges = [...edges, newEdge];
          setEdges(nextEdges);
          pushHistory(nodes, nextEdges);
        }
        setConnectSource(null);
        setMode("select");
      }
      return;
    }

    // Toggle selection
    setSelectedNodeIds((prev) => {
      if (prev.includes(nodeId)) {
        return prev.filter((id) => id !== nodeId);
      } else {
        return [...prev, nodeId];
      }
    });
    setSelectedEdgeId(null);
  };

  // Connecting by clicking a specific port anchor dot
  const handlePortClick = (nodeId: string, port: PortType, e: React.MouseEvent) => {
    e.stopPropagation();

    if (!connectSource) {
      // Start connection from this specific port
      setConnectSource({ nodeId, port });
      setMode("connect");
    } else if (connectSource.nodeId !== nodeId) {
      // Complete connection to this specific port
      const toNode = nodes.find((n) => n.id === nodeId);
      const defaultSign: "+" | "-" = toNode?.type === "sum" && (port === "bottom" || port === "right") ? "-" : "+";

      const newEdge: BlockEdge = {
        id: `edge_${Date.now()}`,
        from: connectSource.nodeId,
        to: nodeId,
        fromPort: connectSource.port || "right",
        toPort: port,
        sign: toNode?.type === "sum" ? defaultSign : undefined,
      };
      const nextEdges = [...edges, newEdge];
      setEdges(nextEdges);
      pushHistory(nodes, nextEdges);
      setConnectSource(null);
      setMode("select");
    }
  };

  // Toggle edge sign (+ / -) directly
  const handleToggleEdgeSign = (edgeId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const nextEdges = edges.map((ed) => {
      if (ed.id === edgeId) {
        const newSign: "+" | "-" = ed.sign === "-" ? "+" : "-";
        return { ...ed, sign: newSign };
      }
      return ed;
    });
    setEdges(nextEdges);
    pushHistory(nodes, nextEdges);
  };

  // Toggle node direction between Left-to-Right and Right-to-Left
  const handleToggleNodeDirection = (nodeId: string) => {
    const nextNodes = nodes.map((n) => {
      if (n.id === nodeId) {
        const nextDir: "ltr" | "rtl" = n.direction === "rtl" ? "ltr" : "rtl";
        return { ...n, direction: nextDir };
      }
      return n;
    });
    setNodes(nextNodes);
    pushHistory(nextNodes, edges);
  };

  // Update node label or latex
  const handleUpdateNodeProperty = (nodeId: string, property: "label" | "latex", value: string) => {
    const nextNodes = nodes.map((n) => (n.id === nodeId ? { ...n, [property]: value } : n));
    setNodes(nextNodes);
    pushHistory(nextNodes, edges);
  };

  // Update ports on selected edge
  const handleUpdateEdgePort = (edgeId: string, type: "fromPort" | "toPort", port: PortType) => {
    const nextEdges = edges.map((ed) => (ed.id === edgeId ? { ...ed, [type]: port } : ed));
    setEdges(nextEdges);
    pushHistory(nodes, nextEdges);
  };

  // Drag and drop handlers
  const handleMouseDown = (nodeId: string, e: React.MouseEvent) => {
    if (mode === "connect") return;
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;

    const svgRect = canvasRef.current?.getBoundingClientRect();
    if (!svgRect) return;

    hasDraggedRef.current = false;
    setDraggingNodeId(nodeId);
    setDragOffset({
      x: e.clientX - (svgRect.left + node.x),
      y: e.clientY - (svgRect.top + node.y),
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNodeId || !canvasRef.current) return;
    const svgRect = canvasRef.current.getBoundingClientRect();

    const newX = Math.max(15, Math.min(1040, e.clientX - svgRect.left - dragOffset.x));
    const newY = Math.max(15, Math.min(430, e.clientY - svgRect.top - dragOffset.y));

    hasDraggedRef.current = true;
    setNodes((prev) =>
      prev.map((n) => (n.id === draggingNodeId ? { ...n, x: Math.round(newX), y: Math.round(newY) } : n))
    );
  };

  const handleMouseUp = () => {
    if (hasDraggedRef.current) {
      pushHistory(nodes, edges);
      hasDraggedRef.current = false;
    }
    setDraggingNodeId(null);
  };

  // Delete selected nodes or edges
  const handleDeleteSelected = () => {
    let newNodes = nodes;
    let newEdges = edges;

    if (selectedNodeIds.length > 0) {
      newNodes = newNodes.filter((n) => !selectedNodeIds.includes(n.id));
      newEdges = newEdges.filter((e) => !selectedNodeIds.includes(e.from) && !selectedNodeIds.includes(e.to));
      setSelectedNodeIds([]);
    }
    if (selectedEdgeId) {
      newEdges = newEdges.filter((e) => e.id !== selectedEdgeId);
      setSelectedEdgeId(null);
    }

    const cleaned = cleanupTrivialTakeoffs(newNodes, newEdges);
    setNodes(cleaned.nodes);
    setEdges(cleaned.edges);
    pushHistory(cleaned.nodes, cleaned.edges);
  };

  // ==========================================
  // HELPER DETECTION FUNCTIONS
  // ==========================================

  // Detect series pair of blocks
  const findSeriesPair = (): [BlockNode, BlockNode] | null => {
    for (const edge of edges) {
      const source = nodes.find((n) => n.id === edge.from && n.type === "block");
      const target = nodes.find((n) => n.id === edge.to && n.type === "block");
      if (source && target) {
        const outFromSource = edges.filter((e) => e.from === source.id);
        const inToTarget = edges.filter((e) => e.to === target.id);
        if (outFromSource.length === 1 && inToTarget.length === 1) {
          return [source, target];
        }
      }
    }
    return null;
  };

  // Detect parallel pair of blocks
  const findParallelPair = (): [BlockNode, BlockNode] | null => {
    const blockNodes = nodes.filter((n) => n.type === "block");
    for (let i = 0; i < blockNodes.length; i++) {
      for (let j = i + 1; j < blockNodes.length; j++) {
        const b1 = blockNodes[i];
        const b2 = blockNodes[j];
        const in1 = edges.filter((e) => e.to === b1.id).map((e) => e.from);
        const in2 = edges.filter((e) => e.to === b2.id).map((e) => e.from);
        const out1 = edges.filter((e) => e.from === b1.id).map((e) => e.to);
        const out2 = edges.filter((e) => e.from === b2.id).map((e) => e.to);

        if (
          in1.length === 1 &&
          in2.length === 1 &&
          in1[0] === in2[0] &&
          out1.length === 1 &&
          out2.length === 1 &&
          out1[0] === out2[0]
        ) {
          const sumNode = nodes.find((n) => n.id === out1[0]);
          if (sumNode && sumNode.type === "sum") {
            return [b1, b2];
          }
        }
      }
    }
    return null;
  };

  // Detect complete feedback loop (Summer -> Forward Block -> Takeoff -> Feedback Path -> Summer)
  const findFeedbackLoop = (targetSummerId?: string): {
    summer: BlockNode;
    forwardBlock: BlockNode;
    takeoff: BlockNode;
    feedbackBlock: BlockNode;
    returnEdge: BlockEdge;
  } | null => {
    const candidateSummers = targetSummerId
      ? nodes.filter((n) => n.id === targetSummerId && n.type === "sum")
      : nodes.filter((n) => n.type === "sum");

    for (const sum of candidateSummers) {
      // 1. Find edge leaving summer to a forward block
      const forwardEdges = edges.filter((e) => e.from === sum.id);
      for (const forwardEdge of forwardEdges) {
        const fBlock = nodes.find((n) => n.id === forwardEdge.to && n.type === "block");
        if (!fBlock) continue;

        // Verify forward block has only 1 incoming edge (from summer)
        const inToFBlock = edges.filter((e) => e.to === fBlock.id);
        if (inToFBlock.length !== 1) continue;

        // 2. Find edge leaving forward block
        const outFromFBlock = edges.filter((e) => e.from === fBlock.id);
        if (outFromFBlock.length !== 1) continue;

        const outEdge = outFromFBlock[0];
        const tNode = nodes.find((n) => n.id === outEdge.to);
        if (!tNode) continue;

        // Target must be a takeoff point (or a branch node)
        if (tNode.type === "takeoff") {
          const outFromT = edges.filter((e) => e.from === tNode.id);

          // Check A: Direct Unity Feedback from takeoff to summer
          const unityEdge = outFromT.find((e) => e.to === sum.id);
          if (unityEdge) {
            return {
              summer: sum,
              forwardBlock: fBlock,
              takeoff: tNode,
              feedbackBlock: { id: "unity_h", type: "block", label: "1", latex: "1", x: 0, y: 0 },
              returnEdge: unityEdge,
            };
          }

          // Check B: Feedback with sensor/block H: takeoff -> H -> summer
          // Exhaustively check ALL outgoing branches from takeoff
          for (const edgeToH of outFromT) {
            const hBlock = nodes.find((n) => n.id === edgeToH.to && n.type === "block");
            if (!hBlock) continue;

            // Check if hBlock feeds back into the same summer
            const returnEdge = edges.find((e) => e.from === hBlock.id && e.to === sum.id);
            if (returnEdge) {
              return {
                summer: sum,
                forwardBlock: fBlock,
                takeoff: tNode,
                feedbackBlock: hBlock,
                returnEdge,
              };
            }
          }
        }
      }
    }
    return null;
  };

  // ==========================================
  // REDUCTION 1: CASCADE (SÉRIE) REDUCTION
  // ==========================================
  const handleReduceCascade = () => {
    let nodeA: BlockNode | undefined;
    let nodeB: BlockNode | undefined;

    if (selectedNodeIds.length === 2) {
      nodeA = nodes.find((n) => n.id === selectedNodeIds[0] && n.type === "block");
      nodeB = nodes.find((n) => n.id === selectedNodeIds[1] && n.type === "block");
    } else {
      const pair = findSeriesPair();
      if (pair) {
        nodeA = pair[0];
        nodeB = pair[1];
      }
    }

    if (!nodeA || !nodeB) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Redução em Cascata (Série) Não Aplicável",
        message:
          "Selecione exatamente 2 blocos de transferência conectados diretamente em série (a saída do primeiro deve entrar exclusivamente no segundo, sem nós ou ramificações intermediárias).",
        ruleTitle: "Regra Teórica da Associação em Cascata:",
        ruleExplanation:
          "Quando dois blocos estão conectados diretamente em série sem derivação intermediária, a função de transferência equivalente é obtida pelo produto analítico das funções de transferência individuais:",
        formula: "G_{eq}(s) = G_1(s) \\cdot G_2(s)",
        suggestion: "Dica: Clique sobre dois blocos conectados consecutivamente.",
      });
      return;
    }

    // Determine direction
    let directEdge = edges.find((e) => e.from === nodeA?.id && e.to === nodeB?.id);
    let first = nodeA;
    let second = nodeB;

    if (!directEdge) {
      directEdge = edges.find((e) => e.from === nodeB?.id && e.to === nodeA?.id);
      if (directEdge) {
        first = nodeB;
        second = nodeA;
      }
    }

    if (!directEdge) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Blocos Não Conectados em Série Direta",
        message: `Os blocos "${nodeA.label}" e "${nodeB.label}" não possuem uma conexão direta entre eles.`,
        ruleTitle: "Requisito de Conexão:",
        ruleExplanation: "O sinal de saída de um bloco deve ser exclusivamente a entrada direta do outro bloco.",
      });
      return;
    }

    // Check branching
    const outFromFirst = edges.filter((e) => e.from === first.id);
    const inToSecond = edges.filter((e) => e.to === second.id);

    if (outFromFirst.length > 1) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Existe Ramificação Intermediária",
        message: `O bloco "${first.label}" alimenta múltiplos destinos. Não é possível multiplicar diretamente sem antes resolver a ramificação.`,
        ruleTitle: "Condição de Isolamento:",
        ruleExplanation: "Não pode haver pontos de derivação ou somadores intermediários entre os blocos associados em série.",
      });
      return;
    }

    if (inToSecond.length > 1) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Múltiplas Entradas no Segundo Bloco",
        message: `O bloco "${second.label}" possui mais de uma conexão de entrada.`,
        ruleTitle: "Condição de Sinal Único:",
        ruleExplanation: "Apenas sinais em série estrita com entrada exclusiva podem ser multiplicados diretamente.",
      });
      return;
    }

    // Execute Cascade
    const eqLabel = `${first.label.replace(/\(s\)/g, "")}·${second.label.replace(/\(s\)/g, "")}(s)`;
    const eqLatex = `${first.latex.replace(/\\left|\\right/g, "")} \\cdot ${second.latex.replace(/\\left|\\right/g, "")}`;
    const eqId = `casc_${Date.now()}`;

    const newNode: BlockNode = {
      id: eqId,
      type: "block",
      label: eqLabel,
      latex: eqLatex,
      direction: first.direction || "ltr",
      x: Math.round((first.x + second.x) / 2),
      y: Math.round((first.y + second.y) / 2),
      description: `Equivalente Cascata de ${first.label} e ${second.label}`,
    };

    const newEdges = edges
      .filter((e) => e.id !== directEdge?.id)
      .map((e) => {
        if (e.to === first.id) return { ...e, to: eqId };
        if (e.from === second.id) return { ...e, from: eqId };
        return e;
      });

    const newNodes = [...nodes.filter((n) => n.id !== first.id && n.id !== second.id), newNode];
    const cleaned = cleanupTrivialTakeoffs(newNodes, newEdges);

    setNodes(cleaned.nodes);
    setEdges(cleaned.edges);
    setSelectedNodeIds([]);

    const log: ReductionLog = {
      id: `log_${Date.now()}`,
      stepNumber: reductionLogs.length + 1,
      type: "cascade",
      title: `Redução em Cascata: ${first.label} e ${second.label}`,
      formula: `G_{eq}(s) = ${eqLatex}`,
      explanation: `Como os blocos ${first.label} e ${second.label} estavam em série direta sem nós intermediários, a função de transferência equivalente é o produto de suas funções de transferência.`,
    };
    const nextLogs = [...reductionLogs, log];
    setReductionLogs(nextLogs);
    pushHistory(cleaned.nodes, cleaned.edges, nextLogs);
  };

  // ==========================================
  // REDUCTION 2: PARALLEL REDUCTION
  // ==========================================
  const handleReduceParallel = () => {
    let nodeA: BlockNode | undefined;
    let nodeB: BlockNode | undefined;

    if (selectedNodeIds.length === 2) {
      nodeA = nodes.find((n) => n.id === selectedNodeIds[0] && n.type === "block");
      nodeB = nodes.find((n) => n.id === selectedNodeIds[1] && n.type === "block");
    } else {
      const pair = findParallelPair();
      if (pair) {
        nodeA = pair[0];
        nodeB = pair[1];
      }
    }

    if (!nodeA || !nodeB) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Redução em Paralelo Não Aplicável",
        message:
          "Para reduzir em paralelo, selecione 2 blocos que partem da mesma fonte de sinal e convergem para o mesmo somador (Σ).",
        ruleTitle: "Regra Teórica da Associação em Paralelo:",
        ruleExplanation:
          "Dois blocos em ramos paralelos que compartilham a mesma entrada e convergem para um somador resultam na soma algébrica ponderada pelas polaridades de entrada:",
        formula: "G_{eq}(s) = G_1(s) \\pm G_2(s)",
        suggestion: "Dica: Verifique se ambos os blocos recebem o mesmo sinal e entram no mesmo somador.",
      });
      return;
    }

    const inEdgesA = edges.filter((e) => e.to === nodeA?.id);
    const inEdgesB = edges.filter((e) => e.to === nodeB?.id);
    const outEdgesA = edges.filter((e) => e.from === nodeA?.id);
    const outEdgesB = edges.filter((e) => e.from === nodeB?.id);

    const sourceA = inEdgesA[0]?.from;
    const sourceB = inEdgesB[0]?.from;
    const summerA = outEdgesA[0]?.to;
    const summerB = outEdgesB[0]?.to;

    if (sourceA !== sourceB || summerA !== summerB || !summerA) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Estrutura Paralela Não Sincronizada",
        message: `Os blocos "${nodeA.label}" e "${nodeB.label}" não compartilham a mesma entrada ou não convergem para o mesmo somador.`,
        ruleTitle: "Requisito de Paralelismo Puro:",
        ruleExplanation: "Ambos os ramos devem derivar rigorosamente do mesmo ponto de sinal e somar suas saídas no mesmo somador.",
      });
      return;
    }

    const signB = outEdgesB[0]?.sign || "+";
    const operator = signB === "-" ? "-" : "+";
    const eqLabel = `(${nodeA.label.replace(/\(s\)/g, "")} ${operator} ${nodeB.label.replace(/\(s\)/g, "")})(s)`;
    const eqLatex = `${nodeA.latex} ${operator} ${nodeB.latex}`;
    const eqId = `par_${Date.now()}`;

    const newNode: BlockNode = {
      id: eqId,
      type: "block",
      label: eqLabel,
      latex: eqLatex,
      x: Math.round((nodeA.x + nodeB.x) / 2),
      y: Math.round((nodeA.y + nodeB.y) / 2),
      description: `Equivalente Paralelo de ${nodeA.label} e ${nodeB.label}`,
    };

    const summerOutEdges = edges.filter((e) => e.from === summerA);
    const otherInToSummer = edges.filter(
      (e) => e.to === summerA && e.from !== nodeA?.id && e.from !== nodeB?.id
    );

    // Check if sourceA is a takeoff point and only branched to nodeA and nodeB
    const sourceNode = nodes.find((n) => n.id === sourceA);
    const sourceOutEdges = edges.filter((e) => e.from === sourceA);
    const otherSourceOutEdges = sourceOutEdges.filter((e) => e.to !== nodeA?.id && e.to !== nodeB?.id);
    const sourceInEdges = edges.filter((e) => e.to === sourceA);
    const shouldAbsorbTakeoff = sourceNode?.type === "takeoff" && otherSourceOutEdges.length === 0;

    const nodesToRemove = [nodeA.id, nodeB.id];
    if (otherInToSummer.length === 0) {
      nodesToRemove.push(summerA);
    }
    if (shouldAbsorbTakeoff) {
      nodesToRemove.push(sourceA);
    }

    let finalNodes = [...nodes.filter((n) => !nodesToRemove.includes(n.id)), newNode];

    // Build incoming edge to newNode
    let inEdgeToEq: BlockEdge;
    if (shouldAbsorbTakeoff && sourceInEdges.length > 0) {
      const feedEdge = sourceInEdges[0];
      inEdgeToEq = {
        id: `e_in_${eqId}`,
        from: feedEdge.from,
        to: eqId,
        fromPort: feedEdge.fromPort || "right",
        toPort: "left",
        sign: feedEdge.sign,
      };
    } else {
      inEdgeToEq = {
        id: `e_in_${eqId}`,
        from: sourceA,
        to: eqId,
        fromPort: inEdgesA[0]?.fromPort || "right",
        toPort: "left",
      };
    }

    // Clean edges connected to removed nodes
    let finalEdges = edges.filter(
      (e) =>
        !nodesToRemove.includes(e.from) &&
        !nodesToRemove.includes(e.to) &&
        (shouldAbsorbTakeoff ? e.id !== sourceInEdges[0]?.id : true)
    );

    finalEdges.push(inEdgeToEq);

    if (otherInToSummer.length === 0) {
      summerOutEdges.forEach((e, idx) => {
        finalEdges.push({
          ...e,
          id: `e_out_${eqId}_${idx}`,
          from: eqId,
          fromPort: "right",
        });
      });
    } else {
      finalEdges.push({
        id: `e_out_${eqId}`,
        from: eqId,
        to: summerA,
        sign: "+",
        fromPort: "right",
        toPort: "top",
      });
    }

    // General pass to clean up any remaining passthrough takeoff points
    const cleaned = cleanupTrivialTakeoffs(finalNodes, finalEdges);
    setNodes(cleaned.nodes);
    setEdges(cleaned.edges);
    setSelectedNodeIds([]);

    const log: ReductionLog = {
      id: `log_${Date.now()}`,
      stepNumber: reductionLogs.length + 1,
      type: "parallel",
      title: `Redução em Paralelo: ${nodeA.label} e ${nodeB.label}`,
      formula: `G_{eq}(s) = ${eqLatex}`,
      explanation: `Os blocos ${nodeA.label} e ${nodeB.label} compartilhavam o mesmo sinal de origem e convergiam para o somador Σ. A função equivalente é a soma algébrica das funções, eliminando a ramificação redundante.`,
    };
    const nextLogs = [...reductionLogs, log];
    setReductionLogs(nextLogs);
    pushHistory(cleaned.nodes, cleaned.edges, nextLogs);
  };

  // ==========================================
  // REDUCTION 3: FEEDBACK LOOP REDUCTION
  // ==========================================
  const handleReduceFeedback = () => {
    let targetSummerId: string | undefined;
    const selectedSummer = nodes.find((n) => selectedNodeIds.includes(n.id) && n.type === "sum");
    if (selectedSummer) {
      targetSummerId = selectedSummer.id;
    }

    const fbLoop = findFeedbackLoop(targetSummerId);

    if (!fbLoop) {
      setAlertModal({
        open: true,
        type: "warning",
        title: "Malha de Realimentação Não Encontrada",
        message:
          "Não foi encontrada uma malha fechada canônica composta por: Somador (Σ) → Ramo Direto G(s) → Ponto de Ramificação → Ramo de Retorno H(s) → Somador (Σ).",
        ruleTitle: "Fórmula Fundamental de Malha Fechada:",
        ruleExplanation:
          "Para um sistema com caminho direto G(s) e elemento sensor de retorno H(s), a função equivalente de malha fechada é calculada por:",
        formula: "G_{mf}(s) = \\frac{G(s)}{1 \\pm G(s)H(s)}",
        suggestion: "Dica: Se houver blocos em cascata dentro da malha direta, reduza-os primeiro em série!",
      });
      return;
    }

    const { summer, forwardBlock, takeoff, feedbackBlock, returnEdge } = fbLoop;

    const fbSign = returnEdge.sign || "-";
    const denomSign = fbSign === "-" ? "+" : "-";

    const eqLabel = `G_{mf}(${forwardBlock.label.replace(/\(s\)/g, "")})`;
    const hStr = feedbackBlock.label === "1" ? "" : ` \\cdot ${feedbackBlock.latex}`;
    const eqLatex = `\\frac{${forwardBlock.latex}}{1 ${denomSign} ${forwardBlock.latex}${hStr}}`;
    const eqId = `fb_${Date.now()}`;

    const newNode: BlockNode = {
      id: eqId,
      type: "block",
      label: eqLabel,
      latex: eqLatex,
      direction: "ltr",
      x: Math.round((summer.x + forwardBlock.x) / 2),
      y: forwardBlock.y,
      description: `Malha Fechada [G=${forwardBlock.label}, H=${feedbackBlock.label}]`,
    };

    const externalInToSummer = edges.filter((e) => e.to === summer.id && e.id !== returnEdge.id);
    const feedbackPathEdgeId =
      feedbackBlock.id === "unity_h"
        ? returnEdge.id
        : edges.find((e) => e.from === takeoff.id && e.to === feedbackBlock.id)?.id;

    const forwardOutFromTakeoff = edges.filter(
      (e) => e.from === takeoff.id && e.id !== feedbackPathEdgeId
    );

    const nodesToRemove = [summer.id, forwardBlock.id];
    if (feedbackBlock.id !== "unity_h") nodesToRemove.push(feedbackBlock.id);

    const shouldRemoveTakeoff = forwardOutFromTakeoff.length <= 1;
    if (shouldRemoveTakeoff) {
      nodesToRemove.push(takeoff.id);
    }

    let newEdges = edges.filter((e) => !nodesToRemove.includes(e.from) && !nodesToRemove.includes(e.to));

    externalInToSummer.forEach((e, idx) => {
      newEdges.push({
        id: `e_in_fb_${Date.now()}_${idx}`,
        from: e.from,
        to: eqId,
        fromPort: e.fromPort || "right",
        toPort: "left",
        sign: e.sign || "+",
      });
    });

    if (!shouldRemoveTakeoff) {
      newEdges.push({
        id: `e_out_fb_${Date.now()}`,
        from: eqId,
        to: takeoff.id,
        fromPort: "right",
        toPort: "left",
      });
    } else {
      forwardOutFromTakeoff.forEach((e, idx) => {
        newEdges.push({
          id: `e_out_fb_${Date.now()}_${idx}`,
          from: eqId,
          to: e.to,
          fromPort: "right",
          toPort: e.toPort || "left",
          sign: e.sign,
        });
      });
    }

    const newNodes = [...nodes.filter((n) => !nodesToRemove.includes(n.id)), newNode];
    const cleaned = cleanupTrivialTakeoffs(newNodes, newEdges);

    setNodes(cleaned.nodes);
    setEdges(cleaned.edges);
    setSelectedNodeIds([]);

    const log: ReductionLog = {
      id: `log_${Date.now()}`,
      stepNumber: reductionLogs.length + 1,
      type: "feedback",
      title: `Redução de Malha Fechada (${fbSign === "-" ? "Realimentação Negativa" : "Realimentação Positiva"})`,
      formula: `G_{mf}(s) = ${eqLatex}`,
      explanation: `A malha fechada entre o somador ${summer.label}, ramo direto ${forwardBlock.label} e sensor de retorno ${feedbackBlock.label} foi reduzida com sinal "${fbSign}". O denominador resultante é (1 ${denomSign} GH).`,
    };
    const nextLogs = [...reductionLogs, log];
    setReductionLogs(nextLogs);
    pushHistory(cleaned.nodes, cleaned.edges, nextLogs);
  };

  // ==========================================
  // AUTO REDUCTION (PASSO A PASSO INTELIGENTE)
  // ==========================================
  const handleAutoStep = () => {
    // 1. Try Cascade first
    const seriesPair = findSeriesPair();
    if (seriesPair) {
      setSelectedNodeIds([seriesPair[0].id, seriesPair[1].id]);
      handleReduceCascade();
      return;
    }

    // 2. Try Parallel second
    const parallelPair = findParallelPair();
    if (parallelPair) {
      setSelectedNodeIds([parallelPair[0].id, parallelPair[1].id]);
      handleReduceParallel();
      return;
    }

    // 3. Try Feedback third
    const fbLoop = findFeedbackLoop();
    if (fbLoop) {
      setSelectedNodeIds([fbLoop.summer.id, fbLoop.forwardBlock.id]);
      handleReduceFeedback();
      return;
    }

    // If none found: check if fully reduced
    const blocks = nodes.filter((n) => n.type === "block");
    const inputs = nodes.filter((n) => n.type === "input");
    const outputs = nodes.filter((n) => n.type === "output");

    if (blocks.length === 1 && inputs.length <= 1 && outputs.length <= 1 && nodes.length <= 3) {
      setAlertModal({
        open: true,
        type: "success",
        title: "Diagrama Totalmente Reduzido!",
        message: `O diagrama de blocos atingiu sua forma irredutível final: a Função de Transferência Global de Malha Fechada equivalente é representada pelo bloco "${blocks[0].label}".`,
        ruleTitle: "Função de Transferência Global Equivalente:",
        ruleExplanation: "A relação analítica entre a saída Y(s) e o sinal de entrada R(s) foi completamente unificada no bloco resultante:",
        formula: `G_{total}(s) = ${blocks[0].latex}`,
        suggestion: "Parabéns! Todas as etapas de álgebra de blocos foram concluídas com sucesso analítico.",
      });
      return;
    }

    setAlertModal({
      open: true,
      type: "info",
      title: "Nenhuma Redução Automática Imediata Viável",
      message:
        "Não foram encontrados blocos diretamente em série, ramos paralelos puros ou malhas de realimentação fechadas simples nesta etapa.",
      ruleTitle: "Orientação de Álgebra de Blocos:",
      ruleExplanation:
        "Verifique se é necessário deslocar manualmente pontos de ramificação ou somadores para isolar novas associações em cascata.",
      suggestion: "Dica: Você pode selecionar blocos manualmente e clicar na operação desejada no painel esquerdo.",
    });
  };

  // Active elements
  const activeEdge = edges.find((e) => e.id === selectedEdgeId);
  const activeSingleNode = selectedNodeIds.length === 1 ? nodes.find((n) => n.id === selectedNodeIds[0]) : null;

  return (
    <div className="space-y-6" id="block-diagram-workbench">
      {/* Top Header & Interactive Presets Selector */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" /> Lousa Dinâmica de Álgebra de Blocos
          </div>
          <h3 className="text-xl font-bold text-slate-800 tracking-tight mt-1">
            Laboratório Interativo de Redução de Diagrama de Blocos
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed mt-0.5">
            Construa ou selecione diagramas industriais complexos, configure portas de entrada/saída livres para sinais diretos e de realimentação, ajuste polaridade de somadores (+ / -) e execute reduções analíticas passo a passo!
          </p>
        </div>

        {/* 3 Interactive Preset Examples Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          {(["cascade", "parallel", "feedback"] as const).map((key) => {
            const ex = PRESET_EXAMPLES[key];
            const isSelected = activeExample === key;
            return (
              <button
                key={key}
                onClick={() => handleLoadExample(key)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "bg-emerald-50/80 border-emerald-300 ring-2 ring-emerald-500/20 shadow-xs"
                    : "bg-slate-50/60 border-slate-200 hover:bg-slate-100/80 hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold ${isSelected ? "text-emerald-900" : "text-slate-800"}`}>
                    {ex.name}
                  </span>
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{ex.subtitle}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Canvas & Toolbox Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left / Top Interactive Toolbox & Actions */}
        <div className="lg:col-span-3 space-y-4">
          {/* Reduction Operations Panel */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 space-y-3">
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-emerald-600" /> Operações de Redução
            </h4>

            <div className="space-y-2">
              <button
                onClick={handleReduceCascade}
                className="w-full flex items-center justify-between p-2.5 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-800 transition-all group"
              >
                <div className="flex items-center gap-2">
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
                  <span>Reduzir em Cascata</span>
                </div>
                <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border text-slate-500 group-hover:border-emerald-200 group-hover:text-emerald-700">
                  G1 · G2
                </span>
              </button>

              <button
                onClick={handleReduceParallel}
                className="w-full flex items-center justify-between p-2.5 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-800 transition-all group"
              >
                <div className="flex items-center gap-2">
                  <GitMerge className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
                  <span>Reduzir em Paralelo</span>
                </div>
                <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border text-slate-500 group-hover:border-emerald-200 group-hover:text-emerald-700">
                  G1 ± G2
                </span>
              </button>

              <button
                onClick={handleReduceFeedback}
                className="w-full flex items-center justify-between p-2.5 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 hover:text-emerald-800 transition-all group"
              >
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
                  <span>Reduzir Malha Fechada</span>
                </div>
                <span className="font-mono text-[10px] bg-white px-2 py-0.5 rounded border text-slate-500 group-hover:border-emerald-200 group-hover:text-emerald-700">
                  G / (1 ± GH)
                </span>
              </button>
            </div>

            {selectedNodeIds.length > 0 && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 space-y-1.5">
                <div className="flex justify-between items-center">
                  <span>
                    <strong>{selectedNodeIds.length}</strong> nó(s) selecionado(s)
                  </span>
                  <button
                    onClick={() => setSelectedNodeIds([])}
                    className="text-emerald-700 hover:underline text-[10px]"
                  >
                    Desmarcar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Node Inspector Panel (when a single node is selected) */}
          {activeSingleNode && (
            <div className="bg-emerald-50 rounded-2xl p-5 shadow-sm border border-emerald-200 space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-emerald-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Edit3 className="w-3.5 h-3.5" /> Elemento Selecionado
                </h4>
                <button
                  onClick={() => setSelectedNodeIds([])}
                  className="text-emerald-700 hover:text-emerald-900 text-[11px]"
                >
                  Fechar
                </button>
              </div>

              {/* Editable Name / Label */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-emerald-800">Rótulo / Nome:</label>
                <input
                  type="text"
                  value={activeSingleNode.label}
                  onChange={(e) => handleUpdateNodeProperty(activeSingleNode.id, "label", e.target.value)}
                  className="w-full px-2 py-1 bg-white border border-emerald-300 rounded-lg text-xs font-mono text-slate-800 focus:outline-emerald-600"
                />
              </div>

              {/* Editable LaTeX */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-emerald-800">Fórmula LaTeX:</label>
                <input
                  type="text"
                  value={activeSingleNode.latex}
                  onChange={(e) => handleUpdateNodeProperty(activeSingleNode.id, "latex", e.target.value)}
                  className="w-full px-2 py-1 bg-white border border-emerald-300 rounded-lg text-xs font-mono text-slate-800 focus:outline-emerald-600"
                />
              </div>

              {/* Toggle Signal Role (Input vs Output) */}
              {(activeSingleNode.type === "input" || activeSingleNode.type === "output") && (
                <div className="space-y-1.5 p-2.5 bg-white/80 rounded-xl border border-emerald-300 shadow-2xs">
                  <label className="text-[10px] font-bold uppercase text-emerald-800 block">
                    Função do Sinal:
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => handleToggleSignalRole(activeSingleNode.id, "input")}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                        activeSingleNode.type === "input"
                          ? "bg-emerald-600 text-white shadow-2xs font-bold ring-1 ring-emerald-500"
                          : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      Entrada R(s)
                    </button>
                    <button
                      onClick={() => handleToggleSignalRole(activeSingleNode.id, "output")}
                      className={`py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                        activeSingleNode.type === "output"
                          ? "bg-emerald-600 text-white shadow-2xs font-bold ring-1 ring-emerald-500"
                          : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      Saída Y(s)
                    </button>
                  </div>
                </div>
              )}

              {/* Toggle Direction for Transfer Function Blocks */}
              {activeSingleNode.type === "block" && (
                <button
                  onClick={() => handleToggleNodeDirection(activeSingleNode.id)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 px-2 bg-emerald-600 text-white rounded-lg text-[11px] font-bold hover:bg-emerald-700 transition-colors shadow-2xs"
                  title="Alternar sentido do sinal (Direto vs Retroalimentação)"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>
                    Sentido: {activeSingleNode.direction === "rtl" ? "Dir → Esq (Feedback)" : "Esq → Dir (Direto)"}
                  </span>
                </button>
              )}

              <button
                onClick={handleDeleteSelected}
                className="w-full py-1 bg-rose-100 text-rose-800 hover:bg-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <Trash2 className="w-3 h-3" /> Excluir Este Elemento
              </button>
            </div>
          )}

          {/* Connection Inspector Panel (when an edge is selected) */}
          {activeEdge && (
            <div className="bg-amber-50 rounded-2xl p-5 shadow-sm border border-amber-200 space-y-3">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-amber-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5" /> Conexão Selecionada
                </h4>
                <button
                  onClick={() => setSelectedEdgeId(null)}
                  className="text-amber-700 hover:text-amber-900 text-[11px]"
                >
                  Fechar
                </button>
              </div>

              {/* Edge Sign Toggle */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-amber-800">Sinal no Somador:</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleToggleEdgeSign(activeEdge.id)}
                    className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      activeEdge.sign === "+"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Positivo (+)
                  </button>
                  <button
                    onClick={() => handleToggleEdgeSign(activeEdge.id)}
                    className={`flex-1 py-1 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all ${
                      activeEdge.sign === "-"
                        ? "bg-rose-600 text-white shadow-2xs"
                        : "bg-white border border-amber-300 text-amber-900 hover:bg-amber-100"
                    }`}
                  >
                    <MinusCircle className="w-3.5 h-3.5" /> Negativo (-)
                  </button>
                </div>
              </div>

              {/* Source Port */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-amber-800">Porta de Saída (Origem):</label>
                <div className="grid grid-cols-4 gap-1">
                  {(["left", "right", "top", "bottom"] as PortType[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => handleUpdateEdgePort(activeEdge.id, "fromPort", p)}
                      className={`py-0.5 text-[10px] rounded font-semibold capitalize border ${
                        (activeEdge.fromPort || "right") === p
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-amber-900 border-amber-200 hover:bg-amber-100"
                      }`}
                    >
                      {p === "left" ? "Esq" : p === "right" ? "Dir" : p === "top" ? "Cima" : "Baixo"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Port */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-amber-800">Porta de Entrada (Destino):</label>
                <div className="grid grid-cols-4 gap-1">
                  {(["left", "right", "top", "bottom"] as PortType[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => handleUpdateEdgePort(activeEdge.id, "toPort", p)}
                      className={`py-0.5 text-[10px] rounded font-semibold capitalize border ${
                        (activeEdge.toPort || "left") === p
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-amber-900 border-amber-200 hover:bg-amber-100"
                      }`}
                    >
                      {p === "left" ? "Esq" : p === "right" ? "Dir" : p === "top" ? "Cima" : "Baixo"}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleDeleteSelected}
                className="w-full py-1 bg-rose-100 text-rose-800 hover:bg-rose-200 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <Trash2 className="w-3 h-3" /> Excluir Conexão
              </button>
            </div>
          )}

          {/* Canvas Component Creation Tools */}
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 space-y-4">
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-indigo-600" /> Adicionar à Lousa
            </h4>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleAddElement("block")}
                className="p-2 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:text-emerald-800 text-center transition-all active:scale-95"
              >
                + Bloco G(s)
              </button>
              <button
                onClick={() => handleAddElement("sum")}
                className="p-2 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:text-emerald-800 text-center transition-all active:scale-95"
              >
                + Somador (Σ)
              </button>
              <button
                onClick={() => handleAddElement("takeoff")}
                className="p-2 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:text-emerald-800 text-center transition-all active:scale-95"
              >
                + Ramificação (•)
              </button>
              <button
                onClick={handleAddSignal}
                className="p-2 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border border-slate-200 rounded-xl text-[11px] font-semibold text-slate-700 hover:text-emerald-800 text-center transition-all active:scale-95"
                title="Adicionar nó de sinal (Função de Entrada ou Saída configurável no painel)"
              >
                + Sinal (E/S)
              </button>
            </div>

            {/* Mode selector */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setMode("select");
                    setConnectSource(null);
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    mode === "select"
                      ? "bg-slate-800 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <Move className="w-3.5 h-3.5" /> Selecionar
                </button>
                <button
                  onClick={() => {
                    setMode("connect");
                    setSelectedNodeIds([]);
                  }}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    mode === "connect"
                      ? "bg-indigo-600 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  <LinkIcon className="w-3.5 h-3.5" /> Conectar
                </button>
              </div>

              {mode === "connect" && (
                <p className="text-[10px] text-indigo-700 bg-indigo-50 p-2 rounded-lg leading-relaxed">
                  {connectSource
                    ? "Clique no bloco ou porta de DESTINO para ligar a linha de fluxo."
                    : "Clique no bloco ou porta de ORIGEM do sinal."}
                </p>
              )}
            </div>

            {/* Delete / Clear */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={handleDeleteSelected}
                disabled={selectedNodeIds.length === 0 && !selectedEdgeId}
                className="flex-1 py-1.5 px-2 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 disabled:hover:bg-rose-50 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
              >
                <Trash2 className="w-3 h-3" /> Excluir
              </button>
              <button
                onClick={handleClearAll}
                className="py-1.5 px-3 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-lg text-[11px] font-semibold transition-colors"
              >
                Limpar Lousa
              </button>
            </div>
          </div>
        </div>

        {/* Right / Interactive SVG Whiteboard Canvas */}
        <div className="lg:col-span-9 space-y-4">
          <div className="bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-800 relative overflow-hidden space-y-3">
            {/* Whiteboard Top Control Bar - PROMINENTLY LOCATED RIGHT AT THE WHITEBOARD */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950/90 border border-slate-800 px-4 py-2.5 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="font-bold text-slate-200 text-xs">Lousa de Blocos</span>
                  <span className="text-[11px] font-mono text-slate-400 bg-slate-900 px-2 py-0.5 rounded-md border border-slate-800">
                    {nodes.length} nós • {edges.length} conexões
                  </span>
                </div>

                {/* Quick Mode Toggle right on the canvas */}
                <div className="flex bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                  <button
                    onClick={() => {
                      setMode("select");
                      setConnectSource(null);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      mode === "select"
                        ? "bg-slate-800 text-emerald-400 shadow-2xs"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Move className="w-3 h-3" /> Mover
                  </button>
                  <button
                    onClick={() => {
                      setMode("connect");
                      setSelectedNodeIds([]);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      mode === "connect"
                        ? "bg-indigo-600 text-white shadow-2xs"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <LinkIcon className="w-3 h-3" /> Conectar
                  </button>
                </div>

                {/* Undo / Redo History Controls */}
                <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                  <button
                    onClick={handleUndo}
                    disabled={historyIndex <= 0}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500 transition-all"
                    title="Desfazer última ação (Ctrl+Z)"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>Desfazer</span>
                  </button>
                  <button
                    onClick={handleRedo}
                    disabled={historyIndex >= history.length - 1}
                    className="flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-slate-500 transition-all"
                    title="Refazer ação (Ctrl+Y ou Ctrl+Shift+Z)"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                    <span>Refazer</span>
                  </button>
                </div>
              </div>

              {/* EASILY ACCESSIBLE AUTO REDUCE BUTTON BESIDE CANVAS */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAutoStep}
                  className="px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-emerald-500/20 active:scale-95 transition-all flex items-center gap-2 ring-1 ring-emerald-400/40"
                  title="Executar próxima redução analítica viável automaticamente"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Auto Redução (Passo a Passo)</span>
                </button>
                <button
                  onClick={handleResetCurrent}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
                  title="Restaurar o exemplo selecionado"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Resetar
                </button>
              </div>
            </div>

            {/* Interactive SVG Area */}
            <div className="w-full bg-slate-950/80 rounded-xl border border-slate-800 overflow-x-auto min-h-[460px] relative">
              <svg
                ref={canvasRef}
                viewBox="0 0 1100 480"
                className="w-full min-w-[900px] h-[460px] select-none cursor-default"
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onClick={() => {
                  setSelectedNodeIds([]);
                  setSelectedEdgeId(null);
                }}
              >
                {/* SVG Marker for Arrowheads */}
                <defs>
                  <marker
                    id="arrow"
                    viewBox="0 0 10 10"
                    refX="6"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#38bdf8" />
                  </marker>
                  <marker
                    id="arrow-selected"
                    viewBox="0 0 10 10"
                    refX="6"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981" />
                  </marker>
                  {/* Subtle Canvas Dot Grid */}
                  <pattern id="canvas-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="1" fill="#334155" opacity="0.4" />
                  </pattern>
                </defs>

                {/* Grid Background */}
                <rect width="1100" height="480" fill="url(#canvas-grid)" />

                {/* EDGES (Signal flow lines) */}
                {edges.map((edge) => {
                  const fromNode = nodes.find((n) => n.id === edge.from);
                  const toNode = nodes.find((n) => n.id === edge.to);
                  if (!fromNode || !toNode) return null;

                  const pathD = getEdgePath(fromNode, toNode, edge);
                  const isSelected = selectedEdgeId === edge.id;
                  const effectiveToPort =
                    edge.toPort || (toNode.type === "sum" ? (edge.sign === "-" ? "bottom" : "left") : "left");
                  const signCoord = toNode.type === "sum" ? getSignCoordinates(toNode, effectiveToPort) : null;

                  return (
                    <g
                      key={edge.id}
                      className="cursor-pointer group"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                      }}
                    >
                      {/* Invisible wider stroke for easy clicking */}
                      <path d={pathD} fill="none" stroke="transparent" strokeWidth="18" />
                      {/* Visible line */}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={isSelected ? "#10b981" : "#38bdf8"}
                        strokeWidth={isSelected ? "2.6" : "1.8"}
                        markerEnd={isSelected ? "url(#arrow-selected)" : "url(#arrow)"}
                        className="transition-colors"
                      />

                      {/* Clickable Edge Sign (+ or -) badge for summing junctions */}
                      {signCoord && edge.sign && (
                        <g
                          onClick={(e) => handleToggleEdgeSign(edge.id, e)}
                          className="cursor-pointer"
                          title="Clique para alternar o sinal (+ / -)"
                        >
                          <circle
                            cx={signCoord.x}
                            cy={signCoord.y}
                            r="8"
                            fill={edge.sign === "-" ? "#ef4444" : "#10b981"}
                            stroke="#0f172a"
                            strokeWidth="1.5"
                          />
                          <text
                            x={signCoord.x}
                            y={signCoord.y + 4}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="11"
                            fontWeight="bold"
                            fontFamily="monospace"
                          >
                            {edge.sign}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* NODES */}
                {nodes.map((node) => {
                  const isSelected = selectedNodeIds.includes(node.id);
                  const isConnectSource = connectSource?.nodeId === node.id;
                  const showPorts = mode === "connect" || isSelected;

                  // 1. BLOCK NODE
                  if (node.type === "block") {
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onMouseDown={(e) => handleMouseDown(node.id, e)}
                        onClick={(e) => handleNodeClick(node.id, e)}
                        className="cursor-move group"
                      >
                        <rect
                          width="95"
                          height="48"
                          rx="8"
                          fill={isSelected ? "#064e3b" : "#1e293b"}
                          stroke={isConnectSource ? "#818cf8" : isSelected ? "#34d399" : "#475569"}
                          strokeWidth={isSelected || isConnectSource ? "2.5" : "1.5"}
                          className="transition-all shadow-lg"
                        />
                        {/* Orientation arrow marker */}
                        {node.direction === "rtl" && (
                          <text
                            x="10"
                            y="14"
                            fill="#a7f3d0"
                            fontSize="9"
                            fontFamily="sans-serif"
                            opacity="0.8"
                          >
                            ←
                          </text>
                        )}
                        <text
                          x="47.5"
                          y="29"
                          textAnchor="middle"
                          fill={isSelected ? "#ecfdf5" : "#f1f5f9"}
                          fontSize="12"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {node.label}
                        </text>

                        {/* Interactive port anchors */}
                        {showPorts && (
                          <>
                            {(["left", "right", "top", "bottom"] as PortType[]).map((p) => {
                              const pos = getNodePortPos(node, p);
                              const localX = pos.x - node.x;
                              const localY = pos.y - node.y;
                              return (
                                <circle
                                  key={p}
                                  cx={localX}
                                  cy={localY}
                                  r="5"
                                  fill="#38bdf8"
                                  stroke="#ffffff"
                                  strokeWidth="1.5"
                                  className="cursor-crosshair hover:scale-150 transition-transform"
                                  onClick={(e) => handlePortClick(node.id, p, e)}
                                />
                              );
                            })}
                          </>
                        )}
                      </g>
                    );
                  }

                  // 2. SUMMING JUNCTION (Σ)
                  if (node.type === "sum") {
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onMouseDown={(e) => handleMouseDown(node.id, e)}
                        onClick={(e) => handleNodeClick(node.id, e)}
                        className="cursor-move group"
                      >
                        <circle
                          cx="16"
                          cy="16"
                          r="16"
                          fill={isSelected ? "#064e3b" : "#0f172a"}
                          stroke={isConnectSource ? "#818cf8" : isSelected ? "#34d399" : "#64748b"}
                          strokeWidth={isSelected || isConnectSource ? "2.5" : "1.5"}
                        />
                        <text
                          x="16"
                          y="21"
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize="14"
                          fontWeight="bold"
                          fontFamily="serif"
                        >
                          Σ
                        </text>

                        {/* Interactive port anchors */}
                        {showPorts && (
                          <>
                            {(["left", "right", "top", "bottom"] as PortType[]).map((p) => {
                              const pos = getNodePortPos(node, p);
                              const localX = pos.x - node.x;
                              const localY = pos.y - node.y;
                              return (
                                <circle
                                  key={p}
                                  cx={localX}
                                  cy={localY}
                                  r="5"
                                  fill="#38bdf8"
                                  stroke="#ffffff"
                                  strokeWidth="1.5"
                                  className="cursor-crosshair hover:scale-150 transition-transform"
                                  onClick={(e) => handlePortClick(node.id, p, e)}
                                />
                              );
                            })}
                          </>
                        )}
                      </g>
                    );
                  }

                  // 3. TAKEOFF POINT (•)
                  if (node.type === "takeoff") {
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onMouseDown={(e) => handleMouseDown(node.id, e)}
                        onClick={(e) => handleNodeClick(node.id, e)}
                        className="cursor-move group"
                      >
                        <circle
                          cx="16"
                          cy="16"
                          r="6"
                          fill={isSelected ? "#34d399" : "#38bdf8"}
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                        <circle cx="16" cy="16" r="14" fill="transparent" />

                        {/* Interactive port anchors */}
                        {showPorts && (
                          <>
                            {(["left", "right", "top", "bottom"] as PortType[]).map((p) => {
                              const pos = getNodePortPos(node, p);
                              const localX = pos.x - node.x;
                              const localY = pos.y - node.y;
                              return (
                                <circle
                                  key={p}
                                  cx={localX}
                                  cy={localY}
                                  r="4"
                                  fill="#a7f3d0"
                                  stroke="#ffffff"
                                  strokeWidth="1"
                                  className="cursor-crosshair hover:scale-150 transition-transform"
                                  onClick={(e) => handlePortClick(node.id, p, e)}
                                />
                              );
                            })}
                          </>
                        )}
                      </g>
                    );
                  }

                  // 4. INPUT NODE
                  if (node.type === "input") {
                    return (
                      <g
                        key={node.id}
                        transform={`translate(${node.x}, ${node.y})`}
                        onMouseDown={(e) => handleMouseDown(node.id, e)}
                        onClick={(e) => handleNodeClick(node.id, e)}
                        className="cursor-move group"
                      >
                        <rect
                          width="55"
                          height="36"
                          rx="18"
                          fill={isSelected ? "#064e3b" : "#1e1b4b"}
                          stroke={isSelected ? "#34d399" : "#6366f1"}
                          strokeWidth="1.5"
                        />
                        <text
                          x="27.5"
                          y="22"
                          textAnchor="middle"
                          fill="#e0e7ff"
                          fontSize="11"
                          fontWeight="bold"
                          fontFamily="monospace"
                        >
                          {node.label}
                        </text>

                        {showPorts && (
                          <circle
                            cx="55"
                            cy="18"
                            r="5"
                            fill="#38bdf8"
                            stroke="#ffffff"
                            strokeWidth="1.5"
                            className="cursor-crosshair hover:scale-150 transition-transform"
                            onClick={(e) => handlePortClick(node.id, "right", e)}
                          />
                        )}
                      </g>
                    );
                  }

                  // 5. OUTPUT NODE
                  return (
                    <g
                      key={node.id}
                      transform={`translate(${node.x}, ${node.y})`}
                      onMouseDown={(e) => handleMouseDown(node.id, e)}
                      onClick={(e) => handleNodeClick(node.id, e)}
                      className="cursor-move group"
                    >
                      <rect
                        width="55"
                        height="36"
                        rx="18"
                        fill={isSelected ? "#064e3b" : "#064e3b"}
                        stroke={isSelected ? "#34d399" : "#10b981"}
                        strokeWidth="1.5"
                      />
                      <text
                        x="27.5"
                        y="22"
                        textAnchor="middle"
                        fill="#d1fae5"
                        fontSize="11"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {node.label}
                      </text>

                      {showPorts && (
                        <circle
                          cx="0"
                          cy="18"
                          r="5"
                          fill="#38bdf8"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                          className="cursor-crosshair hover:scale-150 transition-transform"
                          onClick={(e) => handlePortClick(node.id, "left", e)}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Reduction History Log (Dedução Passo a Passo) */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex justify-between items-center">
              <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-600" /> Registro de Reduções Analíticas Realizadas
              </h4>
              <span className="text-xs text-slate-500">{reductionLogs.length} etapas registradas</span>
            </div>

            {reductionLogs.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                Nenhuma redução realizada ainda. Selecione blocos na lousa e clique nos botões de redução ou use o botão <strong>Auto Redução (Passo a Passo)</strong> ao lado da lousa!
              </div>
            ) : (
              <div className="space-y-3">
                {reductionLogs.map((log) => (
                  <div key={log.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">
                        Etapa {log.stepNumber}: {log.title}
                      </span>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-full">
                        {log.type}
                      </span>
                    </div>
                    <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs text-emerald-950 overflow-x-auto">
                      <MathText math={log.formula} block />
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{log.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Alert / Explanation Modal with strict separation of text and LaTeX */}
      {alertModal.open && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2">
                <AlertCircle
                  className={`w-5 h-5 ${
                    alertModal.type === "success"
                      ? "text-emerald-600"
                      : alertModal.type === "info"
                      ? "text-sky-600"
                      : "text-amber-600"
                  }`}
                />
                <h4 className="font-bold text-base text-slate-900">{alertModal.title}</h4>
              </div>
              <button
                onClick={() => setAlertModal((prev) => ({ ...prev, open: false }))}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Plain text explanation with clean typography */}
            <p className="text-xs text-slate-600 leading-relaxed">{alertModal.message}</p>

            {/* Theoretical rule or guidance container */}
            {(alertModal.ruleTitle || alertModal.ruleExplanation || alertModal.formula) && (
              <div className="p-3.5 bg-amber-50/80 rounded-xl border border-amber-200 space-y-2">
                {alertModal.ruleTitle && (
                  <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                    {alertModal.ruleTitle}
                  </span>
                )}
                {alertModal.ruleExplanation && (
                  <p className="text-xs text-amber-950 font-normal leading-relaxed">
                    {alertModal.ruleExplanation}
                  </p>
                )}
                {alertModal.formula && (
                  <div className="mt-1.5 p-2 bg-white rounded-lg border border-amber-200 text-xs text-amber-950 font-medium overflow-x-auto shadow-2xs">
                    <MathText math={alertModal.formula} block />
                  </div>
                )}
              </div>
            )}

            {alertModal.suggestion && (
              <p className="text-[11px] text-slate-500 italic bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                {alertModal.suggestion}
              </p>
            )}

            <button
              onClick={() => setAlertModal((prev) => ({ ...prev, open: false }))}
              className="w-full py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors shadow-sm"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
