// frontend/src/api/api.js
import axios from "axios";
import { getNoteOwnerToken, getStoredNoteOwnerToken } from "./noteOwnership";

export const API_ORIGIN = (import.meta.env?.VITE_API_BASE_URL || "").replace(/\/+$/, "");
const BASE_URL = `${API_ORIGIN}/api/market`;
const NOTES_BASE = `${API_ORIGIN}/api/notes/`;
const noteOwnerHeaders = () => ({ "X-Note-Owner-Token": getNoteOwnerToken() });
const optionalNoteOwnerHeaders = () => {
  try {
    const token = getStoredNoteOwnerToken();
    return token ? { "X-Note-Owner-Token": token } : {};
  } catch {
    // Listing is public; unavailable browser storage must not block reading notes.
    return {};
  }
};

const api = {
  getCryptoKlines: (symbol, interval, limit = 200, signal) =>
    axios.get(`${BASE_URL}/crypto/`, { params: { symbol, interval, limit }, signal }),

  getForexKlines: (symbol, interval, limit = 200, signal) =>
    axios.get(`${BASE_URL}/forex/`, { params: { symbol, interval, limit }, signal }),

  getLatestPrice: (marketType, symbol, signal) =>
    axios.get(`${BASE_URL}/${marketType}/latest_price/`, {
      params: { symbol },
      signal,
    }),

  searchSymbols: (marketType, query, limit = 30, signal) =>
    axios.get(`${BASE_URL}/${marketType}/symbols/`, {
      params: { query, limit },
      signal,
    }),

  // Shared notes are visible to everyone; write operations require the creator's browser token.
  listNotes: (symbol, limit = 50) =>
    axios.get(NOTES_BASE, {
      params: { ...(symbol ? { symbol } : {}), limit },
      headers: optionalNoteOwnerHeaders(),
    }),

  getNotesPage: (url) =>
    axios.get(url, { headers: optionalNoteOwnerHeaders() }),

  createNote: (symbol, content) =>
    axios.post(
      NOTES_BASE,
      { symbol, content },
      { headers: { "Content-Type": "application/json", ...noteOwnerHeaders() } }
    ),

  updateNote: (id, content) =>
    axios.patch(
      `${NOTES_BASE}${id}/`,
      { content },
      { headers: { "Content-Type": "application/json", ...noteOwnerHeaders() } }
    ),

  deleteNote: (id) =>
    axios.delete(`${NOTES_BASE}${id}/`, { headers: noteOwnerHeaders() }),
};

export default api;
