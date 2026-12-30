import assert from "node:assert/strict";
import test from "node:test";

import {
  getLatestPriceRetryDelay,
  shouldRetryLatestPrice,
} from "../src/api/marketRequestPolicy.js";

test("does not automatically retry when a provider key is not configured", () => {
  assert.equal(shouldRetryLatestPrice({
    response: {
      status: 503,
      data: { code: "provider_not_configured" },
    },
  }), false);
});

test("retries transient provider and request-in-progress failures", () => {
  assert.equal(shouldRetryLatestPrice({
    response: { status: 503, data: { code: "provider_request_in_progress" } },
  }), true);
  assert.equal(shouldRetryLatestPrice({
    response: { status: 502, data: { code: "provider_unavailable" } },
  }), true);
  assert.equal(shouldRetryLatestPrice({
    response: { status: 408 },
  }), true);
});

test("uses a longer retry delay for HTTP 429 responses", () => {
  const error = {
    response: { status: 429, data: { code: "provider_rate_limited" } },
  };
  assert.equal(shouldRetryLatestPrice(error), true);
  assert.equal(getLatestPriceRetryDelay(error), 30000);
});

test("does not retry permanent client errors but retries network failures", () => {
  assert.equal(shouldRetryLatestPrice({
    response: { status: 400, data: { code: "unsupported_symbol_or_interval" } },
  }), false);
  assert.equal(shouldRetryLatestPrice(new Error("network down")), true);
  assert.equal(getLatestPriceRetryDelay(new Error("network down")), 10000);
});
