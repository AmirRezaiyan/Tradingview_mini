export const INDICATOR_PARAMETER_FIELDS = {
  sma: [
    { key: "period", label: "Period", min: 1, max: 500, step: 1, defaultValue: 20 },
  ],
  ema: [
    { key: "period", label: "Period", min: 1, max: 500, step: 1, defaultValue: 20 },
  ],
  rsi: [
    { key: "period", label: "Period", min: 1, max: 500, step: 1, defaultValue: 14 },
  ],
  macd: [
    { key: "fast", label: "Fast", min: 1, max: 99, step: 1, defaultValue: 12 },
    { key: "slow", label: "Slow", min: 2, max: 100, step: 1, defaultValue: 26 },
    { key: "signal", label: "Signal", min: 1, max: 100, step: 1, defaultValue: 9 },
  ],
  bollinger: [
    { key: "period", label: "Period", min: 1, max: 500, step: 1, defaultValue: 20 },
    { key: "stdDev", label: "Std. deviation", min: 0.1, max: 10, step: 0.1, defaultValue: 2 },
  ],
  stochastic: [
    { key: "kPeriod", label: "%K period", min: 1, max: 500, step: 1, defaultValue: 14 },
    { key: "dPeriod", label: "%D period", min: 1, max: 100, step: 1, defaultValue: 3 },
  ],
};

function roundToStep(value, step) {
  const decimals = String(step).includes(".") ? String(step).split(".")[1].length : 0;
  return Number(value.toFixed(decimals));
}

export function updateIndicatorParameters(indicator, parameter, rawValue) {
  if (!indicator || typeof indicator !== "object") return indicator;

  const fields = INDICATOR_PARAMETER_FIELDS[indicator.id] || [];
  const field = fields.find((item) => item.key === parameter);
  const value = Number(rawValue);
  if (!field || !Number.isFinite(value)) return indicator;

  const bounded = Math.min(field.max, Math.max(field.min, value));
  const nextValue = roundToStep(Math.round(bounded / field.step) * field.step, field.step);
  const defaultParams = {
    ...(indicator.defaultParams || {}),
    [parameter]: nextValue,
  };

  if (indicator.id === "macd") {
    const fast = defaultParams.fast ?? 12;
    const slow = defaultParams.slow ?? 26;

    if (fast >= slow) {
      if (parameter === "fast") {
        defaultParams.slow = Math.min(100, fast + 1);
      } else if (parameter === "slow") {
        defaultParams.fast = Math.max(1, slow - 1);
      }
    }
  }

  return { ...indicator, defaultParams };
}
