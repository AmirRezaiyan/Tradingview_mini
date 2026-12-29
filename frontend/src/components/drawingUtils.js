const COORDINATE_FIELDS = ["startX", "startY", "endX", "endY"];

function sameCoordinateValue(left, right) {
  return Object.is(left, right) ||
    (Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) < 0.01);
}

export function sameDrawingCoordinates(current, next) {
  if (!current || !next) return false;

  if (!COORDINATE_FIELDS.every((field) => sameCoordinateValue(current[field], next[field]))) {
    return false;
  }

  const currentPoints = current.points;
  const nextPoints = next.points;
  if (!Array.isArray(currentPoints) || !Array.isArray(nextPoints)) {
    return currentPoints === nextPoints;
  }

  if (currentPoints.length !== nextPoints.length) return false;

  return currentPoints.every((point, index) => (
    sameCoordinateValue(point?.x, nextPoints[index]?.x) &&
    sameCoordinateValue(point?.y, nextPoints[index]?.y)
  ));
}
