import assert from "node:assert/strict";
import test from "node:test";

import { setIndicatorLegend } from "../src/components/indicatorLegend.js";

test("renders indicator legend segments as text nodes with presentation styles", () => {
  const createdNodes = [];
  globalThis.document = {
    createElement(tagName) {
      const node = {
        tagName,
        textContent: "",
        style: {},
      };
      createdNodes.push(node);
      return node;
    },
  };

  const legend = {
    children: [],
    replaceChildren(...nodes) {
      this.children = nodes;
    },
  };

  setIndicatorLegend(legend, [
    { text: "MACD 12 26 close", weight: "600" },
    { text: "MACD: 1.25", color: "#2b7cd3" },
    { text: "Signal: 0.75", color: "#ff9800", marginLeft: "8px" },
  ]);

  assert.deepEqual(legend.children.map((node) => node.textContent), [
    "MACD 12 26 close",
    "MACD: 1.25",
    "Signal: 0.75",
  ]);
  assert.equal(legend.children[0].style.fontWeight, "600");
  assert.equal(legend.children[1].style.color, "#2b7cd3");
  assert.equal(legend.children[2].style.marginLeft, "8px");
  assert.ok(legend.children.every((node) => node.tagName === "span"));
});

test("indicator legend values are assigned as text instead of parsed markup", () => {
  globalThis.document = {
    createElement() {
      return { textContent: "", style: {} };
    },
  };
  const legend = {
    children: [],
    replaceChildren(...nodes) {
      this.children = nodes;
    },
  };

  setIndicatorLegend(legend, [{ text: "<img src=x onerror=alert(1)>" }]);

  assert.equal(legend.children[0].textContent, "<img src=x onerror=alert(1)>");
  assert.equal("innerHTML" in legend.children[0], false);
});

test("ignores missing legend containers", () => {
  assert.doesNotThrow(() => setIndicatorLegend(null, [{ text: "RSI(14)" }]));
});
