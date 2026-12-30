export function filterIndicatorsForMarket(indicators, marketType) {
  if (!Array.isArray(indicators)) return [];
  return indicators.filter((indicator) => (
    indicator?.id !== "vwap" || marketType === "crypto"
  ));
}
