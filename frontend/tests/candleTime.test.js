import assert from "node:assert/strict";
import test from "node:test";

import { getCandleOpenTime } from "../src/components/candleTime.js";

test("fixed intraday intervals align to UTC epoch boundaries", () => {
  const timestamp = Date.parse("2026-12-31T10:17:42.000Z");
  assert.equal(getCandleOpenTime(timestamp, "1m"), 1798712220);
  assert.equal(getCandleOpenTime(timestamp, "15m"), 1798712100);
  assert.equal(getCandleOpenTime(timestamp, "4h"), 1798704000);
});

test("daily calendar candles align to local midnight in the exchange timezone", () => {
  const timestamp = Date.parse("2025-01-02T03:00:00.000Z");
  const expected = Math.floor(Date.parse("2025-01-01T05:00:00.000Z") / 1000);
  assert.equal(getCandleOpenTime(timestamp, "1d", "America/New_York"), expected);
});

test("calendar candle boundaries respect daylight-saving changes", () => {
  const beforeDst = Date.parse("2025-03-09T12:00:00.000Z");
  const afterDst = Date.parse("2025-03-10T12:00:00.000Z");
  const beforeStart = getCandleOpenTime(beforeDst, "1d", "America/New_York");
  const afterStart = getCandleOpenTime(afterDst, "1d", "America/New_York");
  assert.equal(afterStart - beforeStart, 23 * 60 * 60);
});

test("weekly candles start on Monday and monthly candles on day one", () => {
  const timestamp = Date.parse("2025-02-19T13:00:00.000Z");
  const expectedWeek = Math.floor(Date.parse("2025-02-17T00:00:00.000Z") / 1000);
  const expectedMonth = Math.floor(Date.parse("2025-02-01T00:00:00.000Z") / 1000);
  assert.equal(getCandleOpenTime(timestamp, "1w", "UTC"), expectedWeek);
  assert.equal(getCandleOpenTime(timestamp, "1M", "UTC"), expectedMonth);
});

test("invalid timestamps and unsupported intervals are rejected", () => {
  assert.throws(() => getCandleOpenTime(NaN, "1m"), TypeError);
  assert.throws(() => getCandleOpenTime(Date.now(), "2h"), RangeError);
});
