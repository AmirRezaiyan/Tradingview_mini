import assert from "node:assert/strict";
import test from "node:test";

import axios from "axios";
import api from "../src/api/api.js";

test("a rejected forex quote is requested only once after backend symbol normalization", async () => {
  const originalGet = axios.get;
  const calls = [];
  const providerError = Object.assign(new Error("Unsupported forex pair"), {
    response: { status: 400 },
  });

  axios.get = async (...args) => {
    calls.push(args);
    throw providerError;
  };

  try {
    await assert.rejects(api.getLatestPrice("forex", "EUR/USD"), (error) => error === providerError);
    assert.equal(calls.length, 1);
    assert.match(calls[0][0], /\/api\/market\/forex\/latest_price\/$/);
    assert.deepEqual(calls[0][1].params, { symbol: "EUR/USD" });
  } finally {
    axios.get = originalGet;
  }
});

test("latest-price requests forward their abort signal", async () => {
  const originalGet = axios.get;
  const controller = new AbortController();
  let requestConfig;

  axios.get = async (_url, config) => {
    requestConfig = config;
    return { data: { price: 1.08 } };
  };

  try {
    const response = await api.getLatestPrice("forex", "EUR/USD", controller.signal);
    assert.equal(response.data.price, 1.08);
    assert.equal(requestConfig.signal, controller.signal);
  } finally {
    axios.get = originalGet;
  }
});


test("notes list requests the requested page size with the browser owner token", async () => {
  const originalGet = axios.get;
  const originalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let request;

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () => "ef".repeat(32),
      setItem: () => {},
    },
  });
  axios.get = async (...args) => {
    request = args;
    return { data: { count: 0, next: null, previous: null, results: [] } };
  };

  try {
    await api.listNotes("BTCUSDT", 25);
    assert.deepEqual(request[1].params, { symbol: "BTCUSDT", limit: 25 });
    assert.equal(request[1].headers["X-Note-Owner-Token"], "ef".repeat(32));
  } finally {
    axios.get = originalGet;
    if (originalStorageDescriptor) {
      Object.defineProperty(globalThis, "localStorage", originalStorageDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});


test("public notes listing works when browser storage is unavailable", async () => {
  const originalGet = axios.get;
  const originalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const requests = [];
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("Storage is blocked by browser privacy settings.");
    },
  });
  axios.get = async (...args) => {
    requests.push(args);
    return { data: { next: null, previous: null, results: [] } };
  };

  try {
    await api.listNotes("BTCUSDT", 25);
    await api.getNotesPage("/api/notes/?cursor=next-page");
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[0][1].headers, {});
    assert.deepEqual(requests[1][1].headers, {});
  } finally {
    axios.get = originalGet;
    if (originalStorageDescriptor) {
      Object.defineProperty(globalThis, "localStorage", originalStorageDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test("public notes listing does not require secure random generation", async () => {
  const originalGet = axios.get;
  const originalStorageDescriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  let request;
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: () => null },
  });
  axios.get = async (...args) => {
    request = args;
    return { data: { next: null, previous: null, results: [] } };
  };

  try {
    await api.listNotes("EUR/USD");
    assert.deepEqual(request[1].headers, {});
  } finally {
    axios.get = originalGet;
    if (originalStorageDescriptor) {
      Object.defineProperty(globalThis, "localStorage", originalStorageDescriptor);
    } else {
      delete globalThis.localStorage;
    }
  }
});

test("symbol search calls the matching market endpoint with query and limit", async () => {
  const originalGet = axios.get;
  let request;
  axios.get = async (...args) => {
    request = args;
    return { data: { results: [{ symbol: "BTCUSDT" }] } };
  };

  try {
    const response = await api.searchSymbols("crypto", "btc", 20);
    assert.deepEqual(response.data.results, [{ symbol: "BTCUSDT" }]);
    assert.ok(request[0].endsWith("/api/market/crypto/symbols/"));
    assert.deepEqual(request[1].params, { query: "btc", limit: 20 });
  } finally {
    axios.get = originalGet;
  }
});
