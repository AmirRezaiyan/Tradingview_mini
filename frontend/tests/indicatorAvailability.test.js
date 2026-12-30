import assert from "node:assert/strict";
import test from "node:test";

import { filterIndicatorsForMarket } from "../src/components/indicatorAvailability.js";

const indicators = [
  { id: "sma" },
  { id: "vwap" },
  { id: "rsi" },
];

test("VWAP is only offered for markets whose candle feed contains volume", () => {
  assert.deepEqual(filterIndicatorsForMarket(indicators, "crypto"), indicators);
  assert.deepEqual(
    filterIndicatorsForMarket(indicators, "forex"),
    [{ id: "sma" }, { id: "rsi" }],
  );
});

test("unknown market types do not expose volume-dependent VWAP", () => {
  assert.deepEqual(
    filterIndicatorsForMarket(indicators, "unknown"),
    [{ id: "sma" }, { id: "rsi" }],
  );
});
