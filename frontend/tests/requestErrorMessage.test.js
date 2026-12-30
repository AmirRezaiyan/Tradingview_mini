import assert from "node:assert/strict";
import test from "node:test";

import { requestErrorMessage } from "../src/api/requestErrorMessage.js";

test("prefers the backend error field", () => {
  assert.equal(
    requestErrorMessage({ response: { data: { error: "Provider unavailable" } } }, "Fallback"),
    "Provider unavailable",
  );
});

test("uses the backend detail field when no error field is present", () => {
  assert.equal(
    requestErrorMessage({ response: { data: { detail: "Not found" } } }, "Fallback"),
    "Not found",
  );
});

test("falls back to the request error message", () => {
  assert.equal(requestErrorMessage(new Error("Network timeout"), "Fallback"), "Network timeout");
});

test("trims backend and request messages", () => {
  assert.equal(requestErrorMessage({ message: "  Connection lost  " }, "Fallback"), "Connection lost");
});

test("uses the supplied fallback for blank or missing messages", () => {
  assert.equal(requestErrorMessage({ message: "  " }, "Unable to load notes."), "Unable to load notes.");
  assert.equal(requestErrorMessage(null, "Fallback"), "Fallback");
});
