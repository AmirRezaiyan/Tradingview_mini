import React, { useEffect, useState } from "react";
import { FaChartLine, FaSearch, FaTimes } from "react-icons/fa";

const INDICATORS = [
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

export default function IndicatorModal({ isOpen, onClose, onSelect }) {
  const [search, setSearch] = useState("");
  const normalizedSearch = search.trim().toLowerCase();
  const filtered = INDICATORS.filter((indicator) => (
    !normalizedSearch
    || indicator.name.toLowerCase().includes(normalizedSearch)
    || indicator.description.toLowerCase().includes(normalizedSearch)
    || indicator.tags.join(" ").toLowerCase().includes(normalizedSearch)
    || indicator.id.toLowerCase().includes(normalizedSearch)
  ));

  useEffect(() => {
    if (!isOpen) setSearch("");
  }, [isOpen]);

  const choose = (indicator) => {
    onSelect?.(indicator);
    onClose?.();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black bg-opacity-70 backdrop-blur-sm p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="indicator-modal-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c1520] shadow-2xl shadow-black/60"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.07] bg-[#0d1722] p-4">
          <h2 id="indicator-modal-title" className="flex items-center gap-2 text-base font-semibold text-slate-100">
            <FaChartLine className="text-blue-400" /> Indicators
          </h2>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-400/10 hover:text-rose-200"
            title="Close"
            aria-label="Close indicator selection"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-4">
          <label htmlFor="indicator-search" className="sr-only">Search indicators</label>
          <div className="relative">
            <FaSearch aria-hidden="true" className="absolute left-3 top-3.5 h-4 w-4 text-gray-400" />
            <input
              id="indicator-search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search RSI, MACD, EMA, Bollinger Bands, VWAP, Stochastic..."
              className="w-full rounded-xl border border-white/[0.08] bg-[#080e15] py-3 pl-10 pr-3 text-sm text-slate-200 outline-none placeholder:text-slate-600 focus:border-sky-400/40 focus:ring-2 focus:ring-sky-400/10"
            />
          </div>
        </div>

        <div className="max-h-[min(60vh,520px)] overflow-y-auto border-t border-white/[0.07]">
          {filtered.length > 0 ? (
            filtered.map((indicator) => (
              <button
                key={indicator.id}
                type="button"
                onClick={() => choose(indicator)}
                className="flex w-full flex-col justify-start border-b border-white/[0.055] px-4 py-3 text-left transition-colors last:border-b-0 hover:bg-white/[0.04]"
              >
                <div className="flex w-full items-center justify-between">
                  <div className="text-sm font-medium text-gray-100">{indicator.name}</div>
                  <div className="rounded-full bg-blue-900/30 px-2 py-0.5 text-xs text-blue-400">{indicator.type}</div>
                </div>
                <div className="mt-1 text-xs text-gray-400">{indicator.description}</div>
              </button>
            ))
          ) : (
            <div className="p-4 text-center text-gray-500" role="status">
              No matching indicators found.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
