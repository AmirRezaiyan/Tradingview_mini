import { useEffect, useRef } from "react";
import { createChart } from "lightweight-charts";
import {
  calculateSMA,
  calculateEMA,
  calculateRSI,
  calculateMACD,
  calculateBollingerBands,
  calculateVWAP,
  calculateStochastic,
} from "./indicators";
import { updateIndicatorParameters } from "./indicatorParams";
import {
  disposeIndicatorPane,
  registerResizeObserverForPanel,
  resizeIndicatorPanel,
  syncIndicatorInitial,
} from "./indicatorPanelUtils";

export function useIndicatorManager({
  chartRef,
  indicatorDockRef,
  activeIndicators,
  candlesData,
  onActiveIndicatorsChange,
}) {
  const indicatorSeriesRef = useRef({});
  const indicatorsPanelsRef = useRef({});
  const setActiveIndicators = onActiveIndicatorsChange;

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
              setIndicatorLegend(legend, [
                { text: `RSI(${period})` },
                { text: (lastValue != null && Number.isFinite(Number(lastValue))) ? Number(lastValue).toFixed(2) : "–", color: "#9C27B0", marginLeft: "8px" },
              ]);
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
              setIndicatorLegend(legend, [
                { text: `RSI(${period})` },
                { text: (lastVal != null && Number.isFinite(Number(lastVal))) ? Number(lastVal).toFixed(2) : "–", color: "#9C27B0", marginLeft: "8px" },
              ]);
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
                setIndicatorLegend(legend, [
                  { text: `Stochastic (${kPeriod}, ${dPeriod})` },
                  { text: `K: ${lastK != null && Number.isFinite(Number(lastK)) ? Number(lastK).toFixed(2) : "–"}`, color: "#38bdf8", marginLeft: "8px" },
                  { text: `D: ${lastD != null && Number.isFinite(Number(lastD)) ? Number(lastD).toFixed(2) : "–"}`, color: "#f59e0b", marginLeft: "8px" },
                ]);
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
            setIndicatorLegend(legend, [
              { text: `Stochastic (${kPeriod}, ${dPeriod})` },
              { text: `K: ${Number.isFinite(Number(kData.at(-1)?.value)) ? Number(kData.at(-1).value).toFixed(2) : "–"}`, color: "#38bdf8", marginLeft: "8px" },
              { text: `D: ${dData.length && Number.isFinite(Number(dData.at(-1)?.value)) ? Number(dData.at(-1).value).toFixed(2) : "–"}`, color: "#f59e0b", marginLeft: "8px" },
            ]);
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
              setIndicatorLegend(legend, [
                { text: `MACD ${fast} ${slow} close`, weight: "600" },
                { text: `MACD: ${lastMacd != null && Number.isFinite(Number(lastMacd)) ? Number(lastMacd).toFixed(2) : "–"}`, color: "#2b7cd3" },
                { text: `Signal: ${lastSignal != null && Number.isFinite(Number(lastSignal)) ? Number(lastSignal).toFixed(2) : "–"}`, color: "#ff9800" },
                { text: `Hist: ${lastHistogram != null && Number.isFinite(Number(lastHistogram)) ? Number(lastHistogram).toFixed(2) : "–"}`, color: lastHistogram != null && lastHistogram >= 0 ? "#26a69a" : "#ef5350" },
              ]);
              break;
            }
            if (candlesData.length < slow + signal - 1) break;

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
              setIndicatorLegend(legend, [
                { text: `MACD ${fast} ${slow} close`, weight: "600" },
                { text: `MACD: ${lastMacd != null && Number.isFinite(Number(lastMacd)) ? Number(lastMacd).toFixed(2) : "–"}`, color: "#2b7cd3" },
                { text: `Signal: ${lastSig != null && Number.isFinite(Number(lastSig)) ? Number(lastSig).toFixed(2) : "–"}`, color: "#ff9800" },
                { text: `Hist: ${lastHist != null && Number.isFinite(Number(lastHist)) ? Number(lastHist).toFixed(2) : "–"}`, color: lastHist != null && lastHist >= 0 ? "#26a69a" : "#ef5350" },
              ]);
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

  return {
    indicatorSeriesRef,
    indicatorsPanelsRef,
    changeIndicatorParameter,
    removeIndicator,
  };
}
