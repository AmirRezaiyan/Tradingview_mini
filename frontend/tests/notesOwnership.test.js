import assert from "node:assert/strict";
import test from "node:test";

import { getNoteOwnerToken } from "../src/api/noteOwnership.js";

function createStorage(initialValue = null) {
  let value = initialValue;
  return {
    getItem: () => value,
    setItem: (_key, nextValue) => {
      value = nextValue;
    },
    read: () => value,
  };
}

function createCrypto(fillByte = 0xab) {
  return {
    getRandomValues(bytes) {
      bytes.fill(fillByte);
      return bytes;
    },
  };
}

test("creates and persists a cryptographically random 256-bit owner token", () => {
  const storage = createStorage();
  const token = getNoteOwnerToken({ storage, cryptoApi: createCrypto() });

  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(token, "ab".repeat(32));
  assert.equal(storage.read(), token);
});

test("reuses the existing owner token instead of rotating it", () => {
  const existing = "cd".repeat(32);
  const storage = createStorage(existing);

  const token = getNoteOwnerToken({
    storage,
    cryptoApi: {
      getRandomValues() {
        throw new Error("A stored token should be reused.");
      },
    },
  });

  assert.equal(token, existing);
  assert.equal(storage.read(), existing);
});

test("replaces malformed stored values with a new token", () => {
  const storage = createStorage("not-a-token");
  const token = getNoteOwnerToken({ storage, cryptoApi: createCrypto(0x12) });

  assert.equal(token, "12".repeat(32));
  assert.equal(storage.read(), token);
});

test("fails closed when secure random generation is unavailable", () => {
  const storage = createStorage();

  assert.throws(
    () => getNoteOwnerToken({ storage, cryptoApi: {} }),
    /Secure random number generation is unavailable/,
  );
});
