import assert from "node:assert/strict";
import test from "node:test";

import { sameDrawingCoordinates } from "../src/components/drawingUtils.js";

test("drawing coordinates are unchanged when only non-coordinate properties differ", () => {
  const current = {
    id: 1,
    type: "trendline",
    startX: 10,
    startY: 20,
    endX: 30,
    endY: 40,
  };
  const next = { ...current, selected: true };

  assert.equal(sameDrawingCoordinates(current, next), true);
});

test("sub-pixel coordinate noise does not trigger a drawing state update", () => {
  const current = { startX: 10, startY: 20, endX: 30, endY: 40 };
  const next = { startX: 10.004, startY: 19.996, endX: 30, endY: 40 };

  assert.equal(sameDrawingCoordinates(current, next), true);
});

test("meaningful endpoint movement changes drawing coordinates", () => {
  const current = { startX: 10, startY: 20, endX: 30, endY: 40 };
  const next = { ...current, endX: 31 };

  assert.equal(sameDrawingCoordinates(current, next), false);
});

test("brush point movement changes drawing coordinates", () => {
  const current = {
    startX: 10,
    startY: 20,
    endX: 30,
    endY: 40,
    points: [{ x: 10, y: 20 }, { x: 30, y: 40 }],
  };
  const next = {
    ...current,
    points: [{ x: 10, y: 20 }, { x: 31, y: 40 }],
  };

  assert.equal(sameDrawingCoordinates(current, next), false);
});

test("missing point collections are compared safely", () => {
  assert.equal(
    sameDrawingCoordinates({ startX: null }, { startX: null }),
    true,
  );
  assert.equal(
    sameDrawingCoordinates({ startX: null, points: [] }, { startX: null }),
    false,
  );
});
