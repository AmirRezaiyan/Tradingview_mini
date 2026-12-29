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
