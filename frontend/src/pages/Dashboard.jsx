import React, { useCallback, useEffect, useRef, useState } from "react";
import "../tradingview-mini.css";
import { FaChartLine, FaStickyNote, FaListUl } from "react-icons/fa";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import ChartContainer from "../components/ChartContainer";
import NotesPanel from "../components/NotesPanel";
import IntervalSelector from "../components/IntervalSelector";
import SymbolPicker from "../components/SymbolPicker";
import api from "../api/api";
import { requestErrorMessage } from "../api/requestErrorMessage";
import { getLatestPriceRetryDelay, shouldRetryLatestPrice } from "../api/marketRequestPolicy";

const PANELS = [
  { id: "chart", label: "Chart", icon: FaChartLine },
  { id: "watchlist", label: "Watchlist", icon: FaListUl },
  { id: "notes", label: "Notes", icon: FaStickyNote },
];

export default function Dashboard() {
  const [market, setMarket] = useState("crypto");
  const [symbol, setSymbol] = useState("BTCUSDT");
  const [interval, setInterval] = useState("1h");
  const [activePrice, setActivePrice] = useState(null);
  const [priceFetchedAt, setPriceFetchedAt] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);
  const [priceError, setPriceError] = useState("");
  const [priceRetry, setPriceRetry] = useState(0);
  const [wideLayout, setWideLayout] = useState(false);
  const [activeIndicators, setActiveIndicators] = useState([]);
  const [activeTool, setActiveTool] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activePanel, setActivePanel] = useState("chart");
  const [searchOpen, setSearchOpen] = useState(false);

  const searchButtonRef = useRef(null);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1536px)");
    const updateLayout = () => setWideLayout(mediaQuery.matches);
    updateLayout();
    mediaQuery.addEventListener("change", updateLayout);
    return () => mediaQuery.removeEventListener("change", updateLayout);
  }, []);

  const chartVisible = activePanel === "chart" || wideLayout;

  useEffect(() => {
    if (!chartVisible) {
      setPriceLoading(false);
      return undefined;
    }

    let cancelled = false;
    let timeoutId;
    const controller = new AbortController();

    setActivePrice(null);
    setPriceFetchedAt(null);
    setPriceError("");
    setPriceLoading(true);

    const updatePrice = async () => {
      let shouldRetry = true;
      let retryDelay = 10000;
      try {
        const response = await api.getLatestPrice(market, symbol, controller.signal);
        const price = Number(response?.data?.price);
        if (!Number.isFinite(price) || price <= 0) {
          throw new Error("The latest-price response did not contain a valid price.");
        }
        if (cancelled) return;
        setActivePrice(price);
        const fetchedAt = response?.data?.fetched_at;
        setPriceFetchedAt(typeof fetchedAt === "string" && Number.isFinite(Date.parse(fetchedAt)) ? fetchedAt : null);
        setPriceError("");
      } catch (error) {
        shouldRetry = shouldRetryLatestPrice(error);
        retryDelay = getLatestPriceRetryDelay(error);
        if (!cancelled) {
          setPriceError(requestErrorMessage(error, "Unable to load the latest price."));
        }
      } finally {
        if (!cancelled) {
          setPriceLoading(false);
          if (shouldRetry) timeoutId = setTimeout(updatePrice, retryDelay);
        }
      }
    };

    updatePrice();
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
  }, [chartVisible, market, symbol, priceRetry]);

  const clearDrawingTool = useCallback(() => {
    setActiveTool(null);
  }, []);

  const selectPanel = useCallback((panel) => {
    setActivePanel(panel);
    clearDrawingTool();
  }, [clearDrawingTool]);

  const handleSelect = useCallback((type, nextSymbol) => {
    clearDrawingTool();
    setMarket(type);
    setSymbol(nextSymbol);
    setActivePrice(null);
    setActivePanel("chart");
    setSearchOpen(false);
  }, [clearDrawingTool]);

  const handleIntervalChange = useCallback((nextInterval) => {
    clearDrawingTool();
    setInterval(nextInterval);
  }, [clearDrawingTool]);

  const toggleWorkspaceNavigation = useCallback(() => {
    if (window.matchMedia("(min-width: 1536px)").matches) {
      setSidebarOpen((isOpen) => !isOpen);
      return;
    }
    selectPanel(activePanel === "watchlist" ? "chart" : "watchlist");
  }, [activePanel, selectPanel]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (searchOpen) setSearchOpen(false);
        else if (activePanel !== "chart") setActivePanel("chart");
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activePanel, searchOpen]);

  const marketLabel = market === "forex" ? "FOREX" : "CRYPTO";
  const formattedPrice = Number.isFinite(activePrice)
    ? activePrice.toLocaleString(undefined, { maximumFractionDigits: 6 })
    : null;

  return (
    <div className="tvmini-shell flex min-h-dvh w-full flex-col overflow-visible bg-[#080d13] text-slate-100 selection:bg-sky-500/30" dir="ltr">
      <Header
        searchButtonRef={searchButtonRef}
        onToggleSidebar={toggleWorkspaceNavigation}
        onOpenSearch={() => setSearchOpen(true)}
        symbol={symbol}
        market={market}
        activePrice={formattedPrice}
      />

      <SymbolPicker
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={handleSelect}
        selectedSymbol={symbol}
        selectedMarket={market}
      />

      <section className="relative z-10 flex shrink-0 flex-col gap-3 border-b border-white/[0.06] bg-[#0b121b] px-3 py-3 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-300">
              <FaChartLine className="text-base" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h1 className="truncate text-base font-semibold tracking-wide text-white sm:text-lg">{symbol}</h1>
                <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold tracking-[0.16em] text-slate-400">
                  {marketLabel}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500">Market overview <span className="px-1 text-slate-700">/</span> {interval.toUpperCase()} timeframe</p>
            </div>
          </div>
          {formattedPrice && (
            <div className="shrink-0 text-right lg:hidden">
              <p className="text-[10px] uppercase tracking-wider text-slate-500">Live price</p>
              <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-emerald-400">{formattedPrice}</p>
            </div>
          )}
        </div>

        <div className="min-w-0 lg:max-w-[560px] lg:flex-1">
          <IntervalSelector value={interval} onChange={handleIntervalChange} />
        </div>
      </section>

      <nav aria-label="Workspace panels" className="grid shrink-0 grid-cols-3 gap-1.5 border-b border-white/[0.06] bg-[#090f16] p-2 2xl:hidden">
        {PANELS.map(({ id, label, icon: Icon }) => {
          const selected = activePanel === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={selected}
              onClick={() => selectPanel(id)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors sm:text-sm ${selected
                ? "border-sky-400/30 bg-sky-400/10 text-sky-200 shadow-[inset_0_0_0_1px_rgba(56,189,248,0.05)]"
                : "border-transparent bg-white/[0.025] text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
              }`}
            >
              <Icon className="text-sm" aria-hidden="true" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="flex min-w-0 flex-1 items-stretch overflow-visible">
        <aside
          aria-label="Watchlist panel"
          className={`${activePanel === "watchlist" ? "flex" : "hidden"} ${sidebarOpen ? "2xl:flex" : "2xl:hidden"} w-full min-w-0 shrink-0 overflow-hidden border-r border-white/[0.06] bg-[#0a1119] 2xl:w-[248px]`}
        >
          <Sidebar
            onSelectSymbol={handleSelect}
            activeSymbol={symbol}
            activeMarket={market}
            activePrice={activePrice}
            onOpenSearch={() => setSearchOpen(true)}
          />
        </aside>

        <main
          aria-label="Chart workspace"
          className={`tv-chart-workspace ${activePanel === "chart" ? "flex" : "hidden"} 2xl:flex min-w-0 flex-1 overflow-visible bg-[#080d13]`}
        >
          <div className="min-w-0 w-full flex-1 p-2 sm:p-3 lg:p-4">
            <ChartContainer
              marketType={market}
              symbol={symbol}
              interval={interval}
              latestPrice={activePrice}
              latestPriceFetchedAt={priceFetchedAt}
              latestPriceLoading={priceLoading}
              activeTool={activeTool}
              onActiveToolChange={setActiveTool}
              latestPriceError={priceError}
              onRetryLatestPrice={() => setPriceRetry((retry) => retry + 1)}
              activeIndicators={activeIndicators}
              onActiveIndicatorsChange={setActiveIndicators}
              key={`${market}-${symbol}-${interval}`}
            />
          </div>
        </main>

        <aside
          aria-label="Notes panel"
          className={`${activePanel === "notes" ? "flex" : "hidden"} 2xl:flex w-full min-w-0 shrink-0 overflow-hidden border-l border-white/[0.06] bg-[#0a1119] 2xl:w-[310px]`}
        >
          <NotesPanel activeSymbol={symbol} />
        </aside>
      </div>
    </div>
  );
}
