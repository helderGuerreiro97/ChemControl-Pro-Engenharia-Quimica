import { BlockNode, BlockEdge } from "../components/BlockDiagramWorkbench";

export type PortType = "left" | "right" | "top" | "bottom";

export function getNodePortPos(node: BlockNode, port: PortType): { x: number; y: number } {
  if (node.type === "block") {
    switch (port) {
      case "left":
        return { x: node.x, y: node.y + 24 };
      case "right":
        return { x: node.x + 95, y: node.y + 24 };
      case "top":
        return { x: node.x + 47.5, y: node.y };
      case "bottom":
        return { x: node.x + 47.5, y: node.y + 48 };
    }
  }

  if (node.type === "sum") {
    switch (port) {
      case "left":
        return { x: node.x, y: node.y + 16 };
      case "right":
        return { x: node.x + 32, y: node.y + 16 };
      case "top":
        return { x: node.x + 16, y: node.y };
      case "bottom":
        return { x: node.x + 16, y: node.y + 32 };
    }
  }

  if (node.type === "takeoff") {
    switch (port) {
      case "left":
        return { x: node.x + 8, y: node.y + 16 };
      case "right":
        return { x: node.x + 24, y: node.y + 16 };
      case "top":
        return { x: node.x + 16, y: node.y + 8 };
      case "bottom":
        return { x: node.x + 16, y: node.y + 24 };
    }
  }

  // input or output
  switch (port) {
    case "left":
      return { x: node.x, y: node.y + 18 };
    case "right":
      return { x: node.x + 55, y: node.y + 18 };
    case "top":
      return { x: node.x + 27.5, y: node.y };
    case "bottom":
      return { x: node.x + 27.5, y: node.y + 36 };
  }
}

/**
 * Calculates a sensible default source and target port when user connects nodes without clicking specific anchors
 */
export function getSmartDefaultPorts(
  fromNode: BlockNode,
  toNode: BlockNode,
  existingEdgesToTarget: BlockEdge[]
): { fromPort: PortType; toPort: PortType; defaultSign: "+" | "-" } {
  // If target is a summer, intelligently distribute incoming signals
  if (toNode.type === "sum") {
    const isFeedback = fromNode.x > toNode.x - 30 || fromNode.direction === "rtl";
    const occupiedPorts = existingEdgesToTarget.map((e) => e.toPort || "left");

    let chosenPort: PortType = "left";
    let sign: "+" | "-" = "+";

    if (isFeedback) {
      // Feedback loops preferentially connect to bottom (or top) with negative sign
      if (!occupiedPorts.includes("bottom")) {
        chosenPort = "bottom";
        sign = "-";
      } else if (!occupiedPorts.includes("top")) {
        chosenPort = "top";
        sign = "-";
      } else {
        chosenPort = "right";
        sign = "-";
      }
    } else {
      // Forward signals preferentially connect to left with positive sign
      if (!occupiedPorts.includes("left")) {
        chosenPort = "left";
        sign = "+";
      } else if (!occupiedPorts.includes("top")) {
        chosenPort = "top";
        sign = "+";
      } else if (!occupiedPorts.includes("bottom")) {
        chosenPort = "bottom";
        sign = "+";
      } else {
        chosenPort = "right";
        sign = "+";
      }
    }

    const fromPort: PortType = fromNode.direction === "rtl" || fromNode.x > toNode.x ? "left" : "right";
    return { fromPort, toPort: chosenPort, defaultSign: sign };
  }

  // Target is a block, takeoff, or output
  if (toNode.direction === "rtl" || fromNode.x > toNode.x + 30) {
    // Reverse/feedback path: signal leaves from left, enters target at right
    return { fromPort: "left", toPort: "right", defaultSign: "+" };
  }

  // Normal left-to-right forward path
  return { fromPort: "right", toPort: "left", defaultSign: "+" };
}

/**
 * Calculates coordinates to place the + or - sign near the target port
 */
export function getSignCoordinates(toNode: BlockNode, toPort: PortType): { x: number; y: number } {
  const p = getNodePortPos(toNode, toPort);
  switch (toPort) {
    case "left":
      return { x: p.x - 12, y: p.y - 8 };
    case "bottom":
      return { x: p.x + 10, y: p.y + 14 };
    case "top":
      return { x: p.x + 10, y: p.y - 8 };
    case "right":
      return { x: p.x + 12, y: p.y - 8 };
  }
}

/**
 * Generates an SVG path string for orthogonal and clean wire routing
 */
export function getEdgePath(fromNode: BlockNode, toNode: BlockNode, edge: BlockEdge): string {
  const fromPort = edge.fromPort || (fromNode.direction === "rtl" || fromNode.x > toNode.x + 30 ? "left" : "right");
  const toPort = edge.toPort || (toNode.type === "sum" ? (edge.sign === "-" ? "bottom" : "left") : (toNode.direction === "rtl" || fromNode.x > toNode.x + 30 ? "right" : "left"));

  const p1 = getNodePortPos(fromNode, fromPort);
  const p2 = getNodePortPos(toNode, toPort);
  const x1 = p1.x;
  const y1 = p1.y;
  const x2 = p2.x;
  const y2 = p2.y;

  // 1. Straight horizontal
  if (Math.abs(y1 - y2) < 4 && ((fromPort === "right" && toPort === "left" && x2 >= x1) || (fromPort === "left" && toPort === "right" && x2 <= x1))) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  // 2. Forward horizontal S-curve (Right -> Left)
  if (fromPort === "right" && toPort === "left") {
    if (x2 >= x1 + 10) {
      const midX = (x1 + x2) / 2;
      return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
    // Loop backwards
    const midY = Math.max(y1, y2) + 45;
    return `M ${x1} ${y1} L ${x1 + 16} ${y1} L ${x1 + 16} ${midY} L ${x2 - 16} ${midY} L ${x2 - 16} ${y2} L ${x2} ${y2}`;
  }

  // 3. Reverse horizontal S-curve (Left -> Right, for feedback path)
  if (fromPort === "left" && toPort === "right") {
    if (x2 <= x1 - 10) {
      const midX = (x1 + x2) / 2;
      return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
    }
    // Loop around
    const midY = Math.max(y1, y2) + 45;
    return `M ${x1} ${y1} L ${x1 - 16} ${y1} L ${x1 - 16} ${midY} L ${x2 + 16} ${midY} L ${x2 + 16} ${y2} L ${x2} ${y2}`;
  }

  // 4. Drop down or rise into a Right port (e.g. takeoff down into right port of feedback block)
  if ((fromPort === "bottom" || fromPort === "right") && toPort === "right") {
    if (x1 >= x2) {
      return `M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`;
    }
    return `M ${x1} ${y1} L ${x1 + 20} ${y1} L ${x1 + 20} ${y2} L ${x2} ${y2}`;
  }

  // 5. Exit left and enter bottom (e.g. feedback block left port into bottom of summer)
  if (fromPort === "left" && toPort === "bottom") {
    return `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2}`;
  }

  // 6. Exit right and enter top (e.g. upper parallel branch into summer top)
  if (fromPort === "right" && toPort === "top") {
    return `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2}`;
  }

  // 7. Exit right and enter bottom (e.g. lower parallel branch into summer bottom)
  if (fromPort === "right" && toPort === "bottom") {
    return `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2}`;
  }

  // 8. Exit top and enter left (e.g. branch to upper parallel)
  if (fromPort === "top" && toPort === "left") {
    return `M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`;
  }

  // 9. Exit bottom and enter left (e.g. branch to lower parallel)
  if (fromPort === "bottom" && toPort === "left") {
    return `M ${x1} ${y1} L ${x1} ${y2} L ${x2} ${y2}`;
  }

  // 10. Exit left and enter top
  if (fromPort === "left" && toPort === "top") {
    return `M ${x1} ${y1} L ${x2} ${y1} L ${x2} ${y2}`;
  }

  // Generic fallback
  const midX = (x1 + x2) / 2;
  return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
}
