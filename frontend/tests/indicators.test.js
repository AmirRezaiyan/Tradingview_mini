import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateSMA,
  calculateStochastic,
  calculateVWAP,
} from "../src/components/indicators.js";

function candlesFromCloses(closes, volume = 1) {
  return closes.map((close, index) => ({
    time: 1_700_000_000 + index * 60,
    open: close,
    high: close,
    low: close,
    close,
    ...(volume == null ? {} : { volume }),
  }));
}

test("RSI returns a neutral value for a flat price series", () => {
  const values = calculateRSI(candlesFromCloses(Array(20).fill(100)), 14);

  assert.equal(values[14].value, 50);
  assert.ok(values.every(({ value }) => value === null || Number.isFinite(value)));
});

test("RSI returns 100 for only gains and 0 for only losses", () => {
  const rising = calculateRSI(candlesFromCloses(Array.from({ length: 16 }, (_, i) => 100 + i)), 14);
  const falling = calculateRSI(candlesFromCloses(Array.from({ length: 16 }, (_, i) => 100 - i)), 14);

  assert.equal(rising[14].value, 100);
  assert.equal(falling[14].value, 0);
});

test("RSI values remain finite and within the 0-100 range", () => {
  const values = calculateRSI(candlesFromCloses([10, 11, 10, 12, 11, 13, 12, 14]), 2);
  const validValues = values.map(({ value }) => value).filter((value) => value !== null);

  assert.ok(validValues.length > 0);
  assert.ok(validValues.every((value) => Number.isFinite(value) && value >= 0 && value <= 100));
});

test("Stochastic uses a neutral value for a flat high/low range", () => {
  const { k, d } = calculateStochastic(candlesFromCloses(Array(8).fill(100)), 3, 2);

  assert.ok(k.length > 0);
  assert.ok(d.length > 0);
  assert.ok(k.every(({ value }) => value === 50));
  assert.ok(d.every(({ value }) => value === 50));
});

test("VWAP returns no values when candle volume is unavailable", () => {
  assert.deepEqual(calculateVWAP(candlesFromCloses([10, 20], null)), []);
});

test("VWAP weights typical prices using the supplied volume", () => {
  const candles = [
    { time: 1, high: 12, low: 8, close: 10, volume: 1 },
    { time: 2, high: 22, low: 18, close: 20, volume: 3 },
  ];
  const values = calculateVWAP(candles);

  assert.equal(values.length, 2);
  assert.equal(values[0].value, 10);
  assert.equal(values[1].value, 17.5);
});


test("indicator calculations reject invalid periods and malformed candle values safely", () => {
  const candles = candlesFromCloses([10, 11, 12, 13, 14, 15, 16, 17], 1);

  assert.deepEqual(calculateSMA(candles, 0), []);
  assert.deepEqual(calculateEMA(candles, 1.5), []);
  assert.deepEqual(calculateRSI(candles, -1), []);
  assert.deepEqual(calculateMACD(candles, 12, 12, 9), []);
  assert.deepEqual(calculateBollingerBands(candles, 0), { upper: [], middle: [], lower: [] });
  assert.deepEqual(calculateStochastic(candles, 3, 0), { k: [], d: [] });
  assert.deepEqual(calculateVWAP([{ time: 1, high: 12, low: 10, close: 11, volume: -1 }]), []);
});

test("indicator calculations reject non-finite prices rather than emitting NaN", () => {
  const malformed = [
    { time: 1, open: 10, high: 12, low: 9, close: Number.NaN, volume: 1 },
    { time: 2, open: 10, high: 12, low: 9, close: 11, volume: 1 },
  ];

  assert.deepEqual(calculateSMA(malformed, 1), []);
  assert.deepEqual(calculateEMA(malformed, 1), []);
  assert.deepEqual(calculateRSI(malformed, 1), []);
  assert.deepEqual(calculateStochastic(malformed, 1, 1), { k: [], d: [] });
  assert.deepEqual(calculateBollingerBands(malformed, 1), { upper: [], middle: [], lower: [] });
});

test("moving-average and RSI calculations normalize numeric-string close values", () => {
  const numericStrings = candlesFromCloses([10, 11, 12, 11, 13, 14], 1)
    .map((candle) => ({ ...candle, close: String(candle.close) }));

  const sma = calculateSMA(numericStrings, 2);
  const ema = calculateEMA(numericStrings, 2);
  const rsi = calculateRSI(numericStrings, 2);

  assert.ok(sma.every(({ value }) => Number.isFinite(value)));
  assert.ok(ema.every(({ value }) => Number.isFinite(value)));
  assert.ok(rsi.every(({ value }) => Number.isFinite(value)));
});

test("VWAP resets cumulative price and volume at each UTC-day session", () => {
  const candles = [
    { time: 86_399, high: 12, low: 8, close: 10, volume: 1 },
    { time: 86_400, high: 102, low: 98, close: 100, volume: 1 },
    { time: 86_460, high: 202, low: 198, close: 200, volume: 3 },
  ];

  const values = calculateVWAP(candles);
  assert.deepEqual(values, [
    { time: 86_399, value: 10 },
    { time: 86_400, value: 100 },
    { time: 86_460, value: 175 },
  ]);
});

test("VWAP can explicitly aggregate the full supplied range", () => {
  const candles = [
    { time: 86_399, high: 12, low: 8, close: 10, volume: 1 },
    { time: 86_400, high: 102, low: 98, close: 100, volume: 1 },
  ];

  const values = calculateVWAP(candles, { session: "all" });
  assert.equal(values.length, 2);
  assert.equal(values[1].value, 55);
});

test("VWAP rejects an unknown session mode", () => {
  const candles = [
    { time: 1, high: 12, low: 8, close: 10, volume: 1 },
  ];
  assert.deepEqual(calculateVWAP(candles, { session: "weekly-ish" }), []);
});

test("VWAP uses the default UTC-day session when options are null", () => {
  const candles = [
    { time: 86_399, high: 12, low: 8, close: 10, volume: 1 },
    { time: 86_400, high: 102, low: 98, close: 100, volume: 1 },
  ];

  assert.equal(calculateVWAP(candles, null)[1].value, 100);
});

test("VWAP rejects null, undefined, and blank volume values", () => {
  const candle = { time: 1, high: 12, low: 8, close: 10, volume: 1 };

  assert.deepEqual(calculateVWAP([{ ...candle, volume: null }]), []);
  assert.deepEqual(calculateVWAP([{ ...candle, volume: undefined }]), []);
  assert.deepEqual(calculateVWAP([{ ...candle, volume: "" }]), []);
  assert.deepEqual(calculateVWAP([{ ...candle, volume: "   " }]), []);
});

test("VWAP accepts numeric-string volume values and zero-volume prefixes", () => {
  const values = calculateVWAP([
    { time: 1, high: 12, low: 8, close: 10, volume: 0 },
    { time: 2, high: 22, low: 18, close: 20, volume: "2" },
  ]);

  assert.deepEqual(values, [{ time: 2, value: 20 }]);
});

test("MACD produces its first signal and histogram point at the minimum candle count", () => {
  const minimumCandles = candlesFromCloses(
    Array.from({ length: 34 }, (_, index) => 100 + Math.sin(index / 3) * 5 + index),
  );
  const belowMinimum = minimumCandles.slice(0, 33);

  assert.deepEqual(calculateMACD(belowMinimum, 12, 26, 9), []);
  const result = calculateMACD(minimumCandles, 12, 26, 9);

  assert.equal(result.macd.length, 9);
  assert.equal(result.signal.length, 1);
  assert.equal(result.histogram.length, 1);
  assert.ok(Number.isFinite(result.signal[0].value));
  assert.ok(Number.isFinite(result.histogram[0].value));
});
