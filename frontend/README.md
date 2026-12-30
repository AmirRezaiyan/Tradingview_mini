# TradingView Mini Frontend

The frontend is a React 19 application built with Vite and Lightweight Charts. It provides the market chart workspace, symbol picker, browser-local favorites and drawings, technical indicators, and shared notes.

## Requirements

- Node.js 20.19+ or 22.12+
- npm
- The Django API running locally (see the [backend setup](../backend/README.md))

## Local development

From the repository root:

```bash
cd frontend
npm ci
```

Copy `.env.example` to `.env.local`. The example points directly to the local Django API at `http://127.0.0.1:8000`.

- PowerShell: `Copy-Item .env.example .env.local`
- macOS/Linux: `cp .env.example .env.local`

Start Vite:

```bash
npm run dev
```

## Validation

```bash
npm test
npm run lint
npm run build
```

## Configuration

- `VITE_API_BASE_URL`: Django API origin, for example `http://127.0.0.1:8000`.
- `VITE_API_PROXY_TARGET`: optional backend target for the Vite `/api` development proxy when `VITE_API_BASE_URL` is empty.

VWAP uses supplied candle volume and resets its cumulative value at each UTC calendar day by default. Pass `{ session: "all" }` to aggregate the complete supplied candle range instead. Forex candles may not include volume, in which case the VWAP calculation returns no values.

The symbol picker keeps a small default shortlist and queries the configured market-data providers as you type. If a validly formatted symbol is not in provider suggestions, it can still be opened directly and validated by the market-data endpoint.

For backend provider keys, API routes, and shared-note ownership behavior, see the [backend README](../backend/README.md).

## Browser storage

Favorites, chart drawings, and the anonymous note-owner token are stored in browser storage. Shared notes are loaded 50 at a time; use the Load more control to retrieve subsequent pages. Clearing site data removes those local preferences and the token needed to edit or delete notes created by that browser. Note ownership is browser-level and is not tied to a user account.
