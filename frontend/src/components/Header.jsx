import React from "react";
import { FaBars, FaChartLine, FaSearch } from "react-icons/fa";

export default function Header({
  onToggleSidebar,
  onOpenSearch,
  searchButtonRef,
  symbol,
  market,
  activePrice,
}) {
  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] bg-[#0a1018] px-3 sm:px-5">
      <button
        type="button"
        onClick={onToggleSidebar}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] text-slate-300 transition hover:border-sky-400/30 hover:bg-sky-400/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
        aria-label="Open watchlist or toggle sidebar"
        title="Watchlist"
      >
        <FaBars aria-hidden="true" className="text-sm" />
      </button>

      <div className="flex min-w-0 shrink-0 items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-950/40">
          <FaChartLine aria-hidden="true" className="text-base" />
        </div>
        <div className="hidden min-w-0 sm:block">
          <p className="truncate text-sm font-semibold tracking-wide text-slate-100">TradingView <span className="text-sky-400">Mini</span></p>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.18em] text-slate-500">Market workspace</p>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 justify-center px-1 sm:px-4">
        <button
          ref={searchButtonRef}
          type="button"
          onClick={onOpenSearch}
          className="group flex h-10 w-full max-w-[560px] min-w-0 items-center gap-2.5 rounded-xl border border-white/[0.08] bg-[#0d1722] px-3 text-left text-slate-400 transition hover:border-sky-400/35 hover:bg-[#101d2a] hover:text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 sm:px-4"
          aria-label="Search symbols"
        >
          <FaSearch aria-hidden="true" className="shrink-0 text-xs text-sky-300/80" />
          <span className="min-w-0 flex-1 truncate text-xs sm:text-sm">Search markets or symbols...</span>
          <span className="hidden shrink-0 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-1 text-[10px] text-slate-500 sm:inline-flex">Ctrl K</span>
        </button>
      </div>

      <div className="hidden min-w-0 shrink-0 items-center gap-3 lg:flex">
        <div className="text-right">
          <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Selected market</p>
          <p className="mt-0.5 max-w-32 truncate text-xs font-semibold text-slate-200">{symbol || "—"} <span className="font-normal text-slate-500">· {market || "market"}</span></p>
        </div>
        {activePrice && (
          <div className="border-l border-white/[0.08] pl-3 text-right">
            <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Live price</p>
            <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-400">{activePrice}</p>
          </div>
        )}
        <span className="ml-1 flex items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2.5 py-1.5 text-[10px] font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.55)]" />
          Workspace
        </span>
      </div>
    </header>
  );
}
