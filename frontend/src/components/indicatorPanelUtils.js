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

export {
  disposeIndicatorPane,
  registerResizeObserverForPanel,
  resizeIndicatorPanel,
  syncIndicatorInitial,
};
