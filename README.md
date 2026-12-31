# TradingView Mini

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A lightweight, full-stack charting workspace built with **React**, **Django REST Framework**, and **Lightweight Charts**. It provides interactive candlestick charts for crypto and forex markets, technical indicators, drawing tools, a watchlist, and symbol-based notes.

## Features

- Crypto market data from Binance.
- Forex candles and quotes through Twelve Data (requires an API key).
- Provider-backed symbol search exposes active Binance Spot symbols and Twelve Data currency pairs, in addition to curated market shortcuts.
- Candlestick charts with 1m, 5m, 15m, 30m, 1h, 4h, 1d, 1w, and 1M intervals. Crypto candles receive live Binance Kline updates; forex candles are updated from the configured Twelve Data quote feed.
- RSI, MACD, SMA, and EMA indicators.
- Trend lines, horizontal lines, rectangles, Fibonacci retracements, and freehand drawings.
- Browser-local favorites and drawing persistence.
- Notes attached to the selected symbol. Notes are visible to everyone using the same backend instance, but only the browser that created a note can edit or delete it.

## Tech stack

- **Frontend:** React 19, Vite, Axios, Lightweight Charts.
- **Backend:** Python, Django 5.2, Django REST Framework.
- **Database:** SQLite by default.

## Requirements

- Python 3.10 or newer.
- Node.js 20.19+ or 22.12+.
- npm.

## Run locally

Open two terminals from the repository root.

### 1. Start the backend

**Windows PowerShell**

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py runserver
```

**macOS / Linux**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver
```

The Django development server starts at `http://127.0.0.1:8000`.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm ci
```

Copy `frontend/.env.example` to `frontend/.env.local` (PowerShell: `Copy-Item .env.example .env.local`; macOS/Linux: `cp .env.example .env.local`), then start Vite:

```bash
npm run dev
```

Open the local URL printed by Vite (by default, `http://localhost:5173`).

The frontend environment example points directly to the local Django API at `http://127.0.0.1:8000`. When `VITE_API_BASE_URL` is omitted, the Vite development proxy also targets port `8000` by default. Set `VITE_API_PROXY_TARGET` in the frontend environment to use a different backend port.

## Notes ownership

Notes use an anonymous browser ownership token because the project has no account system. The backend stores only a SHA-256 digest of the token and enforces ownership for note detail, update, and delete requests. Keep this browser's site data to retain access to notes created here; clearing it loses the owner token. This is a browser-level capability, not user authentication, so do not use shared notes for confidential information.

## Market data configuration

- **Crypto:** the backend uses Binance's public market-data endpoints; no API key is required for the default configuration.
- **Forex:** set `TWELVEDATA_KEY` in `backend/.env`. Without it, forex requests return a provider-not-configured response.
- Backend settings, API routes, provider behavior, response formats, and additional configuration options are documented in [backend/README.md](backend/README.md).

## Docker deployment

The repository includes a single-host Docker Compose stack with a Gunicorn-served Django API, SQLite on a persistent named volume, Redis for shared caching/throttling, and an Nginx-served React frontend.

1. Install Docker Engine and the Docker Compose plugin.
2. Set `SECRET_KEY` to a unique random value of at least 50 characters and `ALLOWED_HOSTS` to the public hostname. Optionally set `TWELVEDATA_KEY`.
3. Put a trusted TLS reverse proxy in front of the frontend service. It must forward the original scheme in `X-Forwarded-Proto` and overwrite any client-supplied value. The ingress must also overwrite `X-Forwarded-For` with the real client IP; the Compose stack trusts exactly two proxy hops for DRF request throttling.
4. Run `docker compose up --build -d`. The frontend port is published on `127.0.0.1:APP_PORT` (default `127.0.0.1:8080`) rather than all host interfaces, so a host-based edge proxy can reach it without exposing the unencrypted Nginx endpoint directly. The frontend is also exposed on the internal Compose network at port `80` for a containerized ingress joined to that network. The backend and Redis remain internal to the Compose network.
5. Check `/api/health/live/` and `/api/health/ready/` through the public host.

The default deployment keeps SQLite and is intended for a single application host with a modest write workload; multiple app replicas must not share a SQLite file. For a PostgreSQL-backed deployment, set `POSTGRES_PASSWORD` and run `docker compose -f compose.yaml -f compose.postgres.yaml up --build -d`. The overlay adds a health-checked PostgreSQL service, selects Django's PostgreSQL backend, and persists the database in a dedicated named volume. Redis remains the shared cache for either database choice. Database migrations run when the backend container starts.

The bundled Nginx configuration applies baseline browser security headers and proxies API/admin traffic to Django. TLS certificates and certificate renewal belong to the trusted edge proxy and are not included in this stack.

## Useful commands

From `frontend/`:

```bash
npm run build
npm run lint
npm test
```

From `backend/` (with the virtual environment activated):

```bash
python manage.py check
python manage.py test
```

## Project layout

```text
backend/    Django project, market-data API, notes API, and backend tests
frontend/   React application, chart components, indicators, and frontend tests
README.md  Project overview and local setup
```

## Contributing

Issues and pull requests are welcome. When reporting a chart or data issue, include the selected market, symbol, interval, browser, and the relevant backend/frontend error message. Avoid including API keys or other private configuration values.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for the full license text.

## Third-party notices

The complete npm and Python dependency/license inventory is documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The browser build ships the Lightweight Charts attribution at `/THIRD_PARTY_NOTICES.txt` and the Apache-2.0 license at `/licenses/Apache-2.0.txt`.
