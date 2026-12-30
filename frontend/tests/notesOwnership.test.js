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


test("exports an existing owner token in a versioned backup without rotating it", async () => {
  const { createNoteOwnerBackup, getStoredNoteOwnerToken } = await import("../src/api/noteOwnership.js");
  const token = "ef".repeat(32);
  const storage = createStorage(token);

  const backup = JSON.parse(createNoteOwnerBackup({
    storage,
    exportedAt: "2026-12-30T00:00:00.000Z",
  }));

  assert.equal(backup.format, "tradingview-mini-note-owner");
  assert.equal(backup.version, 1);
  assert.equal(backup.token, token);
  assert.equal(getStoredNoteOwnerToken({ storage }), token);
  assert.equal(storage.read(), token);
});

test("restores a valid versioned backup into browser storage", async () => {
  const { restoreNoteOwnerBackup } = await import("../src/api/noteOwnership.js");
  const storage = createStorage();
  const token = "12".repeat(32);

  assert.equal(
    restoreNoteOwnerBackup(JSON.stringify({
      format: "tradingview-mini-note-owner",
      version: 1,
      token,
    }), { storage }),
    token,
  );
  assert.equal(storage.read(), token);
});

test("restores a raw 256-bit token and rejects malformed backup files", async () => {
  const { restoreNoteOwnerBackup } = await import("../src/api/noteOwnership.js");
  const storage = createStorage();
  const token = "34".repeat(32);

  assert.equal(restoreNoteOwnerBackup(token, { storage }), token);
  assert.throws(
    () => restoreNoteOwnerBackup('{"token":"not-a-token"}', { storage }),
    /not a valid TradingView Mini note ownership backup/,
  );
  assert.throws(
    () => restoreNoteOwnerBackup("12", { storage }),
    /not a valid TradingView Mini note ownership backup/,
  );
});
