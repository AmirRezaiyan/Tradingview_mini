import assert from "node:assert/strict";
import test from "node:test";

import { createNoteAndRefreshPage } from "../src/api/noteActions.js";

const createdNote = { id: 12, symbol: "BTCUSDT", content: "Support at 60k", is_owner: true };

test("keeps a successful note creation separate from a failed list refresh", async () => {
  const calls = [];
  const api = {
    async createNote(symbol, content) {
      calls.push(["create", symbol, content]);
      return { data: createdNote };
    },
    async listNotes(symbol, limit) {
      calls.push(["list", symbol, limit]);
      throw new Error("Refresh unavailable");
    },
  };

  const result = await createNoteAndRefreshPage(api, "BTCUSDT", "Support at 60k", 50);

  assert.equal(result.note, createdNote);
  assert.equal(result.page, null);
  assert.match(result.refreshError.message, /Refresh unavailable/);
  assert.deepEqual(calls, [
    ["create", "BTCUSDT", "Support at 60k"],
    ["list", "BTCUSDT", 50],
  ]);
});

test("returns the refreshed cursor page when both requests succeed", async () => {
  const page = {
    results: [createdNote],
    next: "https://example.test/api/notes/?cursor=next",
    previous: null,
  };
  const api = {
    async createNote() {
      return { data: createdNote };
    },
    async listNotes() {
      return { data: page };
    },
  };

  const result = await createNoteAndRefreshPage(api, "BTCUSDT", "Support at 60k", 50);

  assert.equal(result.note, createdNote);
  assert.deepEqual(result.page, {
    results: [createdNote],
    nextUrl: page.next,
  });
  assert.equal(result.refreshError, null);
});

test("does not hide a failed note-creation request as a refresh failure", async () => {
  const api = {
    async createNote() {
      throw new Error("Create failed");
    },
    async listNotes() {
      throw new Error("This should not be called");
    },
  };

  await assert.rejects(
    createNoteAndRefreshPage(api, "BTCUSDT", "Support at 60k", 50),
    /Create failed/,
  );
});

test("rejects an invalid create response before refreshing the list", async () => {
  let listCalled = false;
  const api = {
    async createNote() {
      return { data: { id: null } };
    },
    async listNotes() {
      listCalled = true;
      return { data: { results: [] } };
    },
  };

  await assert.rejects(
    createNoteAndRefreshPage(api, "BTCUSDT", "Support at 60k", 50),
    /created note response was invalid/,
  );
  assert.equal(listCalled, false);
});
