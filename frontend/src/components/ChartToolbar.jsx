import React from "react";
import {
  FaRuler,
  FaArrowsAltH,
  FaDraftingCompass,
  FaSquare,
  FaMagic,
} from "react-icons/fa";

const TOOL_LIST = [
  { id: "trendline", name: "Trendline", shortName: "Line", icon: <FaRuler /> },
  { id: "hline", name: "Horizontal line", shortName: "H-Line", icon: <FaArrowsAltH /> },
  { id: "fibonacci", name: "Fibonacci", shortName: "Fib", icon: <FaDraftingCompass /> },
  { id: "rectangle", name: "Rectangle", shortName: "Rect", icon: <FaSquare /> },
  { id: "brush", name: "Brush", shortName: "Brush", icon: <FaMagic /> },
];

export default function ChartToolbar({ activeTool = null, onSelectTool = () => {} } = {}) {
  const handleClick = (tool) => {
    const next = activeTool === tool ? null : tool;
    onSelectTool(next);
  };

  return (
    <div className="tv-drawing-tools" role="group" aria-label="Drawing tools">
      <span className="tv-drawing-tools__caption">DRAW</span>
      <div className="tv-drawing-tools__track">
        {TOOL_LIST.map((tool) => {
          const isActive = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => handleClick(tool.id)}
              title={tool.name}
              aria-label={tool.name}
              aria-pressed={isActive}
              className={`tv-drawing-tool${isActive ? " is-active" : ""}`}
            >
              <span className="tv-drawing-tool__icon" aria-hidden="true">{tool.icon}</span>
              <span className="tv-drawing-tool__label">{tool.shortName}</span>
            </button>
          );
        })}
      </div>
      {activeTool && (
        <span className="tv-drawing-tools__active" aria-live="polite">
          <span className="tv-drawing-tools__dot" />
          {TOOL_LIST.find((tool) => tool.id === activeTool)?.name}
          <span className="tv-drawing-tools__hint">Esc to cancel</span>
        </span>
      )}
    </div>
  );
}
