# TradingView Mini Backend

This Django REST Framework API supports the React demo with Binance crypto data, TwelveData forex data, and anonymous shared notes. Notes are readable by everyone using the backend, but only the browser holding the creating note's owner token can retrieve, update, or delete that note. This is browser-level ownership rather than account-based authentication; do not use it as an identity system or for confidential notes.

## Local setup

From the repository root in PowerShell:

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py check
python manage.py runserver
```

The SQLite database is created locally by migrations. The local database file is intentionally excluded from Git. For a local PostgreSQL configuration, install `requirements-postgres.txt` instead of `requirements.txt`. Do not put provider keys or real deployment secrets in `.env.example` or commit `.env`.

## Configuration

`.env.example` lists the supported settings and explicitly opts into `DEBUG=True` plus local Vite CORS origins for development. Without a `DEBUG` environment value, settings default to `DEBUG=False` and require a strong `SECRET_KEY` and exact `ALLOWED_HOSTS`. For deployment, explicitly provide those values and set the required `CORS_ALLOWED_ORIGINS` when the frontend uses another origin. The CORS allow-header list includes `X-Note-Owner-Token`, which the frontend sends to identify the browser that owns a note. HTTPS redirect, secure cookies, and HSTS default on when debug is disabled; verify the TLS/proxy setup before deployment. Set `TRUST_X_FORWARDED_PROTO=True` only when a trusted proxy overwrites that header. When running behind trusted reverse proxies, set `DRF_NUM_PROXIES` to the exact number of proxy hops and ensure the edge proxy overwrites client-supplied `X-Forwarded-For`; otherwise anonymous throttling may group users together or trust spoofed client addresses.

The defaults use SQLite and per-process LocMemCache for simple local setup. For multi-worker deployments, configure one shared Redis service for both market-data caching and DRF throttling:

```dotenv
CACHE_BACKEND=django.core.cache.backends.redis.RedisCache
CACHE_LOCATION=redis://127.0.0.1:6379/1
```

The Redis client is included in the pinned base requirements. The PostgreSQL adapter is intentionally optional: install `requirements-postgres.txt` for a PostgreSQL environment. The Compose PostgreSQL overlay enables it at image build time; the default SQLite image does not include the LGPL-licensed PostgreSQL driver. Keep Redis private to the application network and use an authenticated Redis URL when the service requires a password. The root `compose.postgres.yaml` overlay selects PostgreSQL through `DB_ENGINE`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`; the default Compose file continues to use SQLite. These environment variables, together with `CACHE_BACKEND` and `CACHE_LOCATION`, allow choosing deployment backends. LocMemCache remains suitable for a single local development process, but it does not share cache entries or throttle counts between worker processes.

Market candles and latest quotes are cached using `MARKET_CANDLES_CACHE_TTL` and `MARKET_LATEST_CACHE_TTL`. Anonymous request rates can be adjusted through `ANON_THROTTLE_RATE`, `MARKET_THROTTLE_RATE`, `NOTES_THROTTLE_RATE`, and `SYMBOL_SEARCH_THROTTLE_RATE`. DRF throttling is a best-effort application control, not a substitute for infrastructure-level abuse protection.

## Health endpoints

- `GET /api/health/live/` returns HTTP 200 when Django is responding. It intentionally does not depend on database or cache availability, so a failed dependency does not cause a live process to be restarted in a loop.
- `GET /api/health/ready/` checks a database query and a short cache write/read/delete round-trip. It returns HTTP 200 when both dependencies are available and HTTP 503 otherwise. Failure responses identify only the failed dependency and do not expose connection details.

Readiness does not validate external market-data providers, provider credentials, frontend reachability, or schema migration state. Monitor those separately as part of deployment operations.

## Market API

Existing routes and response envelopes are preserved:

- `GET /api/market/crypto/?symbol=BTCUSDT&interval=1h&limit=200`
- `GET /api/market/forex/?symbol=EUR%2FUSD&interval=1h&limit=200`
- `GET /api/market/crypto/latest_price/?symbol=BTCUSDT`
- `GET /api/market/forex/latest_price/?symbol=EUR%2FUSD`
- `GET /api/market/crypto/symbols/?query=BTC&limit=30`
- `GET /api/market/forex/symbols/?query=EUR&limit=30`

Supported intervals for both markets are `1m`, `5m`, `15m`, `30m`, `1h`, `4h`, `1d`, `1w`, and `1M`. Forex intervals map to TwelveData `1min`, `5min`, `15min`, `30min`, `1h`, `4h`, `1day`, `1week`, and `1month`. Forex symbols accept slash, underscore, or compact three-letter pairs and normalize to the slash form; the provider determines whether a syntactically valid pair is listed. Crypto limits range from 1 to 1000; forex limits range from 1 to 5000. Both default to 200.

Candle responses keep the existing object envelope. Candle `time` is a Unix timestamp in **seconds**, normalized to UTC; this corrects the earlier mixed Binance-milliseconds / timezone-naive forex values. Intraday forex requests explicitly request UTC. TwelveData ignores its timezone parameter for daily, weekly, and monthly candles, so those naive timestamps are interpreted in the returned `meta.exchange_timezone` before conversion to UTC. Invalid or timezone-unidentifiable provider data fails rather than being mislabeled.

```json
{
  "symbol": "BTCUSDT",
  "interval": "1h",
  "candles": [
    {"time": 1700000000, "open": 36000.0, "high": 36100.0, "low": 35900.0, "close": 36050.0, "volume": 12.5}
  ]
}
```

Latest price responses include `symbol`, `price`, `timestamp`, and `fetched_at`. Providers do not supply a normalized quote timestamp in this adapter, so `timestamp` remains `null`; `fetched_at` is the UTC time when this backend retrieved the quote. Clients must not treat a latest-price snapshot as a complete OHLC candle.

Symbol search uses Binance exchange information for active SPOT pairs and Twelve Data's `/symbol_search` reference endpoint for physical currency pairs. Binance's tradable symbol list is cached for one hour; Twelve Data search responses are cached per query for 15 minutes. Provider search results are suggestions; the market-data endpoints remain authoritative when a symbol is opened.

Invalid client parameters return HTTP 400. Provider timeouts return 504; rate limits/unavailability return sanitized 502/503 responses. Responses do not include raw provider messages, URLs, credentials, or Python exceptions.

## Shared notes API

- `GET /api/notes/` lists shared notes with cursor pagination (`next`, `previous`, and `results`); `?symbol=BTCUSDT` filters by symbol. Each result includes `is_owner`. The default page size is 50 and the maximum is 100. Follow the returned `next` URL to retrieve the next page. Pages use a unique primary-key cursor so newly inserted notes do not shift an offset-based page boundary.
- `POST /api/notes/` creates a note with `symbol` and `content` and requires an `X-Note-Owner-Token` header containing 64 hexadecimal characters.
- `GET`, `PATCH`, `PUT`, and `DELETE /api/notes/{id}/` are restricted to the note owner and require the same header.

The frontend creates a cryptographically random 256-bit token and stores it in browser local storage. The backend stores only its SHA-256 digest. A different browser token receives 404 for another owner's detail, update, and delete operations. Clearing site data or changing browser profiles loses access to notes created under the old token. Notes that existed before ownership was introduced have no recoverable owner; they remain visible but are read-only through the API. Content is trimmed and limited to 5000 characters; symbol is limited to 64 characters. This anonymous capability model is not a replacement for user accounts and does not make note content confidential.

## Checks and tests

```powershell
python manage.py check
python manage.py check --deploy
python manage.py makemigrations --check --dry-run
python manage.py test
```

Deployment check must be run with the actual production environment variables. The repository includes a single-host Docker Compose deployment using Gunicorn, SQLite on a persistent named volume, Redis for shared cache/throttling, WhiteNoise for Django static files, and an Nginx frontend reverse proxy. TLS termination is intentionally delegated to a trusted external reverse proxy; see the root README deployment section. The Compose stack is a single application deployment, not a horizontally scaled or high-write SQLite architecture.
