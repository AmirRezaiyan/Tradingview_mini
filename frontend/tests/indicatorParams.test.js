import assert from "node:assert/strict";
import test from "node:test";

import {
  INDICATOR_PARAMETER_FIELDS,
  updateIndicatorParameters,
} from "../src/components/indicatorParams.js";

test("indicator parameter updates preserve unrelated settings", () => {
  const indicator = {
    id: "bollinger",
    defaultParams: { period: 20, stdDev: 2 },
  };

  const updated = updateIndicatorParameters(indicator, "period", "50");

  assert.deepEqual(updated.defaultParams, { period: 50, stdDev: 2 });
  assert.equal(indicator.defaultParams.period, 20);
});

test("indicator parameter values are clamped to supported ranges", () => {
  const indicator = { id: "rsi", defaultParams: { period: 14 } };

  assert.equal(updateIndicatorParameters(indicator, "period", "0").defaultParams.period, 1);
  assert.equal(updateIndicatorParameters(indicator, "period", "900").defaultParams.period, 500);
});

test("decimal Bollinger deviation is rounded to the configured step", () => {
  const indicator = { id: "bollinger", defaultParams: { period: 20, stdDev: 2 } };

  assert.equal(updateIndicatorParameters(indicator, "stdDev", "2.34").defaultParams.stdDev, 2.3);
});

test("MACD fast and slow periods remain in a valid order", () => {
  const indicator = {
    id: "macd",
    defaultParams: { fast: 12, slow: 26, signal: 9 },
  };

  const faster = updateIndicatorParameters(indicator, "fast", "40");
  assert.deepEqual(faster.defaultParams, { fast: 40, slow: 41, signal: 9 });

  const slower = updateIndicatorParameters(indicator, "slow", "10");
  assert.deepEqual(slower.defaultParams, { fast: 9, slow: 10, signal: 9 });
});

test("unknown, non-numeric and non-adjustable fields do not change the indicator", () => {
  const indicator = { id: "vwap", defaultParams: {} };

  assert.equal(updateIndicatorParameters(indicator, "period", "14"), indicator);
  assert.equal(updateIndicatorParameters(indicator, "unknown", "14"), indicator);
  assert.equal(updateIndicatorParameters(indicator, "period", "NaN"), indicator);
  assert.equal(INDICATOR_PARAMETER_FIELDS.vwap, undefined);
});
