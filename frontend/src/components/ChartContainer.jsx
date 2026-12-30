import React, { useEffect, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import api from "../api/api";
import { requestErrorMessage } from "../api/requestErrorMessage";
import ChartToolbar from "./ChartToolbar";
import DrawingOverlay from "./DrawingOverlay";
import IndicatorModal from "./IndicatorModal";
import { setIndicatorLegend } from "./indicatorLegend";
import { sameDrawingCoordinates } from "./drawingUtils";
import { INDICATOR_PARAMETER_FIELDS } from "./indicatorParams";
import { useIndicatorManager } from "./useIndicatorManager";
import { disposeIndicatorPane } from "./indicatorPanelUtils";
import { getCandleOpenTime } from "./candleTime";

import { FaChartLine } from "react-icons/fa";
import "./ChartContainer.css";

// -----------------------------------------------------------------------------
// Configuration constants
// -----------------------------------------------------------------------------
const DRAW_COLOR = "#38bdf8";
const DRAW_WIDTH = 2;
const RIGHT_GUTTER = 70;
const STORAGE_PREFIX = "tvmini:drawings:v1";

// -----------------------------------------------------------------------------
// Utility functions
// -----------------------------------------------------------------------------


function parseTimeToSec(t) {
  if (t == null) return NaN;
  const n = Number(t);
  if (!Number.isNaN(n)) {
    if (n > 1e12) return Math.floor(n / 1000);
    return Math.floor(n);
  }
  const parsed = Date.parse(String(t));
  if (!Number.isNaN(parsed)) return Math.floor(parsed / 1000);
  return NaN;
}

function normalizeAndSortCandles(raw) {
  const mapped = [];
  const invalid = [];
  for (let i = 0; i < raw.length; i++) {
    const d = raw[i];
    const timeSec = parseTimeToSec(d.time);
    const open = Number(d.open);
    const high = Number(d.high);
    const low = Number(d.low);
    const close = Number(d.close);

    const ok =
      Number.isFinite(timeSec) &&
      Number.isFinite(open) &&
      Number.isFinite(high) &&
      Number.isFinite(low) &&
      Number.isFinite(close);

    if (!ok) {
      invalid.push({ index: i, raw: d });
      continue;
    }

    mapped.push({
      time: Math.floor(timeSec),
      open,
      high,
      low,
      close,
    });
  }

  if (invalid.length) {
    console.warn(
      "normalizeAndSortCandles: filtered invalid candle rows (show up to 8):",
      invalid.slice(0, 8)
    );
  }

  mapped.sort((a, b) => a.time - b.time);

  const unique = [];
  let lastTime = null;
  for (const c of mapped) {
    if (c.time === lastTime) {
      unique[unique.length - 1] = c;
    } else {
      unique.push(c);
      lastTime = c.time;
    }
  }

  return unique;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function formatChartPrice(value) {
  if (!Number.isFinite(Number(value))) return "—";
  const price = Number(value);
  const decimals = price >= 1000 ? 2 : price >= 1 ? 4 : 6;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(price);
}

// -----------------------------------------------------------------------------
// Main component
// -----------------------------------------------------------------------------
export default function ChartContainer({
  marketType = "crypto",
  symbol = "BTCUSDT",
  interval = "1h",
  latestPrice = null,
  latestPriceFetchedAt = null,
  latestPriceLoading = false,
  latestPriceError = "",
  onRetryLatestPrice = () => {},
  activeTool = null,
  onActiveToolChange = () => {},
  activeIndicators = [],
  onActiveIndicatorsChange = () => {},
}) {
  const containerRef = useRef(null);
  const indicatorDockRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const svgRef = useRef(null);
  const resizeObserverRef = useRef(null);
  const [lastCandle, setLastCandle] = useState(null);
  const lastCandleRef = useRef(null);
  const latestStreamCandleRef = useRef(null);
  const [forexTimezone, setForexTimezone] = useState("UTC");
  const streamConnectedRef = useRef(false);
  const periodRefreshTimerRef = useRef(null);
  const requestedPeriodRef = useRef("");
  const [loading, setLoading] = useState(false);
  const [chartError, setChartError] = useState("");
  const [chartRetry, setChartRetry] = useState(0);
  const hasFittedContentRef = useRef(false);
  const [fade, setFade] = useState(false);
  const fadeTimeoutRef = useRef(null);
  const restoringTimeoutRef = useRef(null);

  const setActiveTool = onActiveToolChange;
  const [drawings, setDrawings] = useState([]);
  const [currentDrawing, setCurrentDrawing] = useState(null);
  const [showIndicatorModal, setShowIndicatorModal] = useState(false);
  const setActiveIndicators = onActiveIndicatorsChange;
  const addIndicator = (indicator) => {
    if (!indicator) return;
    setActiveIndicators((previous) => previous.some((item) => item.id === indicator.id)
      ? previous
      : [...previous, indicator]);
  };
  const [candlesData, setCandlesData] = useState([]);
  const publishLiveCandleRef = useRef(null);
  publishLiveCandleRef.current = (incoming) => {
    const current = lastCandleRef.current;
    if (!candleSeriesRef.current || (current && incoming.time < current.time)) return;

    const next = current && incoming.time === current.time
      ? { ...current, ...incoming }
      : incoming;

    try {
      if (current) candleSeriesRef.current.update(next);
      else candleSeriesRef.current.setData([next]);
    } catch (error) {
      console.warn("Live candle update was rejected:", error);
      return;
    }

    lastCandleRef.current = next;
    setLastCandle(next);
    setCandlesData((previous) => {
      if (!previous.length) return [next];
      const last = previous[previous.length - 1];
      if (next.time < last.time) return previous;
      if (next.time === last.time) return [...previous.slice(0, -1), next];
      return [...previous.slice(-499), next];
    });
  };
  const isDrawingRef = useRef(false);
  const drawingMovedRef = useRef(false);
  const drawingPhaseRef = useRef("idle");
  const cancelDrawingOperationRef = useRef(null);
  const [showManageDrawings, setShowManageDrawings] = useState(false);
  const [showManageIndicators, setShowManageIndicators] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);

  const interactionDisabledRef = useRef(false);

  const indicatorsUnsubscribeRef = useRef(null);

  const isRestoringRef = useRef(false);

  const [selectedId, setSelectedId] = useState(null);
  const editingRef = useRef({ mode: null, id: null, startMouseX: 0, startMouseY: 0, orig: null });
  const editListenersRef = useRef(null);
  const drawingStateRef = useRef({ activeTool, currentDrawing, lastCandle });
  drawingStateRef.current = { activeTool, currentDrawing, lastCandle };

  const storageKey = () => `${STORAGE_PREFIX}:${marketType}:${String(symbol).toUpperCase()}:${interval}`;

  const positionManagementMenu = (event, maxWidth) => {
    if (window.innerWidth >= 1024) {
      setMenuPosition(null);
      return;
    }
    const triggerBounds = event.currentTarget.getBoundingClientRect();
    setMenuPosition({
      top: triggerBounds.bottom + 8,
      right: 8,
      width: `min(${maxWidth}px, calc(100vw - 16px))`,
    });
  };


  const getChartInnerSize = () => {
    try {
      const element = containerRef.current;

      if (!element) {
        return {
          width: 800,
          height: 400,
          left: 0,
          top: 0,
        };
      }

      // Use the chart container as the shared coordinate origin
      // for both pointer events and the SVG drawing overlay.
      const rect = element.getBoundingClientRect();

      return {
        width: Math.max(0, rect.width),
        height: Math.max(0, rect.height),
        left: 0,
        top: 0,
      };
    } catch (error) {
      console.warn("Failed to get chart dimensions:", error);

      return {
        width: 800,
        height: 400,
        left: 0,
        top: 0,
      };
    }
  };

  const getCanvasRect = () => {
    // Keep the existing function name so existing callers continue working.
    // Coordinates must be relative to the chart container, not an inner canvas.
    const element = containerRef.current;

    if (!element) return null;

    return element.getBoundingClientRect();
  };


  const persistDrawings = (list) => {
    try {
      if (isRestoringRef.current) return;
      const payload = (list || drawings).map((d) => {
        const out = {
          id: d.id,
          type: d.type,
          startTime: d.startTime ?? null,
          startPrice: d.startPrice ?? null,
          endTime: d.endTime ?? null,
          endPrice: d.endPrice ?? null,
          createdAt: d.createdAt ?? null,
        };
        if (Number.isFinite(d.startX)) out.startX = d.startX;
        if (Number.isFinite(d.startY)) out.startY = d.startY;
        if (Number.isFinite(d.endX)) out.endX = d.endX;
        if (Number.isFinite(d.endY)) out.endY = d.endY;
        if (Array.isArray(d.points)) {
          out.points = d.points.map((point) => ({
            time: point.time ?? null,
            price: point.price ?? null,
            x: Number.isFinite(point.x) ? point.x : null,
            y: Number.isFinite(point.y) ? point.y : null,
          }));
        }
        return out;
      });
      const wrapper = { version: 1, marketType, symbol: String(symbol).toUpperCase(), interval, drawings: payload, savedAt: Date.now() };
      localStorage.setItem(storageKey(), JSON.stringify(wrapper));
    } catch (e) {
      console.warn("Failed to persist drawings:", e);
    }
  };
  const persistDrawingsRef = useRef(persistDrawings);
  persistDrawingsRef.current = persistDrawings;

  const projectDrawingsToPixels = (loaded) => {
    if (!chartRef.current || !candleSeriesRef.current) {
      return loaded.map((d) => ({ ...d, startX: d.startX ?? null, startY: d.startY ?? null, endX: d.endX ?? null, endY: d.endY ?? null }));
    }
    try {
      const timeScale = chartRef.current.timeScale();
      const s = candleSeriesRef.current;
      const inner = getChartInnerSize();
      const left = inner.left;
      const width = inner.width;

      return loaded.map((d) => {
        const points = Array.isArray(d.points)
          ? d.points.map((point) => {
            const x = point.time != null ? timeScale.timeToCoordinate(point.time) : null;
            const y = point.price != null ? s.priceToCoordinate(point.price) : null;
            return { ...point, x: x ?? point.x, y: y ?? point.y };
          })
          : d.points;
        const hasPixel = Number.isFinite(d.startX) && Number.isFinite(d.startY) && Number.isFinite(d.endX) && Number.isFinite(d.endY);
        if (hasPixel) {
          return { ...d, points };
        }
        const x1 = typeof timeScale.timeToCoordinate === 'function' && d.startTime != null ? timeScale.timeToCoordinate(d.startTime) : null;
        const y1 = s && typeof s.priceToCoordinate === 'function' && d.startPrice != null ? s.priceToCoordinate(d.startPrice) : null;
        const x2 = typeof timeScale.timeToCoordinate === 'function' && d.endTime != null ? timeScale.timeToCoordinate(d.endTime) : null;
        const y2 = s && typeof s.priceToCoordinate === 'function' && d.endPrice != null ? s.priceToCoordinate(d.endPrice) : null;

        if (d.type === "hline") {
          const y = (y1 != null) ? y1 : (Number.isFinite(d.startY) ? d.startY : null);
          if (y == null) return { ...d, startX: null, startY: null, endX: null, endY: null, points };
          return { ...d, startX: left, startY: y, endX: left + Math.max(0, width), endY: y, points };
        }

        if (x1 != null && y1 != null && x2 != null && y2 != null) {
          return { ...d, startX: x1, startY: y1, endX: x2, endY: y2, points };
        }

        return { ...d, startX: (Number.isFinite(d.startX) ? d.startX : null), startY: (Number.isFinite(d.startY) ? d.startY : null), endX: (Number.isFinite(d.endX) ? d.endX : null), endY: (Number.isFinite(d.endY) ? d.endY : null), points };
      });
    } catch (err) {
      console.warn("projectDrawingsToPixels failed:", err);
      return loaded.map((d) => ({ ...d, startX: d.startX ?? null, startY: d.startY ?? null, endX: d.endX ?? null, endY: d.endY ?? null }));
    }
  };

  const restoreDrawings = () => {
    try {
      const raw = localStorage.getItem(storageKey());
      if (!raw) {
        setDrawings([]);
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.drawings)) {
        setDrawings([]);
        return;
      }

      isRestoringRef.current = true;

      const loaded = parsed.drawings.map((d) => ({
        ...d,
        startX: Number.isFinite(d.startX) ? d.startX : (d.startX === 0 ? 0 : null),
        startY: Number.isFinite(d.startY) ? d.startY : (d.startY === 0 ? 0 : null),
        endX: Number.isFinite(d.endX) ? d.endX : (d.endX === 0 ? 0 : null),
        endY: Number.isFinite(d.endY) ? d.endY : (d.endY === 0 ? 0 : null),
      }));

      setDrawings(loaded);

      clearTimeout(restoringTimeoutRef.current);
      restoringTimeoutRef.current = setTimeout(() => {
        isRestoringRef.current = false;
      }, 500);
    } catch (e) {
      console.warn("Failed to restore drawings:", e);
      setDrawings([]);
      isRestoringRef.current = false;
    }
  };

  // -----------------------------------------------------------------------
  // Chart initialization
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!containerRef.current) return;
    const initialWidth = Math.max(containerRef.current.clientWidth || 0, 320);
    const initialHeight = Math.max(containerRef.current.clientHeight || 0, 340);

    const chart = createChart(containerRef.current, {
      width: initialWidth,
      height: initialHeight,
      layout: {
        background: { color: "#07111b" },
        textColor: "#91a4b8",
        fontFamily: 'Inter, "Segoe UI", Arial, sans-serif',
        fontSize: 11,
      },
      rightPriceScale: {
        visible: true,
        borderVisible: false,
        minimumWidth: 76,
        scaleMargins: { top: 0.09, bottom: 0.09 },
        entireTextOnly: true,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 8,
        barSpacing: initialWidth < 600 ? 5 : 8,
        minBarSpacing: 2,
        fixLeftEdge: false,
        fixRightEdge: false,
      },
      grid: {
        vertLines: { color: "rgba(148, 163, 184, 0.055)" },
        horzLines: { color: "rgba(148, 163, 184, 0.075)" },
      },
      crosshair: {
        mode: 0,
        vertLine: {
          width: 1,
          color: "rgba(125, 211, 252, 0.42)",
          style: 2,
          labelBackgroundColor: "#16415a",
        },
        horzLine: {
          width: 1,
          color: "rgba(125, 211, 252, 0.42)",
          style: 2,
          labelBackgroundColor: "#16415a",
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#16a085",
      downColor: "#e45b68",
      borderUpColor: "#16a085",
      borderDownColor: "#e45b68",
      wickUpColor: "#16a085",
      wickDownColor: "#e45b68",
      lastValueVisible: true,
      priceLineVisible: true,
      priceLineWidth: 1,
      priceLineStyle: 2,
    });

    chartRef.current = chart;
    candleSeriesRef.current = series;

    restoreDrawings();

    const mainTimeScale = chart.timeScale();
    const rangeHandler = (range) => {
      if (!range) return;
      Object.values(indicatorsPanelsRef.current).forEach((panel) => {
        try {
          panel.chart.timeScale().setVisibleLogicalRange(range);
        } catch (error) {
          console.warn("Indicator range synchronization failed:", error);
        }
      });
    };
    mainTimeScale.subscribeVisibleLogicalRangeChange(rangeHandler);
    indicatorsUnsubscribeRef.current = { timeScale: mainTimeScale, handler: rangeHandler };
    try {
      let resizeFrame = 0;
      const ro = new ResizeObserver(() => {
        cancelAnimationFrame(resizeFrame);
        resizeFrame = requestAnimationFrame(() => {
          const element = containerRef.current;
          const activeChart = chartRef.current;
          if (!element || !activeChart || !element.isConnected) return;

          const width = Math.floor(element.clientWidth);
          const height = Math.floor(element.clientHeight);
          // A hidden mobile tab can briefly report 0x0. Wait until it becomes visible.
          if (width < 80 || height < 80) return;

          try {
            activeChart.resize(width, height);
            activeChart.timeScale().applyOptions({
              barSpacing: width < 600 ? 5 : 8,
              rightOffset: width < 600 ? 5 : 8,
            });
          } catch (error) {
            console.warn("Main chart resize failed:", error);
          }
        });
      });
      ro.observe(containerRef.current);
      resizeObserverRef.current = ro;
    } catch (error) {
      console.warn("Main chart ResizeObserver is unavailable:", error);
    }

    return () => {
      clearTimeout(restoringTimeoutRef.current);
      if (editListenersRef.current) {
        window.removeEventListener("mousemove", editListenersRef.current.move);
        window.removeEventListener("mouseup", editListenersRef.current.up);
        editListenersRef.current = null;
      }
      try { if (resizeObserverRef.current) { resizeObserverRef.current.disconnect(); resizeObserverRef.current = null; } } catch (e) { }
      const rangeSubscription = indicatorsUnsubscribeRef.current;
      if (rangeSubscription) {
        try {
          rangeSubscription.timeScale.unsubscribeVisibleLogicalRangeChange(rangeSubscription.handler);
        } catch (error) {
          console.warn("Main chart range subscription cleanup failed:", error);
        }
        indicatorsUnsubscribeRef.current = null;
      }
      Object.values(indicatorsPanelsRef.current).forEach(disposeIndicatorPane);
      indicatorsPanelsRef.current = {};
      indicatorSeriesRef.current = {};
      try {
        chart.remove();
      } catch (e) { }
      chartRef.current = null;
      candleSeriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (marketType !== "forex" || !activeIndicators.some((indicator) => indicator.id === "vwap")) return;
    onActiveIndicatorsChange((previous) => previous.filter((indicator) => indicator.id !== "vwap"));
  }, [activeIndicators, marketType, onActiveIndicatorsChange]);

  const {
    indicatorSeriesRef,
    indicatorsPanelsRef,
    changeIndicatorParameter,
    removeIndicator,
  } = useIndicatorManager({
    chartRef,
    indicatorDockRef,
    activeIndicators,
    candlesData,
    onActiveIndicatorsChange,
  });

  useEffect(() => {
    restoreDrawings();
  }, [symbol, interval, marketType]);

  useEffect(() => {
    const closeMenusOnResize = () => {
      setShowManageDrawings(false);
      setShowManageIndicators(false);
      setMenuPosition(null);
    };
    window.addEventListener("resize", closeMenusOnResize);
    return () => window.removeEventListener("resize", closeMenusOnResize);
  }, []);

  // Drawing tool state is controlled by the dashboard.
  useEffect(() => {
    if (activeTool === "eraser") {
      setShowManageDrawings(true);
      setActiveTool(null);
      return;
    }

    if (isDrawingRef.current || !activeTool) {
      isDrawingRef.current = false;
      drawingMovedRef.current = false;
      drawingPhaseRef.current = "idle";
      drawingStateRef.current.currentDrawing = null;
      setCurrentDrawing(null);
      setChartInteraction(true);
    }
  }, [activeTool]);

  // Interaction toggling while drawing
  // -----------------------------------------------------------------------
  const setChartInteraction = (enabled) => {
    if (!chartRef.current) return;
    try {
      chartRef.current.applyOptions({
        handleScroll: { mouseWheel: Boolean(enabled), pressedMouseMove: Boolean(enabled), horzTouchDrag: Boolean(enabled) },
        handleScale: { axisPressedMouseMove: Boolean(enabled), mouseWheel: Boolean(enabled), pinch: Boolean(enabled) },
      });
      interactionDisabledRef.current = !enabled;
    } catch (e) {
      console.warn("applyOptions handleScroll/handleScale failed:", e);
    }
  };

  const publishToolSelection = (tool) => {
    setActiveTool(tool);
  };

  const cancelDrawingOperation = () => {
    isDrawingRef.current = false;
    drawingMovedRef.current = false;
    drawingPhaseRef.current = "idle";
    drawingStateRef.current.currentDrawing = null;
    setCurrentDrawing(null);
    setChartInteraction(true);
    publishToolSelection(null);
  };
  cancelDrawingOperationRef.current = cancelDrawingOperation;

  useEffect(() => {
    if (!activeTool) return;
    const cancelOnEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      cancelDrawingOperationRef.current?.();
    };
    document.addEventListener("keydown", cancelOnEscape);
    return () => document.removeEventListener("keydown", cancelOnEscape);
  }, [activeTool]);

  // ------------------------------
  // Editing handlers
  // ------------------------------
  const beginEdit = (e, drawing, mode) => {
    if (isDrawingRef.current) return;
    e.stopPropagation();
    e.preventDefault();

    const canvasRect = getCanvasRect();
    if (!canvasRect) return;

    const clientX = e.clientX;
    const clientY = e.clientY;
    const canvasX = clientX - canvasRect.left;
    const canvasY = clientY - canvasRect.top;

    editingRef.current = {
      mode,
      id: drawing.id,
      startMouseX: canvasX,
      startMouseY: canvasY,
      orig: { ...drawing },
    };

    setSelectedId(drawing.id);
    setChartInteraction(false);

    editListenersRef.current = { move: handleEditMouseMove, up: handleEditMouseUp };
    window.addEventListener("mousemove", editListenersRef.current.move);
    window.addEventListener("mouseup", editListenersRef.current.up);
  };

  const handleEditMouseMove = (ev) => {
    const edit = editingRef.current;
    if (!edit || !edit.id) return;
    const canvasRect = getCanvasRect();
    if (!canvasRect) return;
    const canvasX = ev.clientX - canvasRect.left;
    const canvasY = ev.clientY - canvasRect.top;

    const timeScale = chartRef.current?.timeScale();
    const s = candleSeriesRef.current;

    setDrawings((prev) =>
      prev.map((d) => {
        if (d.id !== edit.id) return d;
        const next = { ...d };
        if (edit.mode === "start") {
          try {
            const newTime = typeof timeScale.coordinateToTime === "function" ? timeScale.coordinateToTime(canvasX) : null;
            const newPrice = s && typeof s.coordinateToPrice === "function" ? s.coordinateToPrice(canvasY) : null;
            if (newTime != null) next.startTime = newTime;
            if (newPrice != null) next.startPrice = newPrice;
            next.startX = canvasX;
            next.startY = canvasY;
          } catch (err) {
            next.startX = canvasX;
            next.startY = canvasY;
          }
        } else if (edit.mode === "end") {
          try {
            const newTime = typeof timeScale.coordinateToTime === "function" ? timeScale.coordinateToTime(canvasX) : null;
            const newPrice = s && typeof s.coordinateToPrice === "function" ? s.coordinateToPrice(canvasY) : null;
            if (newTime != null) next.endTime = newTime;
            if (newPrice != null) next.endPrice = newPrice;
            next.endX = canvasX;
            next.endY = canvasY;
          } catch (err) {
            next.endX = canvasX;
            next.endY = canvasY;
          }
        } else if (edit.mode === "move") {
          const dx = canvasX - edit.startMouseX;
          const dy = canvasY - edit.startMouseY;
          const newStartX = (Number.isFinite(edit.orig.startX) ? edit.orig.startX : 0) + dx;
          const newEndX = (Number.isFinite(edit.orig.endX) ? edit.orig.endX : 0) + dx;
          const newStartY = (Number.isFinite(edit.orig.startY) ? edit.orig.startY : 0) + dy;
          const newEndY = (Number.isFinite(edit.orig.endY) ? edit.orig.endY : 0) + dy;

          try {
            const st = typeof timeScale.coordinateToTime === "function" ? timeScale.coordinateToTime(newStartX) : null;
            const ed = typeof timeScale.coordinateToTime === "function" ? timeScale.coordinateToTime(newEndX) : null;
            const sp = s && typeof s.coordinateToPrice === "function" ? s.coordinateToPrice(newStartY) : null;
            const ep = s && typeof s.coordinateToPrice === "function" ? s.coordinateToPrice(newEndY) : null;

            if (st != null) next.startTime = st;
            if (ed != null) next.endTime = ed;
            if (sp != null) next.startPrice = sp;
            if (ep != null) next.endPrice = ep;

            next.startX = newStartX;
            next.endX = newEndX;
            next.startY = newStartY;
            next.endY = newEndY;
            if (Array.isArray(next.points)) {
              next.points = next.points.map((point) => {
                const pointX = (Number.isFinite(point.x) ? point.x : 0) + dx;
                const pointY = (Number.isFinite(point.y) ? point.y : 0) + dy;
                const pointTime = typeof timeScale.coordinateToTime === "function" ? timeScale.coordinateToTime(pointX) : null;
                const pointPrice = s && typeof s.coordinateToPrice === "function" ? s.coordinateToPrice(pointY) : null;
                return {
                  ...point,
                  x: pointX,
                  y: pointY,
                  time: pointTime ?? point.time,
                  price: pointPrice ?? point.price,
                };
              });
            }
          } catch (err) {
            next.startX = newStartX;
            next.endX = newEndX;
            next.startY = newStartY;
            next.endY = newEndY;
          }
        }
        return next;
      })
    );
  };

  const handleEditMouseUp = (ev) => {
    const edit = editingRef.current;
    if (!edit || !edit.id) {
      cleanupEdit();
      return;
    }

    try {
      persistDrawings(drawings);
    } catch (err) {
      setDrawings((prev) => {
        persistDrawings(prev);
        return prev;
      });
    }

    cleanupEdit();
  };

  const cleanupEdit = () => {
    editingRef.current = { mode: null, id: null, startMouseX: 0, startMouseY: 0, orig: null };
    setChartInteraction(true);
    if (editListenersRef.current) {
      window.removeEventListener("mousemove", editListenersRef.current.move);
      window.removeEventListener("mouseup", editListenersRef.current.up);
      editListenersRef.current = null;
    }
  };

  // -----------------------------------------------------------------------
  // Pointer handlers for one-shot chart drawings
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!chartRef.current || !containerRef.current) return;

    const series = candleSeriesRef.current;
    const drawingSurface = svgRef.current || containerRef.current;

    const handlePointerDown = (event) => {
      const { activeTool: selectedTool } = drawingStateRef.current;
      const currentDrawing = drawingStateRef.current.currentDrawing;
      const isTwoClickTool = selectedTool === "trendline" || selectedTool === "fibonacci";
      if (!selectedTool || selectedTool === "eraser") return;
      if (event.button !== 0 || event.isPrimary === false) return;
      if (isDrawingRef.current && (!isTwoClickTool || drawingPhaseRef.current !== "awaiting-end" || currentDrawing?.type !== selectedTool)) return;

      const canvasRect = getCanvasRect();
      if (!canvasRect) {
        console.warn("Canvas rect unavailable for drawing");
        return;
      }

      event.preventDefault();
      const canvasX = event.clientX - canvasRect.left;
      const canvasY = event.clientY - canvasRect.top;

      try {
        const timeScale = chartRef.current.timeScale();
        const time = typeof timeScale.coordinateToTime === 'function' ? timeScale.coordinateToTime(canvasX) : null;
        const price = series && typeof series.coordinateToPrice === 'function' ? series.coordinateToPrice(canvasY) : null;
        const finalPrice = price;
        const startPoint = { x: canvasX, y: canvasY, time: time ?? null, price: finalPrice };

        if (isDrawingRef.current && isTwoClickTool && currentDrawing) {
          const nextDrawing = {
            ...currentDrawing,
            endTime: time ?? null,
            endPrice: price ?? null,
            endX: canvasX,
            endY: canvasY,
          };

          drawingPhaseRef.current = "finishing";
          drawingMovedRef.current = true;

          // Preserve the exact position of the second click.
          drawingStateRef.current.currentDrawing = nextDrawing;
          setCurrentDrawing(nextDrawing);

          return;
        }

        drawingMovedRef.current = false;
        drawingPhaseRef.current = isTwoClickTool ? "awaiting-end" : "dragging";
        if (time != null && finalPrice != null) {
          setChartInteraction(false);
          isDrawingRef.current = true;
          const newDrawing = {
            type: selectedTool,
            startTime: time,
            startPrice: finalPrice,
            endTime: time,
            endPrice: finalPrice,
            startX: canvasX,
            startY: canvasY,
            endX: canvasX,
            endY: canvasY,
            id: Date.now(),
            createdAt: Date.now(),
            ...(selectedTool === "brush" ? { points: [startPoint] } : {}),
          };
          drawingStateRef.current.currentDrawing = newDrawing;
          setCurrentDrawing(newDrawing);
        } else {
          setChartInteraction(false);
          isDrawingRef.current = true;
          const newDrawing = {
            type: selectedTool,
            id: Date.now(),
            createdAt: Date.now(),
            startTime: time ?? null,
            startPrice: price ?? null,
            endTime: time ?? null,
            endPrice: price ?? null,
            startX: canvasX,
            startY: canvasY,
            endX: canvasX,
            endY: canvasY,
            ...(selectedTool === "brush" ? { points: [startPoint] } : {}),
          };
          drawingStateRef.current.currentDrawing = newDrawing;
          setCurrentDrawing(newDrawing);
        }
        try { drawingSurface.setPointerCapture(event.pointerId); } catch (error) { console.warn("Pointer capture unavailable:", error); }
      } catch (err) {
        console.error("Error starting drawing:", err);
      }
    };

    const handlePointerMove = (event) => {
      const currentDrawing = drawingStateRef.current.currentDrawing;
      if (!isDrawingRef.current || !currentDrawing) return;

      const canvasRect = getCanvasRect();
      if (!canvasRect) return;
      const canvasX = event.clientX - canvasRect.left;
      const canvasY = event.clientY - canvasRect.top;
      const distanceX = canvasX - currentDrawing.startX;
      const distanceY = canvasY - currentDrawing.startY;
      if (currentDrawing.type === "rectangle") {
        drawingMovedRef.current = Math.abs(distanceX) > 3 && Math.abs(distanceY) > 3;
      } else if (Math.hypot(distanceX, distanceY) > 3) {
        drawingMovedRef.current = true;
      }

      try {
        const timeScale = chartRef.current.timeScale();
        const time = typeof timeScale.coordinateToTime === 'function' ? timeScale.coordinateToTime(canvasX) : null;
        const price = series && typeof series.coordinateToPrice === 'function' ? series.coordinateToPrice(canvasY) : null;
        const point = { x: canvasX, y: canvasY, time: time ?? null, price: price ?? null };
        setCurrentDrawing((prev) => {
          if (!prev) return prev;
          const next = { ...prev, endTime: time ?? prev.endTime, endPrice: price ?? prev.endPrice, endX: canvasX, endY: canvasY };
          if (prev.type === "brush") {
            const points = prev.points || [];
            const lastPoint = points[points.length - 1];
            if (!lastPoint || Math.hypot(canvasX - lastPoint.x, canvasY - lastPoint.y) >= 2) {
              next.points = [...points, point];
            }
          }
          drawingStateRef.current.currentDrawing = next;
          return next;
        });
      } catch (err) {
        console.warn("Error updating drawing preview:", err);
      }
    };

    const handlePointerUp = () => {
      const currentDrawing = drawingStateRef.current.currentDrawing;
      if (isDrawingRef.current && currentDrawing) {
        const isSingleAction = currentDrawing.type === "hline";
        const isTwoClickTool = currentDrawing.type === "trendline" || currentDrawing.type === "fibonacci";
        if (isTwoClickTool && drawingPhaseRef.current === "awaiting-end") return;
        const completedBySecondClick = isTwoClickTool && drawingPhaseRef.current === "finishing";
        const enoughBrushPoints = currentDrawing.type !== "brush" || (currentDrawing.points?.length || 0) > 1;
        if ((!isSingleAction && !completedBySecondClick && !drawingMovedRef.current) || !enoughBrushPoints) {
          cancelDrawingOperationRef.current?.();
          return;
        }

        try {
          const timeScale = chartRef.current.timeScale();
          const s = candleSeriesRef.current;

          const finalStartX = currentDrawing.startX;
          const finalStartY = currentDrawing.startY;

          const finalEndX = currentDrawing.endX;
          const finalEndY = currentDrawing.endY;

          const inner = getChartInnerSize();
          const width = inner.width;
          const height = inner.height;
          const left = inner.left;
          const top = inner.top;

          let finished = {
            ...currentDrawing,
            startX: finalStartX,
            endX: finalEndX,
            startY: finalStartY,
            endY: finalEndY,
            id: currentDrawing.id ?? Date.now(),
          };

          if (finished.type === "hline") {
            finished.startX = left;
            finished.endX = Math.max(left, left + width);
            if (!Number.isFinite(finished.startY) && Number.isFinite(currentDrawing.startY)) {
              finished.startY = currentDrawing.startY;
              finished.endY = currentDrawing.startY;
            }
          }
          if (Array.isArray(finished.points)) {
            finished.points = finished.points.map((point) => ({
              ...point,
              x: point.time != null ? (timeScale.timeToCoordinate(point.time) ?? point.x) : point.x,
              y: point.price != null ? (s.priceToCoordinate(point.price) ?? point.y) : point.y,
            }));
          }

          setDrawings((prev) => {
            const next = [...prev, finished];
            persistDrawingsRef.current(next);
            return next;
          });
          setCurrentDrawing(null);
          drawingStateRef.current.currentDrawing = null;
          isDrawingRef.current = false;
          drawingMovedRef.current = false;
          drawingPhaseRef.current = "idle";

          setSelectedId(finished.id);

          setChartInteraction(true);
          publishToolSelection(null);
        } catch (err) {
          console.error("Error finalizing drawing:", err);
          setDrawings((prev) => {
            const next = [...prev, { ...currentDrawing, id: Date.now() }];
            persistDrawingsRef.current(next);
            return next;
          });
          setCurrentDrawing(null);
          drawingStateRef.current.currentDrawing = null;
          isDrawingRef.current = false;
          drawingMovedRef.current = false;
          drawingPhaseRef.current = "idle";
          setChartInteraction(true);
          publishToolSelection(null);
        }
      }
    };

    const handlePointerCancel = () => {
      if (isDrawingRef.current) cancelDrawingOperationRef.current?.();
    };

    drawingSurface.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerCancel);

    return () => {
      drawingSurface.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerCancel);
    };
  }, []);

  // -----------------------------------------------------------------------
  // Update drawing coordinates when chart updates
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!chartRef.current || !candleSeriesRef.current) return;

    const updateDrawings = () => {
      if (!chartRef.current) return;
      try {
        const timeScale = chartRef.current.timeScale();
        const s = candleSeriesRef.current;
        const inner = getChartInnerSize();
        const width = inner.width;
        const left = inner.left;

        setDrawings((prevDrawings) => {
          let changed = false;
          const nextDrawings = prevDrawings.map((drawing) => {
            const x1 = typeof timeScale.timeToCoordinate === 'function' ? (drawing.startTime != null ? timeScale.timeToCoordinate(drawing.startTime) : drawing.startX) : drawing.startX;
            const y1 = s && typeof s.priceToCoordinate === 'function' ? (drawing.startPrice != null ? s.priceToCoordinate(drawing.startPrice) : drawing.startY) : drawing.startY;
            const x2 = typeof timeScale.timeToCoordinate === 'function' ? (drawing.endTime != null ? timeScale.timeToCoordinate(drawing.endTime) : drawing.endX) : drawing.endX;
            const y2 = s && typeof s.priceToCoordinate === 'function' ? (drawing.endPrice != null ? s.priceToCoordinate(drawing.endPrice) : drawing.endY) : drawing.endY;

            if (x1 == null || y1 == null || x2 == null || y2 == null) {
              return drawing;
            }

            let nextDrawing;
            if (drawing.type === "hline") {
              nextDrawing = {
                ...drawing,
                startX: left,
                startY: y1,
                endX: left + Math.max(0, width),
                endY: y1,
              };
            } else {
              const points = Array.isArray(drawing.points)
                ? drawing.points.map((point) => {
                  const pointX = point.time != null ? timeScale.timeToCoordinate(point.time) : null;
                  const pointY = point.price != null && s ? s.priceToCoordinate(point.price) : null;
                  return { ...point, x: pointX ?? point.x, y: pointY ?? point.y };
                })
                : drawing.points;
              nextDrawing = { ...drawing, startX: x1, startY: y1, endX: x2, endY: y2, points };
            }

            if (sameDrawingCoordinates(drawing, nextDrawing)) return drawing;
            changed = true;
            return nextDrawing;
          });

          return changed ? nextDrawings : prevDrawings;
        });

      } catch (err) {
        console.warn("Error updating drawing coordinates:", err);
      }
    };

    try {
      chartRef.current.timeScale().subscribeVisibleLogicalRangeChange(updateDrawings);
    } catch (e) { }

    const id = setInterval(updateDrawings, 400);
    return () => {
      clearInterval(id);
      try {
        chartRef.current?.timeScale().unsubscribeVisibleLogicalRangeChange(updateDrawings);
      } catch (e) { }
    };
  }, []);

  // -----------------------------------------------------------------------
  // Render SVG drawings helper
  // -------------------------t:
          return null;
      }
    });
  };

  // -----------------------------------------------------------------------
  // Load candles
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!candleSeriesRef.current) return;
    let cancelled = false;
    const controller = new AbortController();
    hasFittedContentRef.current = false;
    setLoading(true);
    setFade(true);
    setChartError("");

    const loadCandles = async () => {
      try {
        const res =
          marketType === "crypto"
            ? await api.getCryptoKlines(symbol, interval, 500, controller.signal)
            : await api.getForexKlines(symbol, interval, 500, controller.signal);

        if (cancelled) return;
        const providerTimezone = res?.data?.exchange_timezone;
        setForexTimezone(typeof providerTimezone === "string" && providerTimezone ? providerTimezone : "UTC");
        const rawCandles = res?.data?.candles ?? res?.data?.data;
        if (!Array.isArray(rawCandles)) {
          throw new Error("The chart response did not contain a candle list.");
        }
        if (rawCandles.length === 0) {
          candleSeriesRef.current.setData([]);
          lastCandleRef.current = null;
          setLastCandle(null);
          setCandlesData([]);
          return;
        }

        const normalized = normalizeAndSortCandles(rawCandles);
        const streamedCandle = marketType === "crypto" ? latestStreamCandleRef.current : null;
        if (
          streamedCandle
          && (!normalized.length || streamedCandle.time >= normalized[normalized.length - 1].time)
        ) {
          if (normalized.at(-1)?.time === streamedCandle.time) normalized[normalized.length - 1] = streamedCandle;
          else normalized.push(streamedCandle);
        }
        if (!normalized.length) {
          candleSeriesRef.current.setData([]);
          lastCandleRef.current = null;
          setLastCandle(null);
          setCandlesData([]);
          setChartError("The chart response contained no valid candles.");
          return;
        }

        for (let i = 1; i < normalized.length; i++) {
          if (!Number.isFinite(normalized[i].time) || !Number.isFinite(normalized[i - 1].time)) {
            console.error("Invalid times present before setData – bailing", {
              i,
              cur: normalized[i],
              prev: normalized[i - 1],
            });
            candleSeriesRef.current.setData([]);
            lastCandleRef.current = null;
            setLastCandle(null);
            setCandlesData([]);
            setChartError("The chart response contained invalid candle times.");
            return;
          }
          if (normalized[i].time <= normalized[i - 1].time) {
            console.warn("Non-increasing time after normalization at index", i, normalized[i], normalized[i - 1]);
          }
        }

        try {
          candleSeriesRef.current.setData(normalized);
          if (!hasFittedContentRef.current && chartRef.current) {
            const timeScale = chartRef.current.timeScale();
            const chartWidth = containerRef.current?.clientWidth || window.innerWidth;
            const visibleBars = chartWidth < 600 ? 58 : 105;
            const lastIndex = normalized.length - 1;
            if (normalized.length > 1) {
              timeScale.setVisibleLogicalRange({
                from: Math.max(0, lastIndex - visibleBars + 1),
                to: lastIndex,
              });
            } else {
              timeScale.fitContent();
            }
            timeScale.applyOptions({ rightOffset: chartWidth < 600 ? 5 : 8 });
            hasFittedContentRef.current = true;
          }
          lastCandleRef.current = normalized.at(-1);
          setLastCandle(normalized.at(-1));
          setCandlesData(normalized);
          setChartError("");
        } catch (err) {
          console.error("Failed to setData on series (chart assertion). Dumping head/tail + attempting fallback:", err, {
            head: normalized.slice(0, 6),
            tail: normalized.slice(-6),
            length: normalized.length,
          });

          const lastChunk = normalized.slice(-200);
          try {
            candleSeriesRef.current.setData(lastChunk);
            if (!hasFittedContentRef.current && chartRef.current) {
              const timeScale = chartRef.current.timeScale();
              const chartWidth = containerRef.current?.clientWidth || window.innerWidth;
              const visibleBars = chartWidth < 600 ? 58 : 105;
              const lastIndex = lastChunk.length - 1;
              if (lastChunk.length > 1) {
                timeScale.setVisibleLogicalRange({
                  from: Math.max(0, lastIndex - visibleBars + 1),
                  to: lastIndex,
                });
              } else {
                timeScale.fitContent();
              }
              timeScale.applyOptions({ rightOffset: chartWidth < 600 ? 5 : 8 });
              hasFittedContentRef.current = true;
            }
            lastCandleRef.current = lastChunk.at(-1);
            setLastCandle(lastChunk.at(-1));
            setCandlesData(lastChunk);
            setChartError("");
          } catch (err2) {
            console.error("Fallback setData also failed:", err2);
            candleSeriesRef.current.setData([]);
            lastCandleRef.current = null;
            setLastCandle(null);
            setCandlesData([]);
            setChartError("Unable to render the chart data.");
          }
        }
      } catch (err) {
        console.error("Error loading candles:", err);
        if (cancelled) return;
        try {
          candleSeriesRef.current.setData([]);
        } catch (e) { }
        lastCandleRef.current = null;
        setLastCandle(null);
        setCandlesData([]);
        setChartError(requestErrorMessage(err, "Unable to load chart data."));
      } finally {
        if (!cancelled) {
          setLoading(false);
          clearTimeout(fadeTimeoutRef.current);
          fadeTimeoutRef.current = setTimeout(() => {
            if (!cancelled) setFade(false);
          }, 300);
        }
      }
    };

    try {
      candleSeriesRef.current.setData([]);
    } catch (e) { }
    lastCandleRef.current = null;
    setLastCandle(null);
    setCandlesData([]);
    loadCandles();

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(fadeTimeoutRef.current);
    };
  }, [symbol, marketType, interval, chartRetry]);


  useEffect(() => {
    latestStreamCandleRef.current = null;
  }, [marketType, symbol, interval]);

  // Binance provides authoritative OHLCV updates for the active crypto candle.
  // The stream is reconnected with bounded exponential backoff; after a reconnect
  // the REST history is refreshed once to fill any candles missed while offline.
  useEffect(() => {
    if (
      marketType !== "crypto"
      || !/^[A-Z0-9]{5,20}$/.test(String(symbol).toUpperCase())
      || !["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"].includes(interval)
    ) {
      streamConnectedRef.current = false;
      return undefined;
    }

    let stopped = false;
    let socket = null;
    let reconnectTimer = null;
    let attempts = 0;
    let connectedBefore = false;

    const scheduleReconnect = () => {
      if (stopped || reconnectTimer) return;
      const delay = Math.min(30000, 1000 * (2 ** Math.min(attempts, 5)));
      attempts += 1;
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const connect = () => {
      if (stopped) return;
      const streamName = `${String(symbol).toLowerCase()}@kline_${interval}`;
      try {
        socket = new WebSocket(`wss://stream.binance.com:9443/ws/${streamName}`);
      } catch (error) {
        streamConnectedRef.current = false;
        scheduleReconnect();
        return;
      }

      socket.addEventListener("open", () => {
        if (stopped) {
          socket.close();
          return;
        }
        streamConnectedRef.current = true;
        attempts = 0;
        if (connectedBefore) setChartRetry((retry) => retry + 1);
        connectedBefore = true;
      });

      socket.addEventListener("message", (event) => {
        if (stopped) return;
        try {
          const message = JSON.parse(event.data);
          const kline = message?.k;
          if (
            message?.e !== "kline"
            || message?.s !== String(symbol).toUpperCase()
            || kline?.i !== interval
          ) return;

          const candle = {
            time: Math.floor(Number(kline.t) / 1000),
            open: Number(kline.o),
            high: Number(kline.h),
            low: Number(kline.l),
            close: Number(kline.c),
            volume: Number(kline.v),
          };
          if (
            !Number.isFinite(candle.time)
            || ![candle.open, candle.high, candle.low, candle.close, candle.volume].every(Number.isFinite)
            || candle.open <= 0
            || candle.high <= 0
            || candle.low <= 0
            || candle.close <= 0
            || candle.volume < 0
            || candle.high < Math.max(candle.open, candle.close, candle.low)
            || candle.low > Math.min(candle.open, candle.close, candle.high)
          ) return;

          latestStreamCandleRef.current = candle;
          publishLiveCandleRef.current?.(candle);
        } catch (error) {
          console.warn("Ignoring malformed Binance kline event.");
        }
      });

      socket.addEventListener("error", () => {
        try {
          socket?.close();
        } catch {
          scheduleReconnect();
        }
      });

      socket.addEventListener("close", () => {
        streamConnectedRef.current = false;
        scheduleReconnect();
      });
    };

    connect();
    return () => {
      stopped = true;
      streamConnectedRef.current = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (socket) {
        try {
          socket.close(1000, "Market selection changed");
        } catch {
          // The socket may already be closed by the browser.
        }
      }
    };
  }, [marketType, symbol, interval]);

  // Twelve Data's price endpoint already feeds the dashboard. Apply those fresh
  // quotes to the active forex candle (and use them as a crypto fallback while
  // Binance's stream is unavailable) without exposing provider credentials.
  useEffect(() => {
    if (marketType === "crypto" && streamConnectedRef.current) return;
    const price = Number(latestPrice);
    const current = lastCandleRef.current;
    if (!Number.isFinite(price) || price <= 0) return;

    let periodStart;
    try {
      periodStart = getCandleOpenTime(
        Date.now(),
        interval,
        marketType === "forex" ? forexTimezone : "UTC",
      );
    } catch (error) {
      console.warn("Unable to determine the active candle interval:", error);
      return;
    }
    if (current && periodStart < current.time) return;

    const startsNewPeriod = !current || periodStart > current.time;
    if (
      !startsNewPeriod
      && current.close === price
      && current.high >= price
      && current.low <= price
    ) return;

    const next = !startsNewPeriod
      ? {
          ...current,
          high: Math.max(current.high, price),
          low: Math.min(current.low, price),
          close: price,
        }
      : {
          time: periodStart,
          open: price,
          high: price,
          low: price,
          close: price,
          ...(marketType === "crypto" ? { volume: 0 } : {}),
        };

    if (startsNewPeriod && marketType === "forex") {
      const periodKey = `${marketType}:${symbol}:${interval}:${periodStart}`;
      if (requestedPeriodRef.current !== periodKey) {
        requestedPeriodRef.current = periodKey;
        if (periodRefreshTimerRef.current) window.clearTimeout(periodRefreshTimerRef.current);
        // Wait for the backend's candle cache to expire before refreshing the
        // official OHLC values for the newly opened forex period.
        periodRefreshTimerRef.current = window.setTimeout(() => {
          periodRefreshTimerRef.current = null;
          setChartRetry((retry) => retry + 1);
        }, 35000);
      }
    }

    publishLiveCandleRef.current?.(next);
  }, [latestPrice, interval, marketType, forexTimezone, symbol, lastCandle]);

  useEffect(() => {
    requestedPeriodRef.current = "";
    if (periodRefreshTimerRef.current) {
      window.clearTimeout(periodRefreshTimerRef.current);
      periodRefreshTimerRef.current = null;
    }
    return () => {
      if (periodRefreshTimerRef.current) {
        window.clearTimeout(periodRefreshTimerRef.current);
        periodRefreshTimerRef.current = null;
      }
    };
  }, [symbol, interval, marketType]);

  // -----------------------------------------------------------------------
  // When candlesData or chart become available, ensure drawings are projected
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!chartRef.current || !candleSeriesRef.current) return;
    setDrawings((prev) => {
      const needProjection = prev.some(d => !(Number.isFinite(d.startX) && Number.isFinite(d.startY) && Number.isFinite(d.endX) && Number.isFinite(d.endY)));
      if (!needProjection) return prev;
      isRestoringRef.current = true;
      const projected = projectDrawingsToPixels(prev);
      clearTimeout(restoringTimeoutRef.current);
      restoringTimeoutRef.current = setTimeout(() => { isRestoringRef.current = false; }, 300);
      return projected;
    });
  }, [candlesData]);


  const priceColor = lastCandle
    ? lastCandle.close >= lastCandle.open
      ? "text-green-400"
      : "text-red-400"
    : "text-gray-400";

  const removeDrawing = (id) => {
    setDrawings((prev) => {
      const next = prev.filter((d) => d.id !== id);
      persistDrawings(next);
      return next;
    });
    if (selectedId === id) setSelectedId(null);
  };

  const clearAllDrawings = () => {
    setDrawings([]);
    try {
      localStorage.removeItem(storageKey());
    } catch (e) {
      console.warn("Failed to remove drawings from storage:", e);
    }
    setSelectedId(null);
  };

  useEffect(() => {
    persistDrawings(drawings);
  }, [drawings, symbol, interval, marketType]);

  useEffect(() => {
    const onStorage = (e) => {
      if (!e.key) return;
      if (e.key !== storageKey()) return;
      try {
        const parsed = JSON.parse(e.newValue);
        if (!parsed) return;
        const loaded = parsed.drawings ?? [];
        if (chartRef.current && candleSeriesRef.current) {
          const mapped = projectDrawingsToPixels(loaded);
          setDrawings(mapped);
        } else {
          setDrawings(loaded.map((d) => ({ ...d, startX: d.startX ?? null, startY: d.startY ?? null, endX: d.endX ?? null, endY: d.endY ?? null })));
        }
      } catch (err) {
        console.warn("storage event parse failed:", err);
      }
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [symbol, interval, marketType]);

  useEffect(() => {
    const onBackgroundClick = (e) => {
      if (isDrawingRef.current) return;
      if (editingRef.current && editingRef.current.id) return;
      if (svgRef.current?.contains(e.target)) return;
      setSelectedId(null);
    };
    window.addEventListener("click", onBackgroundClick);
    return () => window.removeEventListener("click", onBackgroundClick);
  }, []);

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------
  return (
    <section
      className={`tv-chart-shell relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#0b121b] shadow-[0_18px_60px_rgba(0,0,0,0.18)] transition-opacity duration-300 ${fade ? "opacity-70" : "opacity-100"}`}
    >
      <IndicatorModal
        isOpen={showIndicatorModal}
        onClose={() => setShowIndicatorModal(false)}
        onSelect={addIndicator}
        marketType={marketType}
      />

      <header className="tv-chart-header shrink-0 border-b border-white/[0.06] bg-[#0d1722] px-3 py-3 sm:px-4">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-300">
                <FaChartLine aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <h2 className="truncate text-sm font-semibold tracking-wide text-white sm:text-base">{symbol}</h2>
                  <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">{marketType}</span>
                </div>
                <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-slate-500">{interval} timeframe</p>
              </div>
            </div>

            <div className="tv-chart-stats grid w-full grid-cols-2 gap-2 sm:w-auto sm:min-w-[300px]">
              <div className="tv-chart-stat rounded-lg border border-white/[0.055] bg-[#080e15] px-3 py-2">
                <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Last close</p>
                <div className={`mt-1 truncate font-mono text-xs font-semibold tabular-nums ${priceColor}`}>
                  {loading ? "Loading..." : chartError ? "Unavailable" : lastCandle ? formatChartPrice(lastCandle.close) : "—"}
                </div>
              </div>
              <div className="tv-chart-stat rounded-lg border border-white/[0.055] bg-[#080e15] px-3 py-2">
                <p className="text-[9px] uppercase tracking-[0.14em] text-slate-600">Live price</p>
                <div className="mt-1 truncate font-mono text-xs font-semibold tabular-nums text-emerald-400">
                  {latestPriceLoading && latestPrice == null ? "Loading..." : latestPrice != null ? formatChartPrice(latestPrice) : latestPriceError ? "Unavailable" : "—"}
                </div>
                {latestPriceFetchedAt && (
                  <p className="mt-1 text-[9px] text-slate-600">
                    Retrieved {new Date(latestPriceFetchedAt).toLocaleTimeString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          {(chartError || latestPriceError) && (
            <div className="flex flex-col gap-2 rounded-lg border border-rose-400/15 bg-rose-400/[0.05] px-3 py-2 text-[11px] text-rose-200" role="alert" aria-live="polite">
              <div className="flex flex-col gap-1">
                {chartError && <p className="min-w-0 break-words">Chart: {chartError}</p>}
                {latestPriceError && <p className="min-w-0 break-words">Live price: {latestPriceError}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {chartError && <button type="button" onClick={() => setChartRetry((retry) => retry + 1)} className="rounded-md border border-rose-300/20 px-2 py-1.5 hover:bg-rose-300/10">Retry chart</button>}
                {latestPriceError && <button type="button" onClick={onRetryLatestPrice} className="rounded-md border border-rose-300/20 px-2 py-1.5 hover:bg-rose-300/10">Retry price</button>}
              </div>
            </div>
          )}

          <div className="tv-chart-toolbar-row flex min-w-0 flex-col gap-2 border-t border-white/[0.06] pt-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="tv-chart-tools-scroll min-w-0 overflow-x-auto pb-0.5">
              <ChartToolbar activeTool={activeTool} onSelectTool={setActiveTool} />
            </div>
            <div className="tv-chart-actions flex min-w-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowIndicatorModal(true)}
                className="min-h-9 rounded-lg bg-sky-500 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
              >
                + Indicator
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={(event) => {
                    if (showManageIndicators) {
                      setShowManageIndicators(false);
                      setMenuPosition(null);
                    } else {
                      setShowManageDrawings(false);
                      setShowManageIndicators(true);
                      positionManagementMenu(event, 360);
                    }
                  }}
                  className="min-h-9 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                  aria-expanded={showManageIndicators}
                  aria-controls="manage-indicators-menu"
                >
                  Indicators <span className="ml-1 text-slate-500">{activeIndicators.length}</span>
                </button>
                {showManageIndicators && (
                  <div
                    id="manage-indicators-menu"
                    role="region"
                    aria-label="Manage indicators"
                    className="rounded-xl border border-white/[0.1] bg-[#0c1520] p-3 text-xs text-slate-200 shadow-2xl shadow-black/60"
                    style={{
                      position: menuPosition ? "fixed" : "absolute",
                      top: menuPosition?.top ?? "100%",
                      right: menuPosition?.right ?? 0,
                      marginTop: menuPosition ? 0 : "8px",
                      width: menuPosition?.width ?? "min(360px, calc(100vw - 32px))",
                      maxHeight: "min(380px, calc(100dvh - 120px))",
                      overflowY: "auto",
                      zIndex: 10002,
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <strong className="text-xs font-semibold text-white">Active indicators</strong>
                      <button type="button" onClick={() => { setShowManageIndicators(false); setMenuPosition(null); }} className="rounded-md px-2 py-1 text-[10px] text-slate-500 hover:bg-white/[0.06] hover:text-white">Close</button>
                    </div>
                    {activeIndicators.length === 0 && <div className="rounded-lg border border-dashed border-white/[0.08] p-3 text-center text-[11px] text-slate-500">No indicators added yet</div>}
                    <div className="flex flex-col gap-2">
                      {activeIndicators.map((indicator) => {
                        const fields = INDICATOR_PARAMETER_FIELDS[indicator.id] || [];
                        return (
                          <div key={indicator.id} className="rounded-lg border border-white/[0.05] bg-white/[0.025] p-2.5">
                            <div className="flex min-w-0 items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="truncate text-[11px] font-semibold text-slate-200">{indicator.name}</div>
                                <div className="mt-0.5 truncate text-[10px] text-slate-500">{indicator.description || indicator.id}</div>
                              </div>
                              <button type="button" onClick={() => { try { removeIndicator(indicator.id); } catch (error) { console.warn(error); } }} className="shrink-0 rounded-md px-2 py-1.5 text-[10px] font-medium text-rose-300 hover:bg-rose-400/10">Remove</button>
                            </div>
                            {fields.length > 0 && (
                              <div className="mt-2 grid grid-cols-2 gap-2">
                                {fields.map((field) => (
                                  <label key={field.key} className="flex min-w-0 flex-col gap-1 text-[10px] text-slate-400">
                                    <span>{field.label}</span>
                                    <input
                                      type="number"
                                      inputMode="decimal"
                                      min={field.min}
                                      max={field.max}
                                      step={field.step}
                                      value={indicator.defaultParams?.[field.key] ?? field.defaultValue}
                                      onChange={(event) => changeIndicatorParameter(indicator.id, field.key, event.target.value)}
                                      className="w-full min-w-0 rounded-md border border-white/[0.08] bg-[#080e15] px-2 py-1.5 font-mono text-[11px] text-slate-100 outline-none focus:border-sky-400/40 focus:ring-1 focus:ring-sky-400/20"
                                    />
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={(event) => {
                    if (showManageDrawings) {
                      setShowManageDrawings(false);
                      setMenuPosition(null);
                    } else {
                      setShowManageIndicators(false);
                      setShowManageDrawings(true);
                      positionManagementMenu(event, 320);
                    }
                  }}
                  className="min-h-9 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
                  aria-expanded={showManageDrawings}
                  aria-controls="manage-drawings-menu"
                >
                  Drawings <span className="ml-1 text-slate-500">{drawings.length}</span>
                </button>
                {showManageDrawings && (
                  <div
                    id="manage-drawings-menu"
                    role="region"
                    aria-label="Manage drawings"
                    className="rounded-xl border border-white/[0.1] bg-[#0c1520] p-3 text-xs text-slate-200 shadow-2xl shadow-black/60"
                    style={{
                      position: menuPosition ? "fixed" : "absolute",
                      top: menuPosition?.top ?? "100%",
                      right: menuPosition?.right ?? 0,
                      marginTop: menuPosition ? 0 : "8px",
                      width: menuPosition?.width ?? "min(320px, calc(100vw - 32px))",
                      maxHeight: "min(380px, calc(100dvh - 120px))",
                      overflowY: "auto",
                      zIndex: 10002,
                    }}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <strong className="text-xs font-semibold text-white">Saved drawings</strong>
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={clearAllDrawings} className="rounded-md px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-400/10">Clear all</button>
                        <button type="button" onClick={() => { setShowManageDrawings(false); setMenuPosition(null); }} className="rounded-md px-2 py-1 text-[10px] text-slate-500 hover:bg-white/[0.06] hover:text-white">Close</button>
                      </div>
                    </div>
                    {drawings.length === 0 && <div className="rounded-lg border border-dashed border-white/[0.08] p-3 text-center text-[11px] text-slate-500">No drawings saved</div>}
                    <div className="flex flex-col gap-1.5">
                      {drawings.map((drawing) => (
                        <div key={drawing.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-white/[0.05] bg-white/[0.025] p-2.5">
                          <div className="min-w-0">
                            <div className="truncate text-[11px] font-semibold text-slate-200">{drawing.type}</div>
                            <div className="mt-0.5 truncate font-mono text-[9px] text-slate-600">ID: {drawing.id}</div>
                          </div>
                          <button type="button" onClick={() => removeDrawing(drawing.id)} className="shrink-0 rounded-md px-2 py-1.5 text-[10px] font-medium text-rose-300 hover:bg-rose-400/10">Remove</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* The price chart owns the main space; indicator panes live in their own dock below it. */}
      <div className="tv-chart-main flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-hidden p-2 sm:gap-3 sm:p-3">
        <div className="tv-chart-plot relative flex min-h-0 min-w-0 flex-1 overflow-hidden rounded-xl border border-white/[0.055] bg-[#080e15]">
          <div ref={containerRef} className="tv-chart-canvas absolute inset-0 min-w-0" />
          <svg
            ref={svgRef}
            className="tv-chart-draw-layer absolute inset-0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            style={{ zIndex: 20, pointerEvents: activeTool ? "auto" : "none", cursor: activeTool ? "crosshair" : undefined, touchAction: activeTool ? "none" : "pan-y" }}
          >
            {activeTool && (
              <rect x="0" y="0" width="100%" height="100%" fill="transparent" style={{ pointerEvents: "all" }} />
            )}
            <DrawingOverlay
              drawings={drawings}
              currentDrawing={currentDrawing}
              selectedId={selectedId}
              chartSize={getChartInnerSize()}
              isDrawingRef={isDrawingRef}
              setSelectedId={setSelectedId}
              beginEdit={beginEdit}
            />
          </svg>
        </div>
        <div
          ref={indicatorDockRef}
          className="tv-chart-indicators"
          aria-label="Indicator charts"
        />
      </div>
    </section>
  );
}
