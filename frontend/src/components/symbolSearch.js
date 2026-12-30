export function normalizeManualSymbol(market, query) {
  const normalized = String(query || "").trim().toUpperCase();
  const compact = normalized.replace(/[\\/_ ]/g, "");

  if (market === "crypto" && /^[A-Z0-9]{5,20}$/.test(compact)) {
    return compact;
  }

  if (market === "forex") {
    if (/^[A-Z]{6}$/.test(compact)) {
      return `${compact.slice(0, 3)}/${compact.slice(3)}`;
    }
    const pair = normalized.replace("_", "/");
    if (/^[A-Z]{3}\/[A-Z]{3}$/.test(pair)) return pair;
  }

  return null;
}
