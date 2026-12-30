import assert from "node:assert/strict";
import test from "node:test";

import { CURATED_CRYPTO_SYMBOLS, CURATED_FOREX_SYMBOLS } from "../src/components/marketSymbols.js";

test("crypto shortcuts include additional spot markets and the MATIC-to-POL migration", () => {
  for (const symbol of ["BNBUSDT", "XRPUSDT", "LINKUSDT", "AVAXUSDT", "TRXUSDT", "POLUSDT"]) {
    assert.ok(CURATED_CRYPTO_SYMBOLS.includes(symbol), `Missing ${symbol}`);
  }
  assert.ok(!CURATED_CRYPTO_SYMBOLS.includes("MATICUSDT"));
  assert.equal(new Set(CURATED_CRYPTO_SYMBOLS).size, CURATED_CRYPTO_SYMBOLS.length);
});

test("forex shortcuts include major and cross-currency pairs", () => {
  for (const symbol of ["EUR/GBP", "EUR/JPY", "GBP/JPY", "AUD/JPY", "NZD/JPY"]) {
    assert.ok(CURATED_FOREX_SYMBOLS.includes(symbol), `Missing ${symbol}`);
  }
  assert.equal(new Set(CURATED_FOREX_SYMBOLS).size, CURATED_FOREX_SYMBOLS.length);
});
