import React from "react";

const DRAW_COLOR = "#38bdf8";
const DRAW_WIDTH = 2;

export default function DrawingOverlay({
  drawings = [],
  currentDrawing = null,
  selectedId = null,
  chartSize,
  isDrawingRef,
  setSelectedId,
  beginEdit,
}) {
    const allDrawings = currentDrawing ? [...drawings, currentDrawing] : drawings;
    const chartWidth = chartSize?.width ?? 0;
    const chartHeight = chartSize?.height ?? 0;
    const left = chartSize?.left ?? 0;
    const top = chartSize?.top ?? 0;

    const HANDLE_RADIUS = 6;
    const HIT_THRESHOLD = 12;
    const SELECTION_STROKE_WIDTH = 1.5;

    return allDrawings.map((drawing, idx) => {
      const { startX, startY, endX, endY, type } = drawing;
      const key = drawing.id || `temp-${idx}`;
      const isSelected = selectedId === drawing.id;

      if (
        startX == null ||
        startY == null ||
        endX == null ||
        endY == null ||
        Number.isNaN(startX) ||
        Number.isNaN(startY) ||
        Number.isNaN(endX) ||
        Number.isNaN(endY)
      )
        return null;

      const onShapeMouseDown = (e) => {
        e.stopPropagation();
        e.preventDefault();
        if (isDrawingRef.current) return;


        setSelectedId(drawing.id);

        beginEdit(e, drawing, "move");
      };

      switch (type) {
        case "trendline": {
          return (
            <g key={key}>
              <line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke="transparent"
                strokeWidth={16}
                strokeLinecap="round"
                onMouseDown={onShapeMouseDown}
                style={{ pointerEvents: "auto", cursor: "move" }}
              />
              {isSelected && (
                <line
                  x1={startX}
                  y1={startY}
                  x2={endX}
                  y2={endY}
                  stroke="#7dd3fc"
                  strokeWidth={DRAW_WIDTH + 4}
                  strokeLinecap="round"
                  opacity={0.3}
                  style={{ pointerEvents: "none" }}
                />
              )}
              <line
                x1={startX}
                y1={startY}
                x2={endX}
                y2={endY}
                stroke={isSelected ? "#7dd3fc" : DRAW_COLOR}
                strokeWidth={DRAW_WIDTH}
                strokeLinecap="round"
                style={{ pointerEvents: "none" }}
              />
              {isSelected && (
                <>
                  <circle cx={startX} cy={startY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "pointer" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "start"); }} />
                  <circle cx={endX} cy={endY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "pointer" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "end"); }} />
                </>
              )}
            </g>
          );
        }

        case "hline": {
          const y = startY;
          return (
            <g key={key}>
              <line
                x1={left}
                y1={y}
                x2={left + Math.max(0, chartWidth)}
                y2={y}
                stroke="transparent"
                strokeWidth={16}
                onMouseDown={onShapeMouseDown}
                style={{ pointerEvents: "auto", cursor: "move" }}
              />
              {isSelected && (
                <line
                  x1={left}
                  y1={y}
                  x2={left + Math.max(0, chartWidth)}
                  y2={y}
                  stroke="#7dd3fc"
                  strokeWidth={DRAW_WIDTH + 4}
                  strokeDasharray="6,4"
                  opacity={0.3}
                  style={{ pointerEvents: "none" }}
                />
              )}
              <line
                x1={left}
                y1={y}
                x2={left + Math.max(0, chartWidth)}
                y2={y}
                stroke={isSelected ? "#7dd3fc" : DRAW_COLOR}
                strokeWidth={DRAW_WIDTH}
                strokeDasharray="6,4"
                style={{ pointerEvents: "none" }}
              />
              {isSelected && (
                <circle cx={left + chartWidth / 2} cy={y} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "grab" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "move"); }} />
              )}
            </g>
          );
        }

        case "rectangle": {
          const x0 = Math.min(startX, endX);
          const y0 = Math.min(startY, endY);
          const x1 = Math.max(startX, endX);
          const y1 = Math.max(startY, endY);
          const x = Math.max(left, x0);
          const y = Math.max(top, y0);
          const w = Math.max(0, Math.min(left + chartWidth, x1) - x);
          const h = Math.max(0, Math.min(top + chartHeight, y1) - y);

          if (w <= 1 || h <= 1) {
            return (
              <g key={key}>
                <rect
                  x={x - 1}
                  y={y - 1}
                  width={Math.max(2, w)}
                  height={Math.max(2, h)}
                  fill={`${DRAW_COLOR}22`}
                  stroke={isSelected ? "#7dd3fc" : DRAW_COLOR}
                  strokeWidth={DRAW_WIDTH}
                  onMouseDown={onShapeMouseDown}
                  style={{ pointerEvents: "auto", cursor: "move" }}
                />
                {isSelected && <circle cx={x} cy={y} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "start"); }} />}
              </g>
            );
          }
          return (
            <g key={key}>
              {isSelected && (
                <rect
                  x={x - 2}
                  y={y - 2}
                  width={w + 4}
                  height={h + 4}
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth={3}
                  opacity={0.3}
                  style={{ pointerEvents: "none" }}
                />
              )}
              <rect
                x={x}
                y={y}
                width={w}
                height={h}
                fill={`${DRAW_COLOR}22`}
                stroke={isSelected ? "#7dd3fc" : DRAW_COLOR}
                strokeWidth={DRAW_WIDTH}
                onMouseDown={onShapeMouseDown}
                style={{ pointerEvents: "auto", cursor: "move" }}
              />
              {isSelected && (
                <>
                  <circle cx={startX} cy={startY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "nwse-resize" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "start"); }} />
                  <circle cx={endX} cy={endY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "nwse-resize" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "end"); }} />
                  <circle cx={(startX + endX) / 2} cy={(startY + endY) / 2} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "move" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "move"); }} />
                </>
              )}
            </g>
          );
        }

        case "fibonacci": {
          const levels = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
          const minX = Math.max(left, Math.min(startX, endX));
          const maxX = Math.min(left + chartWidth, Math.max(startX, endX));
          const priceRange = (endY - startY) || 0;

          return (
            <g key={key}>
              <rect
                x={minX}
                y={Math.min(startY, endY)}
                width={maxX - minX}
                height={Math.abs(endY - startY)}
                fill="transparent"
                onMouseDown={onShapeMouseDown}
                style={{ pointerEvents: "auto", cursor: "move" }}
              />
              {isSelected && (
                <rect
                  x={minX - 2}
                  y={Math.min(startY, endY) - 2}
                  width={maxX - minX + 4}
                  height={Math.abs(endY - startY) + 4}
                  fill="none"
                  stroke="#7dd3fc"
                  strokeWidth={2}
                  opacity={0.3}
                  style={{ pointerEvents: "none" }}
                />
              )}
              <g style={{ pointerEvents: "none" }}>
                {levels.map((level) => {
                  const y = startY + priceRange * level;
                  const color = level === 0.5 ? "#ffff00" : (isSelected ? "#7dd3fc" : DRAW_COLOR);
                  return (
                    <g key={level}>
                      <line x1={minX} y1={y} x2={maxX} y2={y} stroke={color} strokeWidth={1} strokeDasharray="5,4" />
                      <text x={minX + 6} y={y - 6} fill={color} fontSize="10" fontFamily="monospace">
                        {(level * 100).toFixed(1)}%
                      </text>
                    </g>
                  );
                })}
              </g>
              {isSelected && (
                <>
                  <circle cx={startX} cy={startY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "pointer" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "start"); }} />
                  <circle cx={endX} cy={endY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "pointer" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "end"); }} />
                </>
              )}
            </g>
          );
        }

        case "brush": {
          const brushPoints = drawing.points?.length > 1
            ? drawing.points.map((point) => `${point.x},${point.y}`).join(" ")
            : `${startX},${startY} ${endX},${endY}`;
          return (
            <g key={key}>
              <polyline
                points={brushPoints}
                stroke="transparent"
                strokeWidth={16}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                onMouseDown={onShapeMouseDown}
                style={{ pointerEvents: "auto", cursor: "move" }}
              />
              {isSelected && (
                <polyline
                  points={brushPoints}
                  stroke="#7dd3fc"
                  strokeWidth={8}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  fill="none"
                  opacity={0.3}
                  style={{ pointerEvents: "none" }}
                />
              )}
              <polyline
                points={brushPoints}
                stroke={isSelected ? "#7dd3fc" : "#a78bfa"}
                strokeWidth={3}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
                style={{ pointerEvents: "none" }}
              />
              {isSelected && (
                <circle cx={endX} cy={endY} r={HANDLE_RADIUS} fill="#7dd3fc" stroke="#000" strokeWidth={SELECTION_STROKE_WIDTH} style={{ pointerEvents: "auto", cursor: "pointer" }} onMouseDown={(e) => { e.stopPropagation(); beginEdit(e, drawing, "end"); }} />
              )}
            </g>
          );
        }

        default:
          return null;
      }
    });
}
