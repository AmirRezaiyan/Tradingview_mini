const STORAGE_KEY = "tvmini:notes-owner-token:v1";
const TOKEN_PATTERN = /^[a-f0-9]{64}$/i;

export function getNoteOwnerToken({ storage, cryptoApi } = {}) {
  const resolvedStorage = storage ?? globalThis.localStorage;
  const resolvedCrypto = cryptoApi ?? globalThis.crypto;

  if (!resolvedStorage || typeof resolvedStorage.getItem !== "function" || typeof resolvedStorage.setItem !== "function") {
    throw new Error("Browser storage is required to keep note ownership on this device.");
  }

  const existing = resolvedStorage.getItem(STORAGE_KEY);
  if (typeof existing === "string" && TOKEN_PATTERN.test(existing)) {
    return existing.toLowerCase();
  }

  if (!resolvedCrypto || typeof resolvedCrypto.getRandomValues !== "function") {
    throw new Error("Secure random number generation is unavailable in this browser.");
  }

  const bytes = new Uint8Array(32);
  resolvedCrypto.getRandomValues(bytes);
  const token = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  resolvedStorage.setItem(STORAGE_KEY, token);

  return token;
}


export function getStoredNoteOwnerToken({ storage } = {}) {
  const resolvedStorage = storage ?? globalThis.localStorage;
  if (!resolvedStorage || typeof resolvedStorage.getItem !== "function") {
    throw new Error("Browser storage is required to read note ownership.");
  }

  const token = resolvedStorage.getItem(STORAGE_KEY);
  return typeof token === "string" && TOKEN_PATTERN.test(token)
    ? token.toLowerCase()
    : null;
}

export function createNoteOwnerBackup({ storage, exportedAt = new Date().toISOString() } = {}) {
  const token = getStoredNoteOwnerToken({ storage });
  if (!token) {
    throw new Error("No saved note ownership key is available in this browser.");
  }

  return JSON.stringify({
    format: "tradingview-mini-note-owner",
    version: 1,
    exportedAt,
    token,
  }, null, 2);
}

export function restoreNoteOwnerBackup(content, { storage } = {}) {
  const resolvedStorage = storage ?? globalThis.localStorage;
  if (!resolvedStorage || typeof resolvedStorage.setItem !== "function") {
    throw new Error("Browser storage is required to restore note ownership.");
  }

  let payload = content;
  if (typeof content === "string") {
    const trimmed = content.trim();
    try {
      payload = JSON.parse(trimmed);
    } catch {
      payload = trimmed;
    }
  }

  const token = typeof payload === "string"
    ? payload
    : payload?.format === "tradingview-mini-note-owner" && payload?.version === 1
      ? payload.token
      : null;

  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) {
    throw new Error("The selected file is not a valid TradingView Mini note ownership backup.");
  }

  const normalizedToken = token.toLowerCase();
  resolvedStorage.setItem(STORAGE_KEY, normalizedToken);
  return normalizedToken;
}
