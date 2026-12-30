export function setIndicatorLegend(legend, segments) {
  if (!legend || typeof legend.replaceChildren !== "function" || !Array.isArray(segments)) return;

  const nodes = segments.map((segment) => {
    const node = document.createElement("span");
    node.textContent = String(segment?.text ?? "");

    if (segment?.color) node.style.color = segment.color;
    if (segment?.marginLeft) node.style.marginLeft = segment.marginLeft;
    if (segment?.weight) node.style.fontWeight = segment.weight;

    return node;
  });

  legend.replaceChildren(...nodes);
}
