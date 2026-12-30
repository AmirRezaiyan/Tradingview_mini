const FIXED_INTERVAL_SECONDS = {
  "1m": 60,
  "5m": 5 * 60,
  "15m": 15 * 60,
  "30m": 30 * 60,
  "1h": 60 * 60,
  "4h": 4 * 60 * 60,
};

function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, Number(part.value)]));
}

function zonedMidnightToUnixSeconds(year, month, day, timeZone) {
  const wallClockAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
  let candidate = wallClockAsUtc;

  // Resolve the UTC offset at the target local midnight. Iteration handles
  // daylight-saving transitions without assuming a fixed offset for a zone.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const local = getZonedParts(new Date(candidate), timeZone);
    const representedAsUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
    );
    candidate -= representedAsUtc - wallClockAsUtc;
  }

  return Math.floor(candidate / 1000);
}

export function getCandleOpenTime(timestampMs, interval, timeZone = "UTC") {
  const timestamp = Number(timestampMs);
  if (!Number.isFinite(timestamp) || timestamp < 0) {
    throw new TypeError("timestampMs must be a non-negative finite number.");
  }

  const fixedInterval = FIXED_INTERVAL_SECONDS[interval];
  if (fixedInterval) {
    return Math.floor(timestamp / (fixedInterval * 1000)) * fixedInterval;
  }

  const local = getZonedParts(new Date(timestamp), timeZone);
  let { year, month, day } = local;

  if (interval === "1w") {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    const daysSinceMonday = (weekday + 6) % 7;
    const monday = new Date(Date.UTC(year, month - 1, day - daysSinceMonday));
    year = monday.getUTCFullYear();
    month = monday.getUTCMonth() + 1;
    day = monday.getUTCDate();
  } else if (interval === "1M") {
    day = 1;
  } else if (interval !== "1d") {
    throw new RangeError(`Unsupported candle interval: ${interval}`);
  }

  return zonedMidnightToUnixSeconds(year, month, day, timeZone);
}
