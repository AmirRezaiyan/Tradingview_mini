import React, { useEffect, useRef, useState } from "react";
import { createChart } from "lightweight-charts";
import api from "../api/api";
import ChartToolbar from "./ChartToolbar";
// import IndicatorModal from "./IndicatorModal";
import {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateMACD,
  calculateBollingerBands,
  calculateVWAP,
  calculateStochastic,
} from "./indicators";
import { sameDrawingCoordinates } from "./drawingUtils";
import {
  INDICATOR_PARAMETER_FIELDS,
  updateIndicatorParameters,
} from "./indicatorParams";

// اگر IndicatorModal فایل جداگانه ندارید، از این استفاده کنید:
import { FaChartLine, FaTimes, FaSearch } from "react-icons/fa";
import "./ChartContainer.css";

const indicatorsList = [
  {
    id: "rsi",
    name: "RSI",
    description: "Relative Strength Index",
    type: "momentum",
    defaultParams: { period: 14 },
    tags: ["momentum", "oscillator"],
  },
  {
    id: "macd",
    name: "MACD",
    description: "Moving Average Convergence Divergence",
    type: "trend",
    defaultParams: { fast: 12, slow: 26, signal: 9 },
    tags: ["trend", "histogram"],
  },
  {
    id: "ema",
    name: "EMA",
    description: "Exponential Moving Average",
    type: "trend",
    defaultParams: { period: 20 },
    tags: ["moving average", "trend"],
  },
  {
    id: "sma",
    name: "SMA",
    description: "Simple Moving Average",
    type: "trend",
    defaultParams: { period: 20 },
    tags: ["moving average", "trend"],
  },
  {
    id: "bollinger",
    name: "Bollinger Bands",
    description: "Volatility bands around a moving average",
    type: "volatility",
    defaultParams: { period: 20, stdDev: 2 },
    tags: ["volatility", "bands", "standard deviation"],
  },
  {
    id: "vwap",
    name: "VWAP",
    description: "Volume Weighted Average Price",
    type: "volume",
    defaultParams: {},
    tags: ["volume", "weighted average", "session"],
  },
  {
    id: "stochastic",
    name: "Stochastic",
    description: "Stochastic Oscillator",
    type: "momentum",
    defaultParams: { kPeriod: 14, dPeriod: 3 },
    tags: ["momentum", "oscillator", "%k", "%d"],
  },
];

// کامپوننت IndicatorModal به صورت inline
function IndicatorModal({ isOpen, onClose }) {
  const [search, setSearch] = useState("");
  const [filtered, setFiltered] = useState(indicatorsList);

  useEffect(() => {
    const q = (search || "").trim().toLowerCase();
    if (!q) {
      setFiltered(indicatorsList);
      return;
    }
    setFiltered(
      indicatorsList.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.description && i.description.toLowerCase().includes(q)) ||
          (i.tags && i.tags.join(" ").toLowerCase().includes(q)) ||
          (i.id && i.id.toLowerCase().includes(q))
      )
    );
  }, [search]);
  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  const choose = (ind) => {
    console.log("✅ Indicator selected from modal:", ind);
    const detail = { indicator: ind };
    window.dispatchEvent(new CustomEvent('tvmini:add:indicator', { detail }));
    if (typeof onClose === "function") onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && typeof onClose === "function") {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c1520] shadow-2xl shadow-black/60">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.07] bg-[#0d1722] p-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <FaChartLine className="text-blue-400" /> Indicators
          </h2>
          <button
            onClick={() => { if (typeof onClose === "function") onClose(); }}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-400/10 hover:text-rose-200"
            title="بستن"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-4">
          <div className="relative mb-4">
            <FaSearch className="absolute left-3 top-3.5 text-gray-400 w-4 h-4" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search RSI, MACD, EMA, Bollinger Bands, VWAP, Stochastic..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#080e15] py-3 pl-10 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-400/40 focus:ring-2 focus:ring-sky-400/10"
            />
          </div>
        </div>

        <div className="max-h-[min(60vh,520px)] overflow-y-auto border-t border-white/[0.07]">
          {filtered.length > 0 ? (
            filtered.map((ind) => (
              <button
                key={ind.id || ind.name}
                onClick={() => choose(ind)}
                className="flex w-full flex-col justify-start border-b border-white/[0.055] px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-white/[0.04]"
              >
                <div className="flex items-center justify-between w-full">
                  <div className="text-sm font-medium text-gray-100">{ind.name}</div>
                  <div className="text-xs text-blue-400 bg-blue-900/30 px-2 py-0.5 rounded-full">{ind.type}</div>
                </div>
                <div className="text-xs text-gray-400 mt-1">{ind.description}</div>
              </button>
            ))
          ) : (
            <div className="p-4 text-center text-gray-500">اندیکاتور منطبق پیدا نشد.</div>
          )}
        </div>
      </div>
    </div>
  );
}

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

const resizeIndicatorPanel = (container, chart) => {
  if (!container?.isConnected || !chart) return;
  try {
    const width = container.clientWidth || container.offsetWidth || 600;
    const height = container.clientHeight || container.offsetHeight || 150;
    chart.resize(width, height);
  } catch (error) {
    console.warn("Indicator chart resize failed:", error);
  }
};

const registerResizeObserverForPanel = (container, chart) => {
  if (!container || !chart || typeof ResizeObserver === "undefined") return;

  try {
    const observer = new ResizeObserver(() => resizeIndicatorPanel(container, chart));
    observer.observe(container);
    return observer;
  } catch (error) {
    console.warn("Indicator chart resize observer failed:", error);
  }
};

function disposeIndicatorPane(panel) {
  if (!panel) return;
  try { panel.resizeObserver?.disconnect(); } catch (error) { console.warn("Indicator resize observer cleanup failed:", error); }
  try { panel.chart?.remove(); } catch (error) { console.warn("Indicator chart cleanup failed:", error); }
  try { panel.container?.remove(); } catch (error) { console.warn("Indicator container cleanup failed:", error); }
}

function syncIndicatorInitial(mainChart, panelChart, panelContainer) {
  resizeIndicatorPanel(panelContainer, panelChart);
  try {
    const range = mainChart?.timeScale().getVisibleLogicalRange();
    if (range) panelChart?.timeScale().setVisibleLogicalRange(range);
  } catch (error) {
    console.warn("Indicator time-range sync failed:", error);
  }
}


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

function requestErrorMessage(error, fallback) {
  const message = error?.response?.data?.error || error?.response?.data?.detail || error?.message;
  return typeof message === "string" && message.trim() ? message : fallback;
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
  const [loading, setLoading] = useState(false);
  const [chartError, setChartError] = useState("");
  const [chartRetry, setChartRetry] = useState(0);
  const hasFittedContentRef = useRef(false);
  const [fade, setFade] = useState(false);
  const fadeTimeoutRef = useRef(null);
  const restoringTimeoutRef = useRef(null);

  const [activeTool, setActiveTool] = useState(null);
  const [drawings, setDrawings] = useState([]);
  const [currentDrawing, setCurrentDrawing] = useState(null);
  const [showIndicatorModal, setShowIndicatorModal] = useState(false);
  const setActiveIndicators = onActiveIndicatorsChange;
  const [candlesData, setCandlesData] = useState([]);
  const isDrawingRef = useRef(false);
  const drawingMovedRef = useRef(false);
  const drawingPhaseRef = useRef("idle");
  const cancelDrawingOperationRef = useRef(null);
  const indicatorSeriesRef = useRef({});
  const [showManageDrawings, setShowManageDrawings] = useState(false);
  const [showManageIndicators, setShowManageIndicators] = useState(false);
  const [menuPosition, setMenuPosition] = useState(null);

  const interactionDisabledRef = useRef(false);

  const indicatorsPanelsRef = useRef({});          // store { id: { chart, container } }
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

  // -----------------------------------------------------------------------
  // Toolbar event handling
  // -----------------------------------------------------------------------
  useEffect(() => {
    const handleToolSelect = (e) => {
      const tool = e.detail?.tool ?? null;
      console.log("🔧 Tool selected:", tool);
      if (tool === "eraser") {
        setShowManageDrawings(true);
        setActiveTool(null);
        return;
      }
      if (isDrawingRef.current) {
        isDrawingRef.current = false;
        drawingMovedRef.current = false;
        drawingPhaseRef.current = "idle";
        drawingStateRef.current.currentDrawing = null;
        setCurrentDrawing(null);
        setChartInteraction(true);
      }
      setActiveTool(tool);
      if (!tool) {
        isDrawingRef.current = false;
        drawingMovedRef.current = false;
        drawingPhaseRef.current = "idle";
        setCurrentDrawing(null);
        setChartInteraction(true);
      }
    };

    window.addEventListener("tvmini:tool:selected", handleToolSelect);
    window.addEventListener("tvmini:toolSelected", handleToolSelect);
    window.addEventListener("tvmini:tool", handleToolSelect);

    return () => {
      window.removeEventListener("tvmini:tool:selected", handleToolSelect);
      window.removeEventListener("tvmini:toolSelected", handleToolSelect);
      window.removeEventListener("tvmini:tool", handleToolSelect);
    };
  }, []);

  // -----------------------------------------------------------------------
  // Indicator add handling
  // -----------------------------------------------------------------------
  useEffect(() => {
    const handleAddIndicator = (e) => {
      const indicator = e.detail?.indicator;
      if (!indicator) return;
      console.log("📊 Indicator selected:", indicator);
      setActiveIndicators((prev) => prev.some((item) => item.id === indicator.id)
        ? prev
        : [...prev, indicator]);
    };

    window.addEventListener("tvmini:add:indicator", handleAddIndicator);
    window.addEventListener("tvmini:indicator:add", handleAddIndicator);
    window.addEventListener("tvmini:indicator:selected", handleAddIndicator);
    window.addEventListener("tvmini:indicator", handleAddIndicator);

    return () => {
      window.removeEventListener("tvmini:add:indicator", handleAddIndicator);
      window.removeEventListener("tvmini:indicator:add", handleAddIndicator);
      window.removeEventListener("tvmini:indicator:selected", handleAddIndicator);
      window.removeEventListener("tvmini:indicator", handleAddIndicator);
    };
  }, []);

  // -----------------------------------------------------------------------
  // Indicator calculation & display (با پشتیبانی کامل RSI و MACD در پنل جداگانه)
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!chartRef.current) return;

    const activeOverlayKeys = new Set();
    activeIndicators.forEach((indicator) => {
      if (indicator.id === "sma" || indicator.id === "ema") {
        const period = indicator.defaultParams?.period || 20;
        activeOverlayKeys.add(`${indicator.id}_${period}`);
      }
      if (indicator.id === "bollinger") {
        const period = indicator.defaultParams?.period || 20;
        const stdDev = indicator.defaultParams?.stdDev ?? 2;
        activeOverlayKeys.add(`bollinger_upper_${period}_${stdDev}`);
        activeOverlayKeys.add(`bollinger_middle_${period}_${stdDev}`);
        activeOverlayKeys.add(`bollinger_lower_${period}_${stdDev}`);
      }
      if (indicator.id === "vwap") {
        activeOverlayKeys.add("vwap");
      }
    });

    Object.keys(indicatorSeriesRef.current).forEach((key) => {
      if (activeOverlayKeys.has(key)) return;
      try {
        chartRef.current.removeSeries(indicatorSeriesRef.current[key]);
      } catch (e) {
        console.warn("Error removing series:", e);
      }
      delete indicatorSeriesRef.current[key];
    });

    activeIndicators.forEach((indicator) => {
      try {
        let data = [];
        let series = null;

        switch (indicator.id) {
          case "sma": {
            const period = indicator.defaultParams?.period || 20;
            data = calculateSMA(candlesData, period);
            series = indicatorSeriesRef.current[`sma_${period}`];
            if (!series && data.length) {
              series = chartRef.current.addLineSeries({
                color: "#2962FF",
                lineWidth: 2,
                title: `SMA(${period})`,
                lastValueVisible: true,
                priceLineVisible: false,
              });
              indicatorSeriesRef.current[`sma_${period}`] = series;
            }
            if (series) series.setData(data);
            break;
          }

          case "ema": {
            const period = indicator.defaultParams?.period || 20;
            data = calculateEMA(candlesData, period);
            series = indicatorSeriesRef.current[`ema_${period}`];
            if (!series && data.length) {
              series = chartRef.current.addLineSeries({
                color: "#FF6D00",
                lineWidth: 2,
                title: `EMA(${period})`,
                lastValueVisible: true,
                priceLineVisible: false,
              });
              indicatorSeriesRef.current[`ema_${period}`] = series;
            }
            if (series) series.setData(data);
            break;
          }


          case "bollinger": {
            const period = indicator.defaultParams?.period || 20;
            const stdDev = indicator.defaultParams?.stdDev ?? 2;
            const bands = calculateBollingerBands(candlesData, period, stdDev);
            const definitions = [
              ["upper", bands.upper, "#64748b"],
              ["middle", bands.middle, "#38bdf8"],
              ["lower", bands.lower, "#64748b"],
            ];

            definitions.forEach(([band, values, color]) => {
              const key = `bollinger_${band}_${period}_${stdDev}`;
              let bandSeries = indicatorSeriesRef.current[key];
              if (!bandSeries && values.length) {
                bandSeries = chartRef.current.addLineSeries({
                  color,
                  lineWidth: band === "middle" ? 2 : 1,
                  lineStyle: band === "middle" ? 0 : 2,
                  title: `BB ${band} (${period}, ${stdDev})`,
                  lastValueVisible: false,
                  priceLineVisible: false,
                });
                indicatorSeriesRef.current[key] = bandSeries;
              }
              if (bandSeries) bandSeries.setData(values);
            });
            break;
          }

          case "vwap": {
            const data = calculateVWAP(candlesData);
            let vwapSeries = indicatorSeriesRef.current.vwap;
            if (!vwapSeries && data.length) {
              vwapSeries = chartRef.current.addLineSeries({
                color: "#fbbf24",
                lineWidth: 2,
                title: "VWAP (UTC session)",
                lastValueVisible: true,
                priceLineVisible: false,
              });
              indicatorSeriesRef.current.vwap = vwapSeries;
            }
            if (vwapSeries) vwapSeries.setData(data);
            break;
          }

          case "rsi": {
            const period = indicator.defaultParams?.period || 14;
            data = calculateRSI(candlesData, period);
            const rsiSafeData = Array.isArray(data) ? data : (data && Array.isArray(data.values) ? data.values : Object.values(data || {}));
            const existingPanel = indicatorsPanelsRef.current.rsi;
            if (existingPanel) {
              existingPanel.series.value.setData(rsiSafeData);
              const thresholdData = rsiSafeData.map((point) => ({ time: point.time, value: 70 }));
              const oversoldData = rsiSafeData.map((point) => ({ time: point.time, value: 30 }));
              existingPanel.series.overbought.setData(thresholdData);
              existingPanel.series.oversold.setData(oversoldData);
              const lastPoint = rsiSafeData.at(-1);
              const lastValue = lastPoint ? (lastPoint.value ?? lastPoint.v ?? lastPoint.y ?? lastPoint.close ?? null) : null;
              const legend = existingPanel.container.querySelector('.indicator-legend');
              if (legend) legend.innerHTML = `RSI(${period}) <span style="color:#9C27B0; margin-left:8px">${(lastValue != null && !isNaN(lastValue)) ? Number(lastValue).toFixed(2) : '–'}</span>`;
              break;
            }
            if (!rsiSafeData.length) break;

            // Mount RSI in the dedicated indicator dock, never in the price-chart viewport.
            const panelsParent = indicatorDockRef.current;
            if (!panelsParent) {
              console.warn("Indicator dock is not available; RSI panel was not mounted.");
              break;
            }

            const rsiContainer = document.createElement('div');
            rsiContainer.id = 'rsi-chart-container';
            Object.assign(rsiContainer.style, {
              width: '100%',
              height: '160px',
              border: '1px solid #262b33',
              borderRadius: '8px',
              backgroundColor: '#0b0f14',
              position: 'relative',
              overflow: 'hidden',
              flex: '0 0 160px'
            });
            rsiContainer.classList.add('indicator-panel');
            panelsParent.appendChild(rsiContainer);

            // create chart
            const rsiChart = createChart(rsiContainer, {
              width: rsiContainer.clientWidth || 600,
              height: 150,
              layout: { background: { color: "#0b0f14" }, textColor: "#d1d5db" },
              rightPriceScale: { borderColor: "#262b33", scaleMargins: { top: 0.1, bottom: 0.1 } },
              timeScale: { borderColor: "#262b33", timeVisible: true, visible: false },
              grid: { vertLines: { color: "#1e232a" }, horzLines: { color: "#1e232a" } },
              crosshair: { mode: 0, vertLine: { width: 1, color: "#888", style: 2 }, horzLine: { color: "#888", style: 2 } },
            });

            const rsiSeries = rsiChart.addLineSeries({
              color: "#9C27B0",
              lineWidth: 2,
              title: `RSI(${period})`,
              lastValueVisible: false, // we show legend instead
              priceLineVisible: false,
            });

            try { rsiSeries.setData(Array.isArray(rsiSafeData) ? rsiSafeData : []); } catch (e) { console.warn('rsiSeries.setData failed', e); }

            // overbought/oversold lines (70/30)
            const overboughtLine = rsiChart.addLineSeries({ color: "rgba(255,82,82,0.45)", lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false });
            const oversoldLine = rsiChart.addLineSeries({ color: "rgba(76,175,80,0.25)", lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false });

            try {
              const obData = (Array.isArray(rsiSafeData) ? rsiSafeData : []).map(d => ({ time: d.time, value: 70 }));
              const osData = (Array.isArray(rsiSafeData) ? rsiSafeData : []).map(d => ({ time: d.time, value: 30 }));
              overboughtLine.setData(obData.length ? obData : []);
              oversoldLine.setData(osData.length ? osData : []);
            } catch (e) { console.warn('rsi threshold setData failed', e); }

            // legend (top-center) with current RSI value
            try {
              let legend = rsiContainer.querySelector('.indicator-legend');
              const lastPoint = (Array.isArray(rsiSafeData) && rsiSafeData.length) ? rsiSafeData[rsiSafeData.length - 1] : null;
              const lastVal = lastPoint ? (lastPoint.value ?? lastPoint.v ?? lastPoint.y ?? lastPoint.close ?? null) : null;
              if (!legend) {
                legend = document.createElement('div');
                legend.className = 'indicator-legend';
                legend.style.position = 'absolute';
                legend.style.top = '6px';
                legend.style.left = '50%';
                legend.style.transform = 'translateX(-50%)';
                legend.style.padding = '4px 8px';
                legend.style.fontSize = '12px';
                legend.style.color = '#d1d5db';
                legend.style.background = 'rgba(3,7,11,0.5)';
                legend.style.border = '1px solid rgba(255,255,255,0.03)';
                legend.style.borderRadius = '6px';
                legend.style.pointerEvents = 'none';
                legend.style.zIndex = 99;
                rsiContainer.appendChild(legend);
              }
              legend.innerHTML = `RSI(${period}) <span style="color:#9C27B0; margin-left:8px">${(lastVal != null && !isNaN(lastVal)) ? Number(lastVal).toFixed(2) : '–'}</span>`;
            } catch (e) { /* ignore legend failures */ }

            const rsiPanel = {
              chart: rsiChart,
              container: rsiContainer,
              series: { value: rsiSeries, overbought: overboughtLine, oversold: oversoldLine },
            };
            indicatorsPanelsRef.current.rsi = rsiPanel;
            rsiPanel.resizeObserver = registerResizeObserverForPanel(rsiContainer, rsiChart);
            resizeIndicatorPanel(rsiContainer, rsiChart);
            syncIndicatorInitial(chartRef.current, rsiChart, rsiContainer);

            console.log(`✅ RSI(${period}) chart created below main chart`);
            break;
          }



          case "stochastic": {
            const kPeriod = indicator.defaultParams?.kPeriod || 14;
            const dPeriod = indicator.defaultParams?.dPeriod || 3;
            const { k: kData, d: dData } = calculateStochastic(candlesData, kPeriod, dPeriod);
            const existingPanel = indicatorsPanelsRef.current.stochastic;

            if (existingPanel) {
              existingPanel.series.k.setData(kData);
              existingPanel.series.d.setData(dData);
              existingPanel.series.overbought.setData(kData.map((point) => ({ time: point.time, value: 80 })));
              existingPanel.series.oversold.setData(kData.map((point) => ({ time: point.time, value: 20 })));
              const lastK = kData.at(-1)?.value;
              const lastD = dData.at(-1)?.value;
              const legend = existingPanel.container.querySelector(".indicator-legend");
              if (legend) {
                legend.innerHTML = `Stochastic (${kPeriod}, ${dPeriod}) <span style="color:#38bdf8; margin-left:8px">K: ${lastK != null ? Number(lastK).toFixed(2) : "–"}</span><span style="color:#f59e0b; margin-left:8px">D: ${lastD != null ? Number(lastD).toFixed(2) : "–"}</span>`;
              }
              break;
            }
            if (!kData.length) break;

            const panelsParent = indicatorDockRef.current;
            if (!panelsParent) break;

            const stochContainer = document.createElement("div");
            stochContainer.id = "stochastic-chart-container";
            Object.assign(stochContainer.style, {
              width: "100%",
              height: "160px",
              border: "1px solid #262b33",
              borderRadius: "8px",
              backgroundColor: "#0b0f14",
              position: "relative",
              overflow: "hidden",
              flex: "0 0 160px",
            });
            stochContainer.classList.add("indicator-panel");
            panelsParent.appendChild(stochContainer);

            const stochChart = createChart(stochContainer, {
              width: stochContainer.clientWidth || 600,
              height: stochContainer.clientHeight || 160,
              layout: { background: { color: "#0b0f14" }, textColor: "#d1d5db" },
              rightPriceScale: { borderColor: "#262b33", scaleMargins: { top: 0.1, bottom: 0.1 } },
              timeScale: { borderColor: "#262b33", timeVisible: true, visible: false },
              grid: { vertLines: { color: "#1e232a" }, horzLines: { color: "#1e232a" } },
              crosshair: { mode: 0, vertLine: { width: 1, color: "#888", style: 2 }, horzLine: { color: "#888", style: 2 } },
            });

            const kSeries = stochChart.addLineSeries({
              color: "#38bdf8",
              lineWidth: 2,
              title: `%K (${kPeriod})`,
              lastValueVisible: false,
              priceLineVisible: false,
            });
            const dSeries = stochChart.addLineSeries({
              color: "#f59e0b",
              lineWidth: 2,
              title: `%D (${dPeriod})`,
              lastValueVisible: false,
              priceLineVisible: false,
            });
            const overboughtLine = stochChart.addLineSeries({
              color: "rgba(255,82,82,0.45)",
              lineWidth: 1,
              lineStyle: 2,
              lastValueVisible: false,
              priceLineVisible: false,
            });
            const oversoldLine = stochChart.addLineSeries({
              color: "rgba(76,175,80,0.25)",
              lineWidth: 1,
              lineStyle: 2,
              lastValueVisible: false,
              priceLineVisible: false,
            });

            kSeries.setData(kData);
            dSeries.setData(dData);
            overboughtLine.setData(kData.map((point) => ({ time: point.time, value: 80 })));
            oversoldLine.setData(kData.map((point) => ({ time: point.time, value: 20 })));

            const legend = document.createElement("div");
            legend.className = "indicator-legend";
            Object.assign(legend.style, {
              position: "absolute",
              top: "6px",
              left: "50%",
              transform: "translateX(-50%)",
              padding: "4px 8px",
              fontSize: "11px",
              color: "#d1d5db",
              background: "rgba(3,7,11,0.5)",
              border: "1px solid rgba(255,255,255,0.03)",
              borderRadius: "6px",
              pointerEvents: "none",
              zIndex: 99,
              whiteSpace: "nowrap",
            });
            legend.innerHTML = `Stochastic (${kPeriod}, ${dPeriod}) <span style="color:#38bdf8; margin-left:8px">K: ${Number(kData.at(-1).value).toFixed(2)}</span><span style="color:#f59e0b; margin-left:8px">D: ${dData.length ? Number(dData.at(-1).value).toFixed(2) : "–"}</span>`;
            stochContainer.appendChild(legend);

            const panel = {
              chart: stochChart,
              container: stochContainer,
              series: { k: kSeries, d: dSeries, overbought: overboughtLine, oversold: oversoldLine },
            };
            indicatorsPanelsRef.current.stochastic = panel;
            panel.resizeObserver = registerResizeObserverForPanel(stochContainer, stochChart);
            resizeIndicatorPanel(stochContainer, stochChart);
            syncIndicatorInitial(chartRef.current, stochChart, stochContainer);
            break;
          }

          case "macd": {
            const { fast = 12, slow = 26, signal = 9 } = indicator.defaultParams || {};
            data = calculateMACD(candlesData, fast, slow, signal);
            const updatedMacdArr = Array.isArray(data?.macd) ? data.macd : [];
            const updatedSignalArr = Array.isArray(data?.signal) ? data.signal : [];
            const histValues = Array.isArray(data?.histogram) ? data.histogram : [];
            const updatedHistArr = histValues.map((point) => ({
              ...point,
              color: point.value >= 0 ? 'rgba(38,166,154,0.6)' : 'rgba(239,83,80,0.6)',
            }));
            const existingPanel = indicatorsPanelsRef.current.macd;
            if (existingPanel) {
              existingPanel.series.histogram.setData(updatedHistArr);
              existingPanel.series.macd.setData(updatedMacdArr);
              existingPanel.series.signal.setData(updatedSignalArr);
              const lastMacd = updatedMacdArr.at(-1)?.value;
              const lastSignal = updatedSignalArr.at(-1)?.value;
              const lastHistogram = updatedHistArr.at(-1)?.value;
              const legend = existingPanel.container.querySelector('.indicator-legend');
              if (legend) legend.innerHTML = `
                <div style="font-weight:600">MACD ${fast} ${slow} close</div>
                <div style="color:#2b7cd3">MACD: ${lastMacd != null ? Number(lastMacd).toFixed(2) : '–'}</div>
                <div style="color:#ff9800">Signal: ${lastSignal != null ? Number(lastSignal).toFixed(2) : '–'}</div>
                <div style="color:${lastHistogram != null && lastHistogram >= 0 ? '#26a69a' : '#ef5350'}">Hist: ${lastHistogram != null ? Number(lastHistogram).toFixed(2) : '–'}</div>
              `;
              break;
            }
            if (candlesData.length < slow + signal) break;

            // Mount MACD in the dedicated indicator dock, below the price chart.
            const panelsParent = indicatorDockRef.current;
            if (!panelsParent) {
              console.warn("Indicator dock is not available; MACD panel was not mounted.");
              break;
            }

            const macdContainer = document.createElement('div');
            macdContainer.id = 'macd-chart-container';
            Object.assign(macdContainer.style, {
              width: '100%',
              height: '160px',
              border: '1px solid #262b33',
              borderRadius: '8px',
              backgroundColor: '#0b0f14',
              position: 'relative',
              overflow: 'hidden',
              flex: '0 0 160px'
            });
            macdContainer.classList.add('indicator-panel');
            panelsParent.appendChild(macdContainer);

            // create chart
            const macdChart = createChart(macdContainer, {
              width: macdContainer.clientWidth || 800,
              height: macdContainer.clientHeight || 180,
              layout: { background: { color: "#0b0f14" }, textColor: "#d1d5db" },
              rightPriceScale: { borderColor: "#262b33", scaleMargins: { top: 0.1, bottom: 0.1 } },
              timeScale: { borderColor: "#262b33", timeVisible: true, visible: false },
              grid: { vertLines: { color: "#1e232a" }, horzLines: { color: "#1e232a" } },
              crosshair: { mode: 0, vertLine: { width: 1, color: "#888", style: 2 }, horzLine: { color: "#888", style: 2 } },
            });

            // histogram + lines
            const histSeries = macdChart.addHistogramSeries({
              color: '#26a69a', // default, we'll use per-bar color
              priceFormat: { type: 'price', precision: 2, minMove: 0.01 },
              lastValueVisible: true,
              priceLineVisible: false,
              scaleMargins: { top: 0.2, bottom: 0.2 },
            });
            const macdLine = macdChart.addLineSeries({ color: "#2b7cd3", lineWidth: 2, title: "MACD", lastValueVisible: true, priceLineVisible: false });
            const signalLine = macdChart.addLineSeries({ color: "#ff9800", lineWidth: 2, title: "Signal", lastValueVisible: true, priceLineVisible: false });

            // normalize calculateMACD output
            const macdArr = [];
            const signalArr = [];
            const histArr = [];
            const timesForLegend = [];

            if (Array.isArray(data)) {
              data.forEach(d => {
                if (!d) return;
                const t = d.time ?? d.t ?? d.timestamp;
                // typical structure: {time, macd, signal, hist}
                if (d.macd !== undefined && d.macd !== null) macdArr.push({ time: t, value: d.macd });
                if (d.signal !== undefined && d.signal !== null) signalArr.push({ time: t, value: d.signal });
                if (d.hist !== undefined && d.hist !== null) histArr.push({ time: t, value: d.hist, color: d.hist >= 0 ? 'rgba(38,166,154,0.6)' : 'rgba(239,83,80,0.6)' });
                if (t) timesForLegend.push(t);
              });
            } else if (data && typeof data === 'object') {
              const histogram = data.histogram || data.hist;
              if (Array.isArray(data.macd) || Array.isArray(data.signal) || Array.isArray(histogram)) {
                const len = Math.max(data.macd?.length || 0, data.signal?.length || 0, histogram?.length || 0);
                for (let i = 0; i < len; i++) {
                  const m = data.macd && data.macd[i];
                  const s = data.signal && data.signal[i];
                  const h = histogram && histogram[i];
                  const t = (m && (m.time || m.timestamp)) || (s && (s.time || s.timestamp)) || (h && (h.time || h.timestamp)) || null;
                  if (m != null) {
                    const mv = (typeof m === 'object') ? (m.value ?? m.macd ?? m) : m;
                    if (t) macdArr.push({ time: t, value: mv });
                  }
                  if (s != null) {
                    const sv = (typeof s === 'object') ? (s.value ?? s.signal ?? s) : s;
                    if (t) signalArr.push({ time: t, value: sv });
                  }
                  if (h != null) {
                    const hv = (typeof h === 'object') ? (h.value ?? h.hist ?? h) : h;
                    if (t) histArr.push({ time: t, value: hv, color: hv >= 0 ? 'rgba(38,166,154,0.6)' : 'rgba(239,83,80,0.6)' });
                  }
                  if (t) timesForLegend.push(t);
                }
              } else {
                Object.keys(data).forEach(k => {
                  const v = data[k];
                  if (!v || typeof v !== 'object') return;
                  const t = v.time ?? v.t ?? k;
                  if (v.macd !== undefined && v.macd !== null) macdArr.push({ time: t, value: v.macd });
                  if (v.signal !== undefined && v.signal !== null) signalArr.push({ time: t, value: v.signal });
                  if (v.hist !== undefined && v.hist !== null) histArr.push({ time: t, value: v.hist, color: v.hist >= 0 ? 'rgba(38,166,154,0.6)' : 'rgba(239,83,80,0.6)' });
                  timesForLegend.push(t);
                });
              }
            }

            // apply data
            try { histSeries.setData(histArr.length ? histArr : []); } catch (e) { console.warn('histSeries.setData failed', e); }
            try { macdLine.setData(macdArr.length ? macdArr : []); } catch (e) { console.warn('macdLine.setData failed', e); }
            try { signalLine.setData(signalArr.length ? signalArr : []); } catch (e) { console.warn('signalLine.setData failed', e); }

            // legend box (top-left) showing latest MACD / Signal / Hist values
            // legend box (top-center) showing latest MACD / Signal / Hist values
            try {
              let legend = macdContainer.querySelector('.indicator-legend');
              const lastMacd = (macdArr.length ? macdArr[macdArr.length - 1].value : null);
              const lastSig = (signalArr.length ? signalArr[signalArr.length - 1].value : null);
              const lastHist = (histArr.length ? histArr[histArr.length - 1].value : null);
              if (!legend) {
                legend = document.createElement('div');
                legend.className = 'indicator-legend';
                legend.style.position = 'absolute';
                legend.style.top = '6px';
                legend.style.left = '50%';
                legend.style.transform = 'translateX(-50%)';
                legend.style.padding = '6px 10px';
                legend.style.fontSize = '12px';
                legend.style.color = '#d1d5db';
                legend.style.background = 'rgba(3,7,11,0.55)';
                legend.style.border = '1px solid rgba(255,255,255,0.03)';
                legend.style.borderRadius = '6px';
                legend.style.pointerEvents = 'none';
                legend.style.display = 'flex';
                legend.style.alignItems = 'center';
                legend.style.gap = '12px';
                legend.style.zIndex = 99;
                macdContainer.appendChild(legend);
              }
              legend.innerHTML = `
    <div style="font-weight:600">MACD ${fast} ${slow} close</div>
    <div style="color:#2b7cd3">MACD: ${(lastMacd != null && !isNaN(lastMacd)) ? Number(lastMacd).toFixed(2) : '–'}</div>
    <div style="color:#ff9800">Signal: ${(lastSig != null && !isNaN(lastSig)) ? Number(lastSig).toFixed(2) : '–'}</div>
    <div style="color:${(lastHist != null && lastHist >= 0) ? '#26a69a' : '#ef5350'}">Hist: ${(lastHist != null && !isNaN(lastHist)) ? Number(lastHist).toFixed(2) : '–'}</div>
  `;
            } catch (e) { /* ignore legend errors */ }


            const macdPanel = {
              chart: macdChart,
              container: macdContainer,
              series: { histogram: histSeries, macd: macdLine, signal: signalLine },
            };
            indicatorsPanelsRef.current.macd = macdPanel;
            macdPanel.resizeObserver = registerResizeObserverForPanel(macdContainer, macdChart);
            resizeIndicatorPanel(macdContainer, macdChart);
            syncIndicatorInitial(chartRef.current, macdChart, macdContainer);

            console.log(`✅ MACD(${fast},${slow},${signal}) chart created below main chart`);
            break;
          }


          default:
            console.log("⚠️ Indicator not implemented yet:", indicator.id);
        }
      } catch (err) {
        console.error("❌ Error adding indicator:", indicator.id, err);
      }
    });
  }, [activeIndicators, candlesData]);


  // -----------------------------
  // زمان‌بندی و سینک کردن پنل‌ها
  // -----------------------------
  // تابع حذف اندیکاتور
  const changeIndicatorParameter = (indicatorId, parameter, value) => {
    setActiveIndicators((previous) => previous.map((indicator) => (
      indicator.id === indicatorId
        ? updateIndicatorParameters(indicator, parameter, value)
        : indicator
    )));
  };

  const removeIndicator = (indicatorId) => {
    console.log("🗑️ Removing indicator:", indicatorId);

    // حذف از لیست فعال
    setActiveIndicators((prev) => prev.filter(ind => ind.id !== indicatorId));

    // Remove main-chart overlay series through the owning chart API.
    Object.keys(indicatorSeriesRef.current).forEach((key) => {
      if (key.startsWith(indicatorId)) {
        const item = indicatorSeriesRef.current[key];
        try {
          if (chartRef.current && item) chartRef.current.removeSeries(item);
        } catch (e) {
          console.warn('Error removing indicator series', key, e);
        }
        delete indicatorSeriesRef.current[key];
      }
    });

    const panel = indicatorsPanelsRef.current[indicatorId];
    if (panel) {
      disposeIndicatorPane(panel);
      delete indicatorsPanelsRef.current[indicatorId];
    }
  };

  useEffect(() => {
    const activePaneIds = new Set(activeIndicators
      .filter((indicator) => indicator.id === "rsi" || indicator.id === "macd" || indicator.id === "stochastic")
      .map((indicator) => indicator.id));

    Object.entries(indicatorsPanelsRef.current).forEach(([indicatorId, panel]) => {
      if (!activePaneIds.has(indicatorId)) {
        disposeIndicatorPane(panel);
        delete indicatorsPanelsRef.current[indicatorId];
      }
    });
  }, [activeIndicators]);


  // -----------------------------------------------------------------------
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
    window.dispatchEvent(new CustomEvent("tvmini:tool:selected", { detail: { tool } }));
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
  // -----------------------------------------------------------------------
  const renderDrawings = () => {
    const allDrawings = currentDrawing ? [...drawings, currentDrawing] : drawings;
    const inner = getChartInnerSize();
    const chartWidth = inner.width;
    const chartHeight = inner.height;
    const left = inner.left;
    const top = inner.top;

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

        console.log("🎯 Shape clicked:", drawing.id, drawing.type);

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
  };

  // -----------------------------------------------------------------------
  // Load candles
  // -----------------------------------------------------------------------
  useEffect(() => {
    if (!candleSeriesRef.current) return;
    let cancelled = false;
    hasFittedContentRef.current = false;
    setLoading(true);
    setFade(true);
    setChartError("");

    const loadCandles = async () => {
      try {
        const res =
          marketType === "crypto"
            ? await api.getCryptoKlines(symbol, interval, 500)
            : await api.getForexKlines(symbol, interval, 500);

        if (cancelled) return;
        const rawCandles = res?.data?.candles ?? res?.data?.data;
        if (!Array.isArray(rawCandles)) {
          throw new Error("The chart response did not contain a candle list.");
        }
        if (rawCandles.length === 0) {
          candleSeriesRef.current.setData([]);
          setLastCandle(null);
          setCandlesData([]);
          return;
        }

        const normalized = normalizeAndSortCandles(rawCandles);
        if (!normalized.length) {
          candleSeriesRef.current.setData([]);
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
            setLastCandle(lastChunk.at(-1));
            setCandlesData(lastChunk);
            setChartError("");
          } catch (err2) {
            console.error("Fallback setData also failed:", err2);
            candleSeriesRef.current.setData([]);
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
    setLastCandle(null);
    setCandlesData([]);
    loadCandles();

    return () => {
      cancelled = true;
      clearTimeout(fadeTimeoutRef.current);
    };
  }, [symbol, marketType, interval, chartRetry]);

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

  // تابع حذف اندیکاتور
  // const removeIndicator = (indicatorId) => {
  //   console.log("🗑️ Removing indicator:", indicatorId);

  //   // حذف از لیست فعال
  //   setActiveIndicators((prev) => prev.filter(ind => ind.id !== indicatorId));

  //   // حذف سریال و چارت‌های مربوطه
  //   Object.keys(indicatorSeriesRef.current).forEach((key) => {
  //     if (key.startsWith(indicatorId)) {
  //       const item = indicatorSeriesRef.current[key];
  //       if (item && typeof item.remove === 'function') {
  //         item.remove();
  //       }
  //       delete indicatorSeriesRef.current[key];
  //     }
  //   });
  // };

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
      <IndicatorModal isOpen={showIndicatorModal} onClose={() => setShowIndicatorModal(false)} />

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
              <ChartToolbar />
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
            {renderDrawings()}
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
