import assert from "node:assert/strict";
import test from "node:test";

import { normalizeManualSymbol } from "../src/components/symbolSearch.js";

test("normalizes compact and separated forex pairs", () => {
  assert.equal(normalizeManualSymbol("forex", "eurusd"), "EUR/USD");
  assert.equal(normalizeManualSymbol("forex", "eur_usd"), "EUR/USD");
  assert.equal(normalizeManualSymbol("forex", "eur/usd"), "EUR/USD");
});

test("normalizes validly shaped crypto symbols", () => {
  assert.equal(normalizeManualSymbol("crypto", "btcusdt"), "BTCUSDT");
  assert.equal(normalizeManualSymbol("crypto", "XNOUSDT"), "XNOUSDT");
});

test("rejects malformed or wrong-market symbols", () => {
  assert.equal(normalizeManualSymbol("crypto", "BTC/USDT"), null);
  assert.equal(normalizeManualSymbol("crypto", "BTC"), null);
  assert.equal(normalizeManualSymbol("forex", "BTCUSDT"), null);
  assert.equal(normalizeManualSymbol("forex", "EUR/USD/JPY"), null);
});
